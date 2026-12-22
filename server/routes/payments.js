import express from 'express';
import crypto from 'crypto';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { serializeAppointment } from '../utils/serializers.js';
import {
  toDateKey,
  calculateEndTime24,
  getNextDailyTokenFromList,
  parseTokenNumeric,
  emitScopedRealtimeEvent,
} from '../utils/queueHelpers.js';
import {
  hasLiveRazorpayKeys,
  getRazorpayClient,
  calculateConsultationAmount,
  verifyRazorpaySignature,
  findSlotOverlapError,
  processAppointmentRefund,
} from '../utils/paymentHelpers.js';

const router = express.Router();

function getCurrentTime24(now = new Date()) {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * POST /api/payments/create-order
 * Patient-only: creates a Razorpay order (or Demo order) for either:
 *   1) an existing unpaid appointment (via appointmentId), OR
 *   2) a new scheduled booking / walk-in checkout (via doctorId, date, startTime, duration, isWalkIn)
 */
router.post('/create-order', authenticate, authorize('patient'), async (req, res) => {
  try {
    const {
      appointmentId,
      doctorId,
      date,
      startTime,
      time,
      duration = 30,
      isWalkIn = false,
    } = req.body;

    let amountInRupees = 0;
    let receiptRef = '';
    let notes = { patientId: req.user.id };

    if (appointmentId) {
      const appt = await Appointment.findById(appointmentId);
      if (!appt) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }
      if (appt.patientId.toString() !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized to pay for this appointment.' });
      }
      if (appt.status === 'cancelled') {
        return res.status(400).json({ error: 'Cannot pay for a cancelled appointment.' });
      }
      if (appt.payment?.status === 'paid') {
        return res.status(400).json({ error: 'This appointment is already paid.' });
      }

      amountInRupees = Number(appt.payment?.amount || appt.fee || 0);
      receiptRef = `appt_${appt._id.toString().slice(-12)}`;
      notes.appointmentId = appt._id.toString();
    } else {
      if (!doctorId) {
        return res.status(400).json({ error: 'doctorId or appointmentId is required.' });
      }
      const doctor = await Doctor.findById(doctorId);
      if (!doctor) {
        return res.status(404).json({ error: 'Selected doctor was not found.' });
      }

      const resolvedDuration = Number(duration) || 30;
      const todayKey = toDateKey(new Date());

      if (!isWalkIn) {
        const resolvedStart = startTime || time;
        if (!date || !resolvedStart) {
          return res.status(400).json({
            error: 'date and startTime are required for scheduled appointment checkout.',
          });
        }
        const overlapErr = await findSlotOverlapError(
          doctor,
          date,
          resolvedStart,
          resolvedDuration,
          todayKey
        );
        if (overlapErr) {
          return res.status(409).json({ error: overlapErr });
        }
      }

      amountInRupees = calculateConsultationAmount(
        doctor.consultationFee,
        resolvedDuration
      );
      receiptRef = `rcpt_${Date.now()}`;
      notes.doctorId = doctor._id.toString();
    }

    const amountInPaise = Math.max(100, Math.round(amountInRupees * 100));
    const currency = 'INR';
    const liveMode = hasLiveRazorpayKeys();

    if (liveMode) {
      const razorpay = getRazorpayClient();
      const order = await razorpay.orders.create({
        amount: amountInPaise,
        currency,
        receipt: receiptRef,
        notes,
      });

      if (appointmentId) {
        await Appointment.findByIdAndUpdate(appointmentId, {
          $set: {
            'payment.razorpayOrderId': order.id,
            'payment.amount': amountInRupees,
            'payment.currency': currency,
          },
        });
      }

      return res.json({
        orderId: order.id,
        amount: order.amount,
        amountInRupees,
        currency: order.currency,
        keyId: process.env.RAZORPAY_KEY_ID.trim(),
        isDemoMode: false,
      });
    }

    // Demo / Test Mode fallback when Razorpay keys are not configured
    const demoOrderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
    if (appointmentId) {
      await Appointment.findByIdAndUpdate(appointmentId, {
        $set: {
          'payment.razorpayOrderId': demoOrderId,
          'payment.amount': amountInRupees,
          'payment.currency': currency,
        },
      });
    }

    return res.json({
      orderId: demoOrderId,
      amount: amountInPaise,
      amountInRupees,
      currency,
      keyId: 'rzp_test_demo_medifind',
      isDemoMode: true,
    });
  } catch (err) {
    console.error('POST /api/payments/create-order error:', err);
    return res.status(500).json({ error: 'Failed to create payment order.' });
  }
});

