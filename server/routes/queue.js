import express from 'express';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { serializeAppointment, serializeDoctor } from '../utils/serializers.js';
import {
  toDateKey,
  calculateEndTime24,
  getNextDailyTokenFromList,
  parseTokenNumeric,
  buildDoctorTodayQueue,
  buildPrivacySafeReceptionSnapshot,
  emitScopedRealtimeEvent,
} from '../utils/queueHelpers.js';
import { calculateConsultationAmount } from '../utils/paymentHelpers.js';

const router = express.Router();

function getCurrentTime24(now = new Date()) {
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * GET /api/queue/my-trackers
 * Patient-only: returns privacy-safe live queue snapshots ONLY for the doctors
 * with whom the signed-in patient has active appointments today.
 */
router.get('/my-trackers', authenticate, authorize('patient'), async (req, res) => {
  try {
    const now = new Date();
    const todayKey = toDateKey(now);

    const myTodayAppts = await Appointment.find({
      patientId: req.user.id,
      date: todayKey,
      status: { $ne: 'cancelled' },
    }).select('doctorId');

    const doctorIds = Array.from(
      new Set(myTodayAppts.map((a) => a.doctorId.toString()))
    );

    if (doctorIds.length === 0) {
      return res.json({ doctors: [] });
    }

    const [doctors, todayAppts] = await Promise.all([
      Doctor.find({ _id: { $in: doctorIds } }),
      Appointment.find({ doctorId: { $in: doctorIds }, date: todayKey }),
    ]);

    const snapshot = buildPrivacySafeReceptionSnapshot(doctors, todayAppts, '', now);
    return res.json({ doctors: snapshot.doctors });
  } catch (err) {
    console.error('GET /api/queue/my-trackers error:', err);
    return res.status(500).json({ error: 'Failed to load live queue trackers.' });
  }
});

/**
 * GET /api/queue/doctor-summary/:doctorId
 * Patient-only: returns privacy-safe live queue count/wait preview for WalkInQueueModal.
 */
router.get(
  '/doctor-summary/:doctorId',
  authenticate,
  authorize('patient'),
  async (req, res) => {
    try {
      const now = new Date();
      const todayKey = toDateKey(now);
      const doctor = await Doctor.findById(req.params.doctorId);
      if (!doctor) {
        return res.status(404).json({ error: 'Doctor not found.' });
      }

      const todayAppts = await Appointment.find({
        doctorId: doctor._id,
        date: todayKey,
      });

      const snapshot = buildPrivacySafeReceptionSnapshot([doctor], todayAppts, '', now);
      return res.json({
        queue: snapshot.doctors[0] || {
          doctorId: doctor._id.toString(),
          nowServing: null,
          waitingList: [],
          waitingCount: 0,
          estimatedWaitMinutes: 0,
        },
        nextToken: getNextDailyTokenFromList(todayAppts),
      });
    } catch (err) {
      return res.status(500).json({ error: 'Failed to load doctor queue summary.' });
    }
  }
);

/**
 * POST /api/queue/walk-in
 * Join live walk-in queue for a doctor today (Patient for themselves, or Doctor adding a walk-in guest).
 */
router.post('/walk-in', authenticate, async (req, res) => {
  try {
    const {
      doctorId,
      patientName,
      patientPhone,
      phone,
      symptomNote = 'Walk-in consultation',
      duration = 30,
    } = req.body;

    const targetDoctorId =
      req.user.role === 'doctor' ? req.user.doctorId : doctorId;

    if (!targetDoctorId) {
      return res.status(400).json({ error: 'doctorId is required.' });
    }

    const doctor = await Doctor.findById(targetDoctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const resolvedName =
      req.user.role === 'patient'
        ? (patientName || req.user.name || 'Patient').trim()
        : String(patientName || '').trim();

    if (!resolvedName) {
      return res.status(400).json({ error: 'Patient name is required.' });
    }

    const now = new Date();
    const todayKey = toDateKey(now);
    const startTime = getCurrentTime24(now);
    const resolvedDuration = Number(duration) || 30;
    const endTime = calculateEndTime24(startTime, resolvedDuration);

    const todayAppts = await Appointment.find({
      doctorId: doctor._id,
      date: todayKey,
    });
    const tokenNumber = getNextDailyTokenFromList(todayAppts);
    const queueOrder = parseTokenNumeric(tokenNumber) * 100;

    const computedFee = calculateConsultationAmount(
      doctor.consultationFee,
      resolvedDuration
    );

    const walkIn = await Appointment.create({
      patientId: req.user.id,
      patientName: resolvedName,
      patientPhone: (patientPhone || phone || req.user.phone || 'Walk-in').trim(),
      doctorId: doctor._id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinicName: doctor.clinicName,
      location: doctor.location || doctor.address,
      fee: computedFee,
      date: todayKey,
      startTime,
      endTime,
      duration: resolvedDuration,
      symptomNote: String(symptomNote || 'Walk-in consultation').trim(),
      status: 'upcoming',
      isWalkIn: true,
      tokenNumber,
      queueStatus: req.user.role === 'doctor' ? 'checked-in' : 'waiting',
      queueOrder,
      payment: {
        amount: computedFee,
        currency: 'INR',
        method: 'pay-at-clinic',
        status: 'pending',
      },
    });

    const serialized = serializeAppointment(walkIn);
    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, doctor.clinicName, 'appointment:updated', {
      appointment: serialized,
    });
    emitScopedRealtimeEvent(io, doctor.clinicName, 'queue:updated', {
      doctorId: doctor._id.toString(),
      clinicName: doctor.clinicName,
      date: todayKey,
      reason: 'walk_in_added',
    });

    return res.status(201).json({
      appointment: serialized,
      tokenNumber,
    });
  } catch (err) {
    console.error('POST /api/queue/walk-in error:', err);
    return res.status(500).json({ error: 'Failed to join walk-in queue.' });
  }
});

/**
 * PATCH /api/queue/:appointmentId/queue-status
 * Actions: 'check-in' | 'call-now' | 'complete-and-next' | 'skip' | 'no-show'
 */
router.patch('/:appointmentId/queue-status', authenticate, async (req, res) => {
  try {
    const { action } = req.body;
    const appt = await Appointment.findById(req.params.appointmentId);
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOwningPatient =
      req.user.role === 'patient' && appt.patientId.toString() === req.user.id;
    const isOwningDoctor =
      req.user.role === 'doctor' && appt.doctorId.toString() === req.user.doctorId;

    if (action === 'check-in') {
      if (!isOwningPatient && !isOwningDoctor) {
        return res.status(403).json({ error: 'Not authorized to check in.' });
      }
      if (
        appt.queueStatus === 'waiting' ||
        appt.queueStatus === 'skipped' ||
        !appt.queueStatus
      ) {
        appt.queueStatus = 'checked-in';
        await appt.save();
      }
      const serialized = serializeAppointment(appt);
      const io = req.app.get('io');
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: appt.date,
        reason: 'checked_in',
      });
      return res.json({ appointment: serialized });
    }

    // All remaining queue actions are Doctor-only
    if (req.user.role !== 'doctor' || !isOwningDoctor) {
      return res.status(403).json({
        error: 'Only the assigned doctor can manage queue progression.',
      });
    }

    const todayKey = toDateKey(new Date());
    const io = req.app.get('io');

    if (action === 'call-now') {
      await Appointment.updateMany(
        {
          doctorId: appt.doctorId,
          date: todayKey,
          queueStatus: 'in-consultation',
          _id: { $ne: appt._id },
        },
        { $set: { queueStatus: 'checked-in' } }
      );
      appt.queueStatus = 'in-consultation';
      await appt.save();

      const serialized = serializeAppointment(appt);
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'token:called', {
        doctorId: appt.doctorId.toString(),
        doctorName: appt.doctorName,
        clinicName: appt.clinicName,
        tokenNumber: appt.tokenNumber,
        appointmentId: serialized.id,
        patientId: serialized.patientId,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: todayKey,
        reason: 'token_called',
      });

      return res.json({ appointment: serialized });
    }

    if (action === 'complete-and-next') {
      appt.status = 'completed';
      appt.queueStatus = 'completed';
      await appt.save();

      const todayAppts = await Appointment.find({
        doctorId: appt.doctorId,
        date: todayKey,
      });
      const { waitingList } = buildDoctorTodayQueue(todayAppts);
      const nextEntry = waitingList[0] || null;
      let nextSerialized = null;

      if (nextEntry) {
        const nextDoc = await Appointment.findById(nextEntry.id);
        if (nextDoc) {
          nextDoc.queueStatus = 'in-consultation';
          await nextDoc.save();
          nextSerialized = serializeAppointment(nextDoc);

          emitScopedRealtimeEvent(io, nextDoc.clinicName, 'appointment:updated', {
            appointment: nextSerialized,
          });
          emitScopedRealtimeEvent(io, nextDoc.clinicName, 'token:called', {
            doctorId: nextDoc.doctorId.toString(),
            doctorName: nextDoc.doctorName,
            clinicName: nextDoc.clinicName,
            tokenNumber: nextDoc.tokenNumber,
            appointmentId: nextSerialized.id,
            patientId: nextSerialized.patientId,
          });
        }
      }

      const serialized = serializeAppointment(appt);
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: todayKey,
        reason: 'complete_and_next',
      });

      return res.json({
        appointment: serialized,
        nextAppointment: nextSerialized,
      });
    }

    if (action === 'skip') {
      const todayAppts = await Appointment.find({
        doctorId: appt.doctorId,
        date: todayKey,
      });
      const { waitingList } = buildDoctorTodayQueue(todayAppts);
      const idx = waitingList.findIndex((a) => a.id === appt._id.toString());

      if (idx !== -1) {
        const reordered = [...waitingList];
        if (idx < reordered.length - 1) {
          const [moved] = reordered.splice(idx, 1);
          reordered.splice(idx + 1, 0, moved);
        }

        await Promise.all(
          reordered.map((item, i) => {
            const update = { queueOrder: (i + 1) * 100 };
            if (item.id === appt._id.toString()) {
              update.queueStatus = 'skipped';
            }
            return Appointment.findByIdAndUpdate(item.id, { $set: update });
          })
        );
      } else {
        appt.queueStatus = 'skipped';
        await appt.save();
      }

      const updated = await Appointment.findById(appt._id);
      const serialized = serializeAppointment(updated);
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: todayKey,
        reason: 'skipped',
      });

      return res.json({ appointment: serialized });
    }

    if (action === 'no-show') {
      appt.status = 'cancelled';
      appt.queueStatus = 'no-show';
      appt.cancelledBy = 'doctor';
      appt.cancelledAt = new Date();
      await appt.save();

      const serialized = serializeAppointment(appt);
      emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
        appointment: serialized,
      });
      emitScopedRealtimeEvent(io, appt.clinicName, 'queue:updated', {
        doctorId: appt.doctorId.toString(),
        clinicName: appt.clinicName,
        date: todayKey,
        reason: 'no_show',
      });

      return res.json({ appointment: serialized });
    }

    return res.status(400).json({ error: `Unsupported queue action: ${action}` });
  } catch (err) {
    console.error('PATCH /api/queue/:appointmentId/queue-status error:', err);
    return res.status(500).json({ error: 'Failed to update queue status.' });
  }
});

