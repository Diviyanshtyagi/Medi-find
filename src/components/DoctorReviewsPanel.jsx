import React, { useState, useEffect } from 'react';
import { Star, MessageSquareText, Loader2 } from 'lucide-react';
import { reviewsApi } from '../services/api';

export default function DoctorReviewsPanel({ doctor }) {
  const [reviews, setReviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    if (!doctor?.id) return undefined;

    setLoading(true);
    setError('');
    reviewsApi
      .getForDoctor(doctor.id)
      .then((res) => {
        if (active) {
          setReviews(Array.isArray(res?.reviews) ? res.reviews : []);
        }
      })
      .catch((err) => {
        if (active) setError(err?.message || 'Unable to load reviews.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [doctor?.id, doctor?.reviewCount, doctor?.rating]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200/80 bg-gradient-to-r from-amber-50/80 via-white to-teal-50/60 p-4">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <Star className="h-6 w-6 fill-amber-400 text-amber-500" />
          </div>
          <div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900">
                {Number(doctor?.rating ?? 5).toFixed(1)}
              </span>
              <span className="text-xs font-semibold text-slate-500">out of 5.0</span>
            </div>
            <p className="text-xs text-slate-600">
              Based on <strong>{doctor?.reviewCount ?? 0}</strong> patient reviews
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <Star
              key={star}
              className={`h-4 w-4 ${
                star <= Math.round(Number(doctor?.rating ?? 5))
                  ? 'fill-amber-400 text-amber-400'
                  : 'text-slate-300'
              }`}
            />
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 py-8 text-xs font-semibold text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-[#0d9488]" />
          <span>Loading patient reviews...</span>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700">
          {error}
        </div>
      ) : reviews.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 p-8 text-center">
          <MessageSquareText className="mx-auto mb-2 h-8 w-8 text-slate-300" />
          <p className="text-sm font-bold text-slate-700">No written patient reviews yet</p>
          <p className="mt-1 text-xs text-slate-500">
            Completed consultation ratings submitted by patients will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-2xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-slate-900">{rev.patientName}</p>
                  <p className="text-[11px] text-slate-400">
                    {rev.updatedAt ? new Date(rev.updatedAt).toLocaleDateString() : ''}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  <span>{rev.rating}.0</span>
                </span>
              </div>
              {rev.comment && (
                <p className="mt-2 text-xs leading-relaxed text-slate-600 sm:text-sm">
                  {rev.comment}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