/**
 * POST /api/payments/verify
 * Patient-only: verifies payment signature (HMAC-SHA256 in live mode, or Demo order check),
 * confirms the appointment / assigns daily token, marks payment as 'paid', and emits Socket.io.
 */
router.post('/verify', authenticate, authorize('patient'), async (req, res) => {
  try {
    const {
      appointmentId,
      razorpayOrderId,
      razorpayPaymentId,
      razorpaySignature,
      bookingPayload,
    } = req.body;

    if (!razorpayOrderId || !razorpayPaymentId) {
      return res.status(400).json({
        error: 'razorpayOrderId and razorpayPaymentId are required.',
      });
    }

    const liveMode = hasLiveRazorpayKeys();
    const isDemoOrder = String(razorpayOrderId).startsWith('order_demo_');

    if (liveMode && !isDemoOrder) {
      if (!razorpaySignature) {
        return res.status(400).json({ error: 'Missing Razorpay signature.' });
      }
      const valid = verifyRazorpaySignature(
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature
      );
      if (!valid) {
        return res.status(400).json({ error: 'Payment signature verification failed.' });
      }
    } else if (!isDemoOrder && liveMode === false) {
      return res.status(400).json({ error: 'Invalid demo payment order.' });
    }

    const io = req.app.get('io');
    const paidAt = new Date();

    // Case 1: Settling an existing "Pay at Clinic" appointment online
    if (appointmentId) {
      const appt = await Appointment.findById(appointmentId);
      if (!appt) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }
      if (appt.patientId.toString() !== req.user.id) {
        return res.status(403).json({ error: 'Not authorized to verify this payment.' });
      }

      const amount = Number(appt.payment?.amount || appt.fee || 0);
      appt.payment = {
        amount,
        currency: appt.payment?.currency || 'INR',
        method: 'online',
        status: 'paid',
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: razorpaySignature || 'demo_verified_signature',
        paidAt,
        refundedAt: null,
      };
      await appt.save();

      const serialized = serializeAppointment(appt);
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: appt.date,
        reason: 'payment_verified',
      });

      return res.json({ appointment: serialized });
    }

    // Case 2: New booking / walk-in confirmed ONLY AFTER payment succeeds
    if (!bookingPayload || !bookingPayload.doctorId) {
      return res.status(400).json({
        error: 'Either appointmentId or bookingPayload is required.',
      });
    }

    const {
      doctorId,
      date,
      startTime,
      time,
      duration = 30,
      patientName,
      patientPhone,
      phone,
      symptomNote,
      isWalkIn = false,
    } = bookingPayload;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const now = new Date();
    const todayKey = toDateKey(now);
    const resolvedDuration = Number(duration) || 30;
    const resolvedDate = isWalkIn ? todayKey : date;
    const resolvedStart = isWalkIn ? getCurrentTime24(now) : startTime || time;

    if (!resolvedDate || !resolvedStart) {
      return res.status(400).json({ error: 'Booking date and startTime are required.' });
    }

    if (!isWalkIn) {
      const overlapErr = await findSlotOverlapError(
        doctor,
        resolvedDate,
        resolvedStart,
        resolvedDuration,
        todayKey
      );
      if (overlapErr) {
        return res.status(409).json({ error: overlapErr });
      }
    }

    const endTime = calculateEndTime24(resolvedStart, resolvedDuration);
    const amount = calculateConsultationAmount(doctor.consultationFee, resolvedDuration);
    const isToday = resolvedDate === todayKey;

    let tokenNumber = null;
    let queueStatus = null;
    let queueOrder = 0;

    if (isToday || isWalkIn) {
      const allDoctorToday = await Appointment.find({
        doctorId: doctor._id,
        date: todayKey,
      });
      tokenNumber = getNextDailyTokenFromList(allDoctorToday);
      queueStatus = 'waiting';
      queueOrder = parseTokenNumeric(tokenNumber) * 100;
    }

    const created = await Appointment.create({
      patientId: req.user.id,
      patientName: (patientName || req.user.name || 'Patient').trim(),
      patientPhone: (patientPhone || phone || req.user.phone || '').trim(),
      doctorId: doctor._id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinicName: doctor.clinicName,
      location: doctor.location || doctor.address,
      fee: amount,
      date: resolvedDate,
      startTime: resolvedStart,
      endTime,
      duration: resolvedDuration,
      symptomNote: String(
        symptomNote || (isWalkIn ? 'Walk-in urgent consultation' : 'General consultation')
      ).trim(),
      status: 'upcoming',
      isWalkIn: Boolean(isWalkIn),
      tokenNumber,
      queueStatus,
      queueOrder,
      payment: {
        amount,
        currency: 'INR',
        method: 'online',
        status: 'paid',
        razorpayOrderId,
        razorpayPaymentId,
        razorpaySignature: razorpaySignature || 'demo_verified_signature',
        paidAt,
        refundedAt: null,
      },
    });

    const serialized = serializeAppointment(created);
    emitScopedRealtimeEvent(io, doctor.clinicName, 'appointment:updated', {
      appointment: serialized,
    });
    if (isToday || isWalkIn) {
      emitScopedRealtimeEvent(io, doctor.clinicName, 'queue:updated', {
        doctorId: doctor._id.toString(),
        clinicName: doctor.clinicName,
        date: todayKey,
        reason: isWalkIn ? 'walk_in_paid' : 'appointment_paid',
      });
    }

    return res.status(201).json({ appointment: serialized });
  } catch (err) {
    console.error('POST /api/payments/verify error:', err);
    return res.status(500).json({ error: 'Payment verification failed.' });
  }
});

