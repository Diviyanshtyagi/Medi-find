import express from 'express';
import Doctor from '../models/Doctor.js';
import User from '../models/User.js';
import Appointment from '../models/Appointment.js';
import { authenticate, authorize } from '../middleware/auth.js';
import {
  serializeDoctor,
  manualStatusToDbStatus,
} from '../utils/serializers.js';
import {
  toDateKey,
  isDoctorAvailableToday,
  timeToMinutes,
  emitScopedRealtimeEvent,
} from '../utils/queueHelpers.js';

const router = express.Router();

/**
 * GET /api/doctors
 * Patient-only: list and optionally filter doctors by symptom, specialty, availability, and date.
 */
router.get('/', authenticate, authorize('patient'), async (req, res) => {
  try {
    const { symptom = '', specialty = '', availability = '', date = '', search = '' } = req.query;
    const allDoctors = await Doctor.find().sort({ createdAt: 1 });
    const now = new Date();
    const todayKey = toDateKey(now);

    let todayAppts = [];
    if (availability === 'now' || availability === 'today' || date) {
      const targetDate = date || todayKey;
      todayAppts = await Appointment.find({
        date: targetDate,
        status: { $ne: 'cancelled' },
      });
    }

    const apptsByDoc = new Map();
    for (const appt of todayAppts) {
      const id = appt.doctorId.toString();
      const list = apptsByDoc.get(id) || [];
      list.push(appt);
      apptsByDoc.set(id, list);
    }

    const q = String(search || symptom || '').trim().toLowerCase();

    const filtered = allDoctors.filter((doc) => {
      if (specialty && specialty !== 'All Specialties' && doc.specialty !== specialty) {
        return false;
      }

      if (q) {
        const matchesName = doc.name.toLowerCase().includes(q);
        const matchesSpec = doc.specialty.toLowerCase().includes(q);
        const matchesClinic = doc.clinicName.toLowerCase().includes(q);
        const matchesSym = (doc.treatedSymptoms || []).some((s) =>
          s.toLowerCase().includes(q)
        );
        if (!matchesName && !matchesSpec && !matchesClinic && !matchesSym) {
          return false;
        }
      }

      const docAppts = apptsByDoc.get(doc._id.toString()) || [];
      if (availability === 'now') {
        if (doc.status === 'off-duty') return false;
        if (doc.status !== 'available' && !isDoctorAvailableToday(doc, docAppts, now)) {
          return false;
        }
      } else if (availability === 'today') {
        if (!isDoctorAvailableToday(doc, docAppts, now)) {
          return false;
        }
      }

      if (date) {
        const override = (doc.availability || []).find((a) => a.date === date);
        const [y, m, d] = date.split('-').map(Number);
        const weekday = new Date(y, m - 1, d).getDay();
        const rawSlots = override ? override.slots : doc.weeklySchedule?.[weekday] || [];
        if (!rawSlots || rawSlots.length === 0) return false;
      }

      return true;
    });

    return res.json({
      doctors: filtered.map(serializeDoctor),
    });
  } catch (err) {
    console.error('GET /api/doctors error:', err);
    return res.status(500).json({ error: 'Failed to load doctors.' });
  }
});

/**
 * GET /api/doctors/:id
 * Single doctor profile (authenticated patient or doctor).
 */
router.get('/:id', authenticate, async (req, res) => {
  try {
    const doc = await Doctor.findById(req.params.id);
    if (!doc) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }
    return res.json({ doctor: serializeDoctor(doc) });
  } catch (err) {
    return res.status(404).json({ error: 'Doctor not found.' });
  }
});

/**
 * PUT /api/doctors/:id
 * Doctor-only: update profile, avatar, fee, clinic location/coordinates, symptoms, durations, and live status.
 */