/**
 * PATCH /api/queue/doctor/:doctorId/pause
 * Doctor-only: toggle or set queuePaused.
 */
router.patch(
  '/doctor/:doctorId/pause',
  authenticate,
  authorize('doctor'),
  async (req, res) => {
    try {
      if (req.user.doctorId !== req.params.doctorId) {
        return res.status(403).json({
          error: 'You can only pause or resume your own queue.',
        });
      }

      const doctor = await Doctor.findById(req.params.doctorId);
      if (!doctor) {
        return res.status(404).json({ error: 'Doctor not found.' });
      }

      doctor.queuePaused =
        typeof req.body?.queuePaused === 'boolean'
          ? req.body.queuePaused
          : !doctor.queuePaused;
      await doctor.save();

      const serialized = serializeDoctor(doctor);
      const io = req.app.get('io');
      emitScopedRealtimeEvent(io, doctor.clinicName, 'doctor:updated', {
        doctor: serialized,
      });
      emitScopedRealtimeEvent(io, doctor.clinicName, 'queue:updated', {
        doctorId: serialized.id,
        clinicName: doctor.clinicName,
        date: toDateKey(new Date()),
        reason: 'queue_pause_toggled',
      });

      return res.json({ doctor: serialized });
    } catch (err) {
      console.error('PATCH /api/queue/doctor/:doctorId/pause error:', err);
      return res.status(500).json({ error: 'Failed to toggle queue pause.' });
    }
  }
);

export default router;
