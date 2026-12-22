import React from 'react';
import {
  Star,
  MapPin,
  BriefcaseMedical,
  Clock,
  CalendarPlus,
  ChevronRight,
  Stethoscope,
  Navigation,
  Ticket,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import { formatDistanceKm } from '../utils/distance';

const STATUS_BADGE_STYLES = {
  available_now: {
    container: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
    dot: 'bg-emerald-500 animate-pulse',
  },
  next_available: {
    container: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
    dot: 'bg-amber-500',
  },
  off_duty: {
    container: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
    dot: 'bg-slate-400',
  },
};

export default function DoctorCard({
  doctor,
  availability,
  distanceKm,
  searchQuery,
  onSelectDoctor,
  onQuickBookSlot,
  onGetDirections,
  onJoinWalkInQueue,
}) {
  const badgeStyle = STATUS_BADGE_STYLES[availability.status] || STATUS_BADGE_STYLES.off_duty;
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const distanceLabel = formatDistanceKm(distanceKm);

  return (
    <article className="group flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md">
      <div>
        {/* Top Row: Status Badge & Rating */}
        <div className="mb-4 flex items-center justify-between gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${badgeStyle.container}`}
          >
            <span className={`h-2 w-2 rounded-full ${badgeStyle.dot}`} />
            <span className="truncate">{availability.badgeText}</span>
          </span>

          <div className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200/70">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            <span>{doctor.rating.toFixed(1)}</span>
            <span className="font-normal text-slate-400">({doctor.reviewCount})</span>
          </div>
        </div>

        {/* Doctor Identity */}
        <div className="flex items-start gap-3.5">
          <DoctorAvatar doctor={doctor} size="md" />

          <div className="min-w-0 flex-1">
            <button
              type="button"
              onClick={() => onSelectDoctor(doctor)}
              className="text-left text-base font-bold text-slate-900 transition group-hover:text-[#0d9488] cursor-pointer"
            >
              {doctor.name}
            </button>

            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-xs font-semibold text-[#0d9488]">
                <Stethoscope className="h-3 w-3" />
                {doctor.specialty}
              </span>
            </div>

            <p className="mt-1.5 truncate text-xs text-slate-500" title={doctor.qualifications}>
              {doctor.qualifications}
            </p>
          </div>
        </div>

        {/* Key Metadata */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 p-3 text-xs">
          <div className="flex items-center gap-2 text-slate-600">
            <BriefcaseMedical className="h-3.5 w-3.5 shrink-0 text-[#0284c7]" />
            <span>
              <strong className="font-semibold text-slate-800">{doctor.experience} yrs</strong> exp.
            </span>
          </div>

          <div className="flex items-center justify-end gap-1.5 text-slate-600">
            <span className="text-slate-500">Fee:</span>
            <strong className="text-sm font-bold text-slate-900">₹{doctor.fee}</strong>
          </div>

          <div className="col-span-2 flex items-start justify-between gap-2 text-slate-600">
            <div className="flex min-w-0 items-start gap-2">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0d9488]" />
              <div className="min-w-0">
                <p
                  className="truncate font-medium text-slate-700"
                  title={`${doctor.clinic} — ${doctor.address}`}
                >
                  {doctor.clinic}
                </p>
                <p className="truncate text-[11px] text-slate-500" title={doctor.address}>
                  {doctor.address}
                </p>
              </div>
            </div>
            {distanceLabel && (
              <span className="shrink-0 rounded-full bg-sky-100/80 px-2 py-0.5 text-[11px] font-bold text-[#0284c7]">
                {distanceLabel}
              </span>
            )}
          </div>
        </div>

        {/* Treated Symptoms */}
        <div className="mt-3.5">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Treats Symptoms
          </p>
          <div className="flex flex-wrap gap-1.5">
            {doctor.treatedSymptoms.slice(0, 4).map((symptom) => {
              const isMatch =
                normalizedQuery && symptom.toLowerCase().includes(normalizedQuery);
              return (
                <span
                  key={symptom}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                    isMatch
                      ? 'bg-teal-100 text-teal-800 ring-1 ring-teal-300 font-semibold'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {symptom}
                </span>
              );
            })}
            {doctor.treatedSymptoms.length > 4 && (
              <span className="rounded-full bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-400">
                +{doctor.treatedSymptoms.length - 4} more
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom: Next 3 Available Slots + Action */}
      <div className="mt-4 border-t border-slate-100 pt-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Clock className="h-3 w-3 text-[#0d9488]" />
            Next Open Slots
          </span>
          {availability.nextThreeSlots.length > 0 && (
            <span className="text-[11px] font-medium text-teal-700">Click slot to book</span>
          )}
        </div>

        {availability.nextThreeSlots.length > 0 ? (
          <div className="grid grid-cols-3 gap-1.5">
            {availability.nextThreeSlots.map((slot) => (
              <button
                key={`${slot.dateKey}-${slot.time}`}
                type="button"
                onClick={() => onQuickBookSlot(doctor, slot.dateKey, slot.time)}
                className="flex flex-col items-center justify-center rounded-lg border border-teal-200/80 bg-teal-50/60 px-1.5 py-1.5 text-center transition hover:border-[#0d9488] hover:bg-[#0d9488] hover:text-white cursor-pointer group/slot"
              >
                <span className="text-[10px] font-medium text-teal-700 group-hover/slot:text-teal-50">
                  {slot.dayLabel}
                </span>
                <span className="text-xs font-bold text-slate-800 group-hover/slot:text-white">
                  {slot.displayTime}
                </span>
              </button>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-slate-50 px-3 py-2 text-center text-xs text-slate-500">
            {doctor.offDutyReason || 'No open slots available in the selected window'}
          </div>
        )}

        {availability.status === 'available_now' && onJoinWalkInQueue && (
          <button
            type="button"
            onClick={() => onJoinWalkInQueue(doctor)}
            className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white cursor-pointer"
          >
            <Ticket className="h-3.5 w-3.5" />
            <span>Join Live Walk-In Queue</span>
          </button>
        )}

        <div className="mt-2.5 flex gap-2">
          <button
            type="button"
            onClick={() => onGetDirections(doctor)}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-[#0284c7] cursor-pointer"
            title="View clinic location & directions"
          >
            <Navigation className="h-3.5 w-3.5" />
            <span>Directions</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectDoctor(doctor)}
            className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/40 cursor-pointer"
          >
            <CalendarPlus className="h-3.5 w-3.5" />
            <span>View Schedule & Book</span>
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
