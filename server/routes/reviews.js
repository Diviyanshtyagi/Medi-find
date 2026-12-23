import express from 'express';
import Appointment from '../models/Appointment.js';
import Doctor from '../models/Doctor.js';
import Review from '../models/Review.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { serializeAppointment, serializeDoctor } from '../utils/serializers.js';
import { emitScopedRealtimeEvent } from '../utils/queueHelpers.js';

const router = express.Router();

function serializeReview(rev) {
  const plain = typeof rev.toObject === 'function' ? rev.toObject() : rev;
  return {
    id: plain._id.toString(),
    appointmentId: plain.appointmentId?.toString
      ? plain.appointmentId.toString()
      : plain.appointmentId,
    doctorId: plain.doctorId?.toString ? plain.doctorId.toString() : plain.doctorId,
    patientId: plain.patientId?.toString ? plain.patientId.toString() : plain.patientId,
    patientName: plain.patientName,
    rating: Number(plain.rating),
    comment: plain.comment || '',
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
}

/**
 * GET /api/reviews/doctor/:doctorId
 * Authenticated: returns patient reviews & aggregate rating for a doctor.
 */
router.get('/doctor/:doctorId', authenticate, async (req, res) => {
  try {
    const doctor = await Doctor.findById(req.params.doctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor not found.' });
    }

    const reviews = await Review.find({ doctorId: doctor._id })
      .sort({ updatedAt: -1 })
      .limit(50);

    return res.json({
      reviews: reviews.map(serializeReview),
      rating: doctor.rating ?? 5.0,
      reviewCount: doctor.reviewCount ?? 0,
    });
  } catch (err) {
    console.error('GET /api/reviews/doctor/:doctorId error:', err);
    return res.status(500).json({ error: 'Failed to load doctor reviews.' });
  }
});

/**
 * POST /api/reviews
 * Patient-only: rate a completed consultation (1-5 stars + optional review comment).
 * Upserts per appointmentId and recalculates Doctor.rating & Doctor.reviewCount.
 */
router.post('/', authenticate, authorize('patient'), async (req, res) => {
  try {
    const { appointmentId, rating, comment = '' } = req.body;
    const numericRating = Number(rating);

    if (!appointmentId) {
      return res.status(400).json({ error: 'appointmentId is required.' });
    }
    if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
      return res.status(400).json({ error: 'Rating must be between 1 and 5.' });
    }

    const cleanRating = Math.round(numericRating);
    const cleanComment = String(comment || '').trim().slice(0, 800);

    const appt = await Appointment.findById(appointmentId);
    if (!appt) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }
    if (appt.patientId.toString() !== req.user.id) {
      return res.status(403).json({ error: 'You can only rate your own appointments.' });
    }
    if (appt.status !== 'completed' && appt.queueStatus !== 'completed') {
      return res.status(400).json({
        error: 'You can only rate an appointment after the consultation is completed.',
      });
    }

    const doctor = await Doctor.findById(appt.doctorId);
    if (!doctor) {
      return res.status(404).json({ error: 'Doctor profile not found.' });
    }

    // Snapshot initial baseline before adding first patient review so updates never double-count
    if (doctor.baseReviewCount === null || doctor.baseReviewCount === undefined) {
      doctor.baseRating = Number(doctor.rating ?? 5.0);
      doctor.baseReviewCount = Number(doctor.reviewCount ?? 0);
    }

    const review = await Review.findOneAndUpdate(
      { appointmentId: appt._id },
      {
        $set: {
          doctorId: doctor._id,
          patientId: appt.patientId,
          patientName: appt.patientName || req.user.name,
          rating: cleanRating,
          comment: cleanComment,
        },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    appt.review = {
      rating: cleanRating,
      comment: cleanComment,
      ratedAt: new Date(),
    };
    await appt.save();

    const allReviews = await Review.find({ doctorId: doctor._id }).select('rating');
    const baseCount = Number(doctor.baseReviewCount || 0);
    const baseRating = Number(doctor.baseRating ?? 5.0);
    const reviewsSum = allReviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    const totalCount = baseCount + allReviews.length;

    doctor.reviewCount = totalCount;
    doctor.rating =
      totalCount > 0
        ? Math.round(((baseRating * baseCount + reviewsSum) / totalCount) * 10) / 10
        : 5.0;
    await doctor.save();

    const serializedDoc = serializeDoctor(doctor);
    const serializedAppt = serializeAppointment(appt);

    const io = req.app.get('io');
    emitScopedRealtimeEvent(io, doctor.clinicName, 'doctor:updated', {
      doctor: serializedDoc,
    });
    emitScopedRealtimeEvent(io, appt.clinicName, 'appointment:updated', {
      appointment: serializedAppt,
    });

    return res.json({
      review: serializeReview(review),
      doctor: serializedDoc,
      appointment: serializedAppt,
    });
  } catch (err) {
    console.error('POST /api/reviews error:', err);
    return res.status(500).json({ error: 'Failed to submit rating.' });
  }
});

export default router;