router.put('/:id', authenticate, authorize('doctor'), async (req, res) => {
  try {
    if (req.user.doctorId !== req.params.id) {
      return res.status(403).json({
        error: 'You can only update your own doctor profile.',
      });
    }

    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor profile not found.' });
    }

    const body = req.body;
    if (body.name !== undefined) {
      const trimmed = String(body.name).trim();
      if (trimmed) {
        doctor.name = trimmed;
        const initials = trimmed
          .replace(/^Dr\.?\s+/i, '')
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('');
        if (initials) doctor.initials = initials;
        await User.updateMany({ doctorId: doctor._id }, { name: trimmed });
      }
    }
    if (body.specialty !== undefined) doctor.specialty = String(body.specialty).trim();
    if (body.qualifications !== undefined) doctor.qualifications = String(body.qualifications).trim();
    if (body.experience !== undefined) doctor.experience = Number(body.experience) || 0;
    if (body.bio !== undefined) doctor.bio = String(body.bio);

    if (body.avatar !== undefined || body.photo !== undefined) {
      doctor.avatar = String(body.avatar ?? body.photo ?? '');
    }
    if (body.clinicName !== undefined || body.clinic !== undefined) {
      doctor.clinicName = String(body.clinicName ?? body.clinic).trim();
    }
    if (body.location !== undefined) {
      doctor.location = String(body.location).trim();
    }
    if (body.address !== undefined) {
      doctor.address = String(body.address).trim();
    }
    if (body.coordinates && typeof body.coordinates === 'object') {
      doctor.coordinates = {
        lat: Number(body.coordinates.lat),
        lng: Number(body.coordinates.lng),
      };
    }
    if (body.consultationFee !== undefined || body.fee !== undefined) {
      doctor.consultationFee = Number(body.consultationFee ?? body.fee);
    }
    if (body.upiId !== undefined) {
      doctor.upiId = String(body.upiId).trim();
    }
    if (Array.isArray(body.treatedSymptoms)) {
      doctor.treatedSymptoms = body.treatedSymptoms.map((s) => String(s).trim()).filter(Boolean);
    }
    if (Array.isArray(body.supportedDurations) && body.supportedDurations.length > 0) {
      doctor.supportedDurations = body.supportedDurations
        .map(Number)
        .filter((n) => !Number.isNaN(n) && n > 0)
        .sort((a, b) => a - b);
    }
    if (body.status !== undefined || body.manualStatus !== undefined) {
      const rawStatus = body.status !== undefined ? body.status : body.manualStatus;
      doctor.status = rawStatus === null || rawStatus === '' ? null : manualStatusToDbStatus(rawStatus);
    }

    await doctor.save();
    const serialized = serializeDoctor(doctor);

    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, serialized.clinicName, 'doctor:updated', {
      doctor: serialized,
    });
    emitScopedRealtimeEvent(io, serialized.clinicName, 'queue:updated', {
      doctorId: serialized.id,
      clinicName: serialized.clinicName,
      reason: 'doctor_profile_updated',
    });

    return res.json({ doctor: serialized });
  } catch (err) {
    console.error('PUT /api/doctors/:id error:', err);
    return res.status(500).json({ error: 'Failed to update doctor profile.' });
  }
});

/**
 * PUT /api/doctors/:id/availability
 * Doctor-only: add, remove, or replace open time slots for a specific date.
 */
router.put('/:id/availability', authenticate, authorize('doctor'), async (req, res) => {
  try {
    if (req.user.doctorId !== req.params.id) {
      return res.status(403).json({
        error: 'You can only update your own availability.',
      });
    }

    const doctor = await Doctor.findById(req.params.id);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor profile not found.' });
    }

    const { date, slots, action, slot } = req.body;
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid date (YYYY-MM-DD) is required.' });
    }

    let nextSlots = [];
    const existingIdx = (doctor.availability || []).findIndex((a) => a.date === date);

    if (Array.isArray(slots)) {
      nextSlots = Array.from(new Set(slots)).sort(
        (a, b) => timeToMinutes(a) - timeToMinutes(b)
      );
    } else if (action && slot) {
      let baseSlots = [];
      if (existingIdx !== -1) {
        baseSlots = [...(doctor.availability[existingIdx].slots || [])];
      } else {
        const [y, m, d] = date.split('-').map(Number);
        const weekday = new Date(y, m - 1, d).getDay();
        baseSlots = [...(doctor.weeklySchedule?.[weekday] || [])];
      }

      if (action === 'add') {
        nextSlots = Array.from(new Set([...baseSlots, slot])).sort(
          (a, b) => timeToMinutes(a) - timeToMinutes(b)
        );
      } else if (action === 'remove') {
        nextSlots = baseSlots.filter((s) => s !== slot);
      } else {
        return res.status(400).json({ error: 'Invalid availability action.' });
      }
    } else {
      return res.status(400).json({
        error: 'Provide either slots array or action (add/remove) with slot.',
      });
    }

    if (existingIdx !== -1) {
      doctor.availability[existingIdx].slots = nextSlots;
    } else {
      doctor.availability.push({ date, slots: nextSlots });
    }

    doctor.markModified('availability');
    await doctor.save();

    const serialized = serializeDoctor(doctor);
    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, serialized.clinicName, 'doctor:updated', {
      doctor: serialized,
    });

    return res.json({ doctor: serialized });
  } catch (err) {
    console.error('PUT /api/doctors/:id/availability error:', err);
    return res.status(500).json({ error: 'Failed to update availability.' });
  }
});

export default router;
