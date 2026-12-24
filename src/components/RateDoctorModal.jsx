import React, { useState, useEffect } from 'react';
import { Star, X, MessageSquare, CheckCircle2 } from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';

const RATING_LABELS = {
  1: 'Poor',
  2: 'Fair',
  3: 'Good',
  4: 'Very Good',
  5: 'Excellent',
};

export default function RateDoctorModal({
  isOpen,
  appointment,
  doctor,
  onSubmit,
  onClose,
}) {
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const appointmentId = appointment?.id || null;

  useEffect(() => {
    if (isOpen && appointmentId) {
      setRating(appointment?.review?.rating || 5);
      setHovered(0);
      setComment(appointment?.review?.comment || '');
      setError('');
    }
    // Only re-initialize form when modal opens or targets a different appointment
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, appointmentId]);

  if (!isOpen || !appointment) return null;

  const activeStars = hovered || rating;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(appointment.id, { rating, comment });
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to save rating right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-xs"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-amber-50/80 via-white to-teal-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            {doctor && <DoctorAvatar doctor={doctor} size="sm" />}
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {appointment.review?.rating ? 'Update Your Rating' : 'Rate Consultation'}
              </h3>
              <p className="text-xs text-slate-500">
                {appointment.doctorName} · {appointment.clinic}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-5">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 text-center">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              How was your experience?
            </p>
            <div className="mt-3 flex items-center justify-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  onMouseEnter={() => setHovered(star)}
                  onMouseLeave={() => setHovered(0)}
                  onClick={() => setRating(star)}
                  className="rounded-lg p-1 transition hover:scale-110 cursor-pointer"
                  aria-label={`Rate ${star} stars`}
                >
                  <Star
                    className={`h-8 w-8 transition ${
                      star <= activeStars
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-slate-300'
                    }`}
                  />
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm font-bold text-amber-700">
              {activeStars}/5 · {RATING_LABELS[activeStars]}
            </p>
          </div>

          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <MessageSquare className="h-3.5 w-3.5 text-[#0d9488]" />
              <span>Write a short review (optional)</span>
            </label>
            <textarea
              rows={3}
              maxLength={800}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Share feedback on wait time, diagnosis clarity, and clinic care..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm text-slate-800 focus:border-[#0d9488] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-xs transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{submitting ? 'Saving...' : 'Submit Rating'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
