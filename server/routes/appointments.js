import express from 'express';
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
  calculateConsultationAmount,
  findSlotOverlapError,
  processAppointmentRefund,
} from '../utils/paymentHelpers.js';

const router = express.Router();

/**
 * POST /api/appointments
 * Patient-only: book an appointment with duration overlap check and auto-assigned daily token if today.
 */
router.post('/', authenticate, authorize('patient'), async (req, res) => {
  try {
    const {
      doctorId,
      date,
      startTime,
      time,
      duration = 30,
      patientName,
      patientPhone,
      phone,
      symptomNote = 'General consultation',
    } = req.body;

    const resolvedStart = startTime || time;
    const resolvedDuration = Number(duration) || 30;

    if (!doctorId || !date || !resolvedStart) {
      return res.status(400).json({
        error: 'doctorId, date, and startTime are required.',
      });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Selected doctor was not found.' });
    }

    const endTime = calculateEndTime24(resolvedStart, resolvedDuration);
    const todayKey = toDateKey(new Date());
    const isToday = date === todayKey;

    // Overlap check against preBookedToday & existing non-cancelled, non-walk-in bookings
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

    const computedFee = calculateConsultationAmount(
      doctor.consultationFee,
      resolvedDuration
    );

    let tokenNumber = null;
    let queueStatus = null;
    let queueOrder = 0;

    if (isToday) {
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
      fee: computedFee,
      date,
      startTime: resolvedStart,
      endTime,
      duration: resolvedDuration,
      symptomNote: String(symptomNote || 'General consultation').trim(),
      status: 'upcoming',
      isWalkIn: false,
      tokenNumber,
      queueStatus,
      queueOrder,
      payment: {
        amount: computedFee,
        currency: 'INR',
        method: 'pay-at-clinic',
        status: 'pending',
      },
    });

    const serialized = serializeAppointment(created);
    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, doctor.clinicName, 'appointment:updated', {
      appointment: serialized,
    });
    if (isToday) {
      emitScopedRealtimeEvent(io, doctor.clinicName, 'queue:updated', {
        doctorId: doctor._id.toString(),
        clinicName: doctor.clinicName,
        date: todayKey,
        reason: 'appointment_booked',
      });
    }

    return res.status(201).json({ appointment: serialized });
  } catch (err) {
    console.error('POST /api/appointments error:', err);
    return res.status(500).json({ error: 'Failed to create appointment.' });
  }
});

/**
 * GET /api/appointments
 * Returns appointments scoped strictly to the logged-in Patient or Doctor,
 * with optional query params: status, date, search, sort.
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const { status = 'all', date = '', search = '', sort = 'date_asc' } = req.query;

    const filter = {};
    if (req.user.role === 'patient') {
      filter.patientId = req.user.id;
    } else if (req.user.role === 'doctor') {
      filter.doctorId = req.user.doctorId;
    }

    if (status === 'prescribed') {
      filter['prescription.diagnosis'] = { $exists: true, $ne: '' };
    } else if (status && status !== 'all') {
      filter.status = status;
    }

    if (date) {
      filter.date = date;
    }

    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim(), 'i');
      if (req.user.role === 'doctor') {
        filter.patientName = regex;
      } else {
        filter.$or = [{ doctorName: regex }, { specialty: regex }];
      }
    }

    let sortObj = { date: 1, startTime: 1 };
    if (sort === 'date_desc') sortObj = { date: -1, startTime: -1 };
    else if (sort === 'name_asc')
      sortObj = req.user.role === 'doctor' ? { patientName: 1 } : { doctorName: 1 };
    else if (sort === 'name_desc')
      sortObj = req.user.role === 'doctor' ? { patientName: -1 } : { doctorName: -1 };
    else if (sort === 'duration_asc') sortObj = { duration: 1, date: 1, startTime: 1 };
    else if (sort === 'duration_desc') sortObj = { duration: -1, date: 1, startTime: 1 };

    const docs = await Appointment.find(filter).sort(sortObj);
    return res.json({
      appointments: docs.map(serializeAppointment),
    });
  } catch (err) {
    console.error('GET /api/appointments error:', err);
    return res.status(500).json({ error: 'Failed to load appointments.' });
  }
});

/**
 * PATCH /api/appointments/:id/status
 * Updates appointment status to 'completed' or 'cancelled'.
 */
router.patch('/:id/status', authenticate, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['completed', 'cancelled'].includes(status)) {
      return res.status(400).json({ error: 'Status must be completed or cancelled.' });
    }

    const appt = await Appointment.findById(req.params.id);
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOwningPatient =
      req.user.role === 'patient' && appt.patientId.toString() === req.user.id;
    const isOwningDoctor =
      req.user.role === 'doctor' && appt.doctorId.toString() === req.user.doctorId;

    if (!isOwningPatient && !isOwningDoctor) {
      return res.status(403).json({ error: 'Not authorized to modify this appointment.' });
    }

    if (status === 'completed' && req.user.role !== 'doctor') {
      return res.status(403).json({ error: 'Only doctors can mark appointments completed.' });
    }

    appt.status = status;
    if (status === 'completed') {
      appt.queueStatus = 'completed';
    } else if (status === 'cancelled') {
      appt.queueStatus = 'no-show';
      appt.cancelledBy = req.user.role;
      appt.cancelledAt = new Date();
      if (appt.payment?.status === 'paid') {
        await processAppointmentRefund(appt);
      }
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
      reason: `appointment_${status}`,
    });

    return res.json({ appointment: serialized });
  } catch (err) {
    console.error('PATCH /api/appointments/:id/status error:', err);
    return res.status(500).json({ error: 'Failed to update appointment status.' });
  }
});

/**
 * PUT /api/appointments/:id/prescription
 * Doctor-only: attach or update a digital medical prescription.
 */
router.put('/:id/prescription', authenticate, authorize('doctor'), async (req, res) => {
  try {
    const appt = await Appointment.findById(req.params.id);
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    if (appt.doctorId.toString() !== req.user.doctorId) {
      return res.status(403).json({
        error: 'You can only write prescriptions for your own appointments.',
      });
    }

    const { diagnosis, medicines = [], notes = '', followUpDate = '' } = req.body;
    if (!diagnosis || !String(diagnosis).trim()) {
      return res.status(400).json({ error: 'Diagnosis is required.' });
    }

    const now = new Date();
    appt.prescription = {
      diagnosis: String(diagnosis).trim(),
      medicines: Array.isArray(medicines) ? medicines : [],
      notes: String(notes || ''),
      followUpDate: String(followUpDate || ''),
      prescribedAt: appt.prescription?.prescribedAt || now,
      updatedAt: now,
    };

    await appt.save();
    const serialized = serializeAppointment(appt);

    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
      appointment: serialized,
    });

    return res.json({ appointment: serialized });
  } catch (err) {
    console.error('PUT /api/appointments/:id/prescription error:', err);
    return res.status(500).json({ error: 'Failed to save prescription.' });
  }
});

export default router;