/**
 * POST /api/payments/refund/:appointmentId
 * Patient or Doctor: refunds a paid appointment if cancelled before consultation.
 */
router.post('/refund/:appointmentId', authenticate, async (req, res) => {
  try {
    const appt = await Appointment.findById(req.params.appointmentId);
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOwningPatient =
      req.user.role === 'patient' && appt.patientId.toString() === req.user.id;
    const isOwningDoctor =
      req.user.role === 'doctor' && appt.doctorId.toString() === req.user.doctorId;

    if (!isOwningPatient && !isOwningDoctor) {
      return res.status(403).json({ error: 'Not authorized to refund this appointment.' });
    }

    if (appt.status === 'completed' || appt.queueStatus === 'completed') {
      return res.status(400).json({
        error: 'Completed consultations are not eligible for automatic refund.',
      });
    }

    if (appt.payment?.status !== 'paid') {
      return res.status(400).json({
        error: 'Only paid appointments can be refunded.',
      });
    }

    await processAppointmentRefund(appt);
    if (appt.status !== 'cancelled') {
      appt.status = 'cancelled';
      appt.queueStatus = 'no-show';
      appt.cancelledBy = req.user.role;
      appt.cancelledAt = new Date();
    }
    await appt.save();

    const serialized = serializeAppointment(appt);
    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
      appointment: serialized,
    });
    emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
      doctorId: appt.doctorId.toString(),
      clinicName: appt.clinicName,
      date: appt.date,
      reason: 'appointment_refunded',
    });

    return res.json({ appointment: serialized });
  } catch (err) {
    console.error('POST /api/payments/refund error:', err);
    return res.status(500).json({ error: 'Failed to process refund.' });
  }
});

/**
 * PATCH /api/payments/mark-paid/:appointmentId
 * Doctor-only: marks a "Pay at Clinic" appointment as Paid when collected in person.
 */
