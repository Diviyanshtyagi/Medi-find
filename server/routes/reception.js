import express from 'express';
import Doctor from '../models/Doctor.js';
import Appointment from '../models/Appointment.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import { toDateKey, buildPrivacySafeReceptionSnapshot } from '../utils/queueHelpers.js';

const router = express.Router();

/**
 * GET /api/reception/queue
 * Strictly protected for logged-in Hospital / Clinic accounts (`role === "hospital"`).
 * Automatically filters doctors and today's queue by req.user.clinicName (case-insensitive exact match).
 */
router.get('/queue', authenticate, requireRole('hospital'), async (req, res) => {
  try {
    const hospitalClinicName = (req.user.clinicName || '').trim();
    if (!hospitalClinicName) {
      return res.status(403).json({
        error: 'Hospital account does not have an assigned clinicName.',
      });
    }

    const now = new Date();
    const todayKey = toDateKey(now);

    const [doctors, todayAppointments] = await Promise.all([
      Doctor.find().sort({ createdAt: 1 }),
      Appointment.find({ date: todayKey }),
    ]);

    const snapshot = buildPrivacySafeReceptionSnapshot(
      doctors,
      todayAppointments,
      hospitalClinicName,
      now
    );

    return res.json({
      clinicName: hospitalClinicName,
      hospitalAddress: req.user.hospitalAddress || '',
      doctors: snapshot.doctors,
      updatedAt: snapshot.updatedAt,
    });
  } catch (err) {
    console.error('GET /api/reception/queue error:', err);
    return res.status(500).json({ error: 'Failed to load hospital reception queue.' });
  }
});

export default router;