router.patch(
  '/mark-paid/:appointmentId',
  authenticate,
  authorize('doctor'),
  async (req, res) => {
    try {
      const appt = await Appointment.findById(req.params.appointmentId);
      if (!appt) {
        return res.status(404).json({ error: 'Appointment not found.' });
      }
      if (appt.doctorId.toString() !== req.user.doctorId) {
        return res.status(403).json({
          error: 'You can only update payments for your own appointments.',
        });
      }
      if (appt.status === 'cancelled') {
        return res.status(400).json({
          error: 'Cancelled appointments cannot be marked as paid.',
        });
      }

      const amount = Number(appt.payment?.amount || appt.fee || 0);
      appt.payment = {
        amount,
        currency: appt.payment?.currency || 'INR',
        method: appt.payment?.method || 'pay-at-clinic',
        status: 'paid',
        razorpayOrderId: appt.payment?.razorpayOrderId || '',
        razorpayPaymentId: appt.payment?.razorpayPaymentId || `clinic_${Date.now()}`,
        razorpaySignature: appt.payment?.razorpaySignature || '',
        paidAt: new Date(),
        refundedAt: null,
      };
      await appt.save();

      const serialized = serializeAppointment(appt);
      const io = req.app.get('io');
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });

      return res.json({ appointment: serialized });
    } catch (err) {
      console.error('PATCH /api/payments/mark-paid error:', err);
      return res.status(500).json({ error: 'Failed to mark appointment as paid.' });
    }
  }
);

/**
 * GET /api/payments/doctor-receipts
 * Doctor-only: returns paid payment receipts for the logged-in doctor with
 * local date filtering ('all' | 'today' | 'yesterday' | 'past' | 'custom'),
 * payment method filter, search, and computed revenue summary.
 */
router.get(
  '/doctor-receipts',
  authenticate,
  authorize('doctor'),
  async (req, res) => {
    try {
      const {
        dateFilter = 'all',
        date = '',
        search = '',
        method = 'all',
      } = req.query;

      const now = new Date();
      const todayKey = toDateKey(now);
      const yesterdayDate = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - 1
      );
      const yesterdayKey = toDateKey(yesterdayDate);

      const query = {
        doctorId: req.user.doctorId,
        'payment.status': 'paid',
      };

      if (dateFilter === 'today') {
        query.date = todayKey;
      } else if (dateFilter === 'yesterday') {
        query.date = yesterdayKey;
      } else if (dateFilter === 'past') {
        query.date = { $lt: todayKey };
      } else if (dateFilter === 'custom' && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
        query.date = date;
      }

      if (method === 'online' || method === 'pay-at-clinic') {
        query['payment.method'] = method;
      }

      const docs = await Appointment.find(query);
      let receipts = docs.map(serializeAppointment);

      const q = String(search || '').trim().toLowerCase();
      if (q) {
        receipts = receipts.filter((appt) => {
          const rcptCode = `rcpt-${appt.id.slice(-8).toLowerCase()}`;
          const invCode = `inv-${appt.id.slice(-8).toLowerCase()}`;
          return (
            (appt.patientName || '').toLowerCase().includes(q) ||
            (appt.payment?.razorpayPaymentId || '').toLowerCase().includes(q) ||
            (appt.payment?.utrNumber || '').toLowerCase().includes(q) ||
            rcptCode.includes(q) ||
            invCode.includes(q)
          );
        });
      }

      // Sort newest paid timestamp first, falling back to date & startTime
      receipts.sort((a, b) => {
        const tsA = a.payment?.paidAt ? new Date(a.payment.paidAt).getTime() : 0;
        const tsB = b.payment?.paidAt ? new Date(b.payment.paidAt).getTime() : 0;
        if (tsB !== tsA) return tsB - tsA;
        return `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`);
      });

      const summary = receipts.reduce(
        (acc, appt) => {
          const amt = Number(appt.payment?.amount ?? appt.fee ?? 0);
          acc.totalCount += 1;
          acc.totalAmount += amt;
          if (appt.payment?.method === 'online') {
            acc.onlineAmount += amt;
          } else {
            acc.clinicAmount += amt;
          }
          return acc;
        },
        {
          totalCount: 0,
          totalAmount: 0,
          onlineAmount: 0,
          clinicAmount: 0,
        }
      );

      return res.json({ receipts, summary });
    } catch (err) {
      console.error('GET /api/payments/doctor-receipts error:', err);
      return res.status(500).json({ error: 'Failed to load doctor receipts.' });
    }
  }
);

export default router;
