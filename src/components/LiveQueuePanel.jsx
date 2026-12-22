import React, { useState, useMemo } from 'react';
import {
  Users,
  Play,
  Pause,
  UserPlus,
  CheckCircle2,
  Pill,
  Phone,
  FileText,
  Clock,
  ArrowDown,
  UserX,
  PhoneCall,
  X,
  AlertCircle,
} from 'lucide-react';
import { useAppointments } from '../context/AppointmentsContext';
import { useDoctors } from '../context/DoctorsContext';
import { getDoctorTodayQueue } from '../utils/queue';
import {
  ALL_DURATION_OPTIONS,
  formatTimeRange12h,
  getDoctorSupportedDurations,
} from '../utils/availability';

const QUEUE_STATUS_STYLES = {
  waiting: {
    label: 'Waiting',
    className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
  },
  'checked-in': {
    label: 'Checked In',
    className: 'bg-sky-100 text-[#0284c7] ring-1 ring-sky-200',
  },
  'in-consultation': {
    label: 'In Consultation',
    className: 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-300',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  },
  'no-show': {
    label: 'No-Show',
    className: 'bg-rose-100 text-rose-700 ring-1 ring-rose-200',
  },
};

export default function LiveQueuePanel({
  doctor,
  currentTime,
  onOpenPrescription,
  onNotify,
}) {
  const {
    appointments,
    addWalkInPatient,
    callPatientNow,
    completeAndCallNext,
    skipMoveDown,
    markNoShow,
  } = useAppointments();
  const { toggleDoctorQueuePaused } = useDoctors();

  const [showWalkInForm, setShowWalkInForm] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInSymptom, setWalkInSymptom] = useState('');
  const [walkInDuration, setWalkInDuration] = useState(() => {
    const supported = getDoctorSupportedDurations(doctor);
    return supported.includes(30) ? 30 : supported[0];
  });
  const [walkInError, setWalkInError] = useState('');

  const { nowServing, waitingList, finishedList } = useMemo(
    () => getDoctorTodayQueue(doctor.id, appointments, currentTime),
    [doctor.id, appointments, currentTime]
  );

  const supportedDurations = useMemo(
    () => getDoctorSupportedDurations(doctor),
    [doctor]
  );

  const handleAddWalkIn = async (e) => {
    e.preventDefault();
    if (!walkInName.trim()) {
      setWalkInError('Please enter the walk-in patient name.');
      return;
    }

    try {
      const token = await addWalkInPatient({
        doctor,
        patientName: walkInName,
        phone: walkInPhone,
        symptomNote: walkInSymptom,
        duration: Number(walkInDuration) || 30,
      });

      setWalkInName('');
      setWalkInPhone('');
      setWalkInSymptom('');
      setWalkInError('');
      setShowWalkInForm(false);
      onNotify?.(`Added walk-in patient with token ${token}.`);
    } catch (err) {
      setWalkInError(err.message || 'Failed to add walk-in patient.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Queue Header Controls */}
      <section className="flex flex-col justify-between gap-4 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center sm:p-6">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900 sm:text-lg">
              <Users className="h-5 w-5 text-[#0d9488]" />
              <span>Today&apos;s Waiting Room Queue</span>
            </h2>
            {doctor.queuePaused && (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800 ring-1 ring-amber-300">
                <Pause className="h-3 w-3" />
                Queue Paused (Short Break)
              </span>
            )}
          </div>
          <p className="mt-0.5 text-xs text-slate-500">
            {waitingList.length} {waitingList.length === 1 ? 'patient' : 'patients'} waiting ·{' '}
            {nowServing ? `Currently serving ${nowServing.tokenNumber}` : 'No patient in room'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              toggleDoctorQueuePaused(doctor.id);
              onNotify?.(
                doctor.queuePaused
                  ? 'Queue resumed — patients notified.'
                  : 'Queue paused — patients see break notice.'
              );
            }}
            className={`inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
              doctor.queuePaused
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'border border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100'
            }`}
          >
            {doctor.queuePaused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                <span>Resume Queue</span>
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Queue</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowWalkInForm((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0284c7] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-sky-700 cursor-pointer"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>+ Add Walk-In Patient</span>
          </button>
        </div>
      </section>

      {/* Inline Add Walk-In Form */}
      {showWalkInForm && (
        <section className="rounded-3xl border border-sky-200 bg-sky-50/60 p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Register Walk-In Patient</h3>
            <button
              type="button"
              onClick={() => setShowWalkInForm(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {walkInError && (
            <div className="mb-3 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{walkInError}</span>
            </div>
          )}

          <form onSubmit={handleAddWalkIn} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={walkInName}
              onChange={(e) => {
                setWalkInName(e.target.value);
                setWalkInError('');
              }}
              placeholder="Patient Full Name *"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-[#0284c7] focus:outline-none"
            />
            <input
              type="tel"
              value={walkInPhone}
              onChange={(e) => setWalkInPhone(e.target.value)}
              placeholder="Phone (optional)"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-[#0284c7] focus:outline-none"
            />
            <input
              type="text"
              value={walkInSymptom}
              onChange={(e) => setWalkInSymptom(e.target.value)}
              placeholder="Symptom note"
              className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs sm:text-sm focus:border-[#0284c7] focus:outline-none"
            />
            <select
              value={walkInDuration}
              onChange={(e) => setWalkInDuration(Number(e.target.value))}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 sm:text-sm focus:border-[#0284c7] focus:outline-none"
            >
              {(supportedDurations.length > 0 ? supportedDurations : ALL_DURATION_OPTIONS).map(
                (m) => (
                  <option key={m} value={m}>
                    {m} min visit
                  </option>
                )
              )}
            </select>
            <button
              type="submit"
              className="rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 sm:text-sm cursor-pointer"
            >
              Issue Token
            </button>
          </form>
        </section>
      )}

      {/* Now Serving Spotlight Card */}
      <section className="rounded-3xl border-2 border-emerald-200 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/60 p-5 shadow-sm sm:p-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold uppercase tracking-wider text-emerald-800">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            Now Serving
          </span>
          {nowServing && (
            <span className="text-xs font-semibold text-slate-500">
              {nowServing.isWalkIn ? 'Walk-In Token' : 'Scheduled Slot'}
            </span>
          )}
        </div>

        {nowServing ? (
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex items-start gap-4">
              <div className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl bg-[#0d9488] text-white shadow-sm">
                <span className="text-[10px] font-semibold uppercase opacity-80">Token</span>
                <span className="text-lg font-extrabold leading-none">
                  {nowServing.tokenNumber}
                </span>
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-extrabold text-slate-900">
                    {nowServing.patientName}
                  </h3>
                  <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 ring-1 ring-slate-200">
                    {nowServing.duration || 30} min
                  </span>
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    {nowServing.phone}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Clock className="h-3.5 w-3.5 text-[#0d9488]" />
                    {formatTimeRange12h(nowServing.time, nowServing.duration || 30)}
                  </span>
                </div>
                <p className="mt-2 flex items-start gap-1.5 text-xs text-slate-700 sm:text-sm">
                  <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                  <span>{nowServing.symptomNote}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onOpenPrescription?.(nowServing.id)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-4 py-2.5 text-xs font-bold text-[#0284c7] shadow-2xs transition hover:bg-sky-50 sm:text-sm cursor-pointer"
              >
                <Pill className="h-4 w-4" />
                <span>
                  {nowServing.prescription ? 'Edit Prescription' : 'Prescribe Medicine'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  completeAndCallNext(doctor.id, nowServing.id);
                  onNotify?.(
                    waitingList[0]
                      ? `Completed ${nowServing.tokenNumber} & called ${waitingList[0].tokenNumber}.`
                      : `Completed consultation for ${nowServing.tokenNumber}.`
                  );
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 sm:text-sm cursor-pointer"
              >
                <CheckCircle2 className="h-4 w-4" />
                <span>Complete & Call Next</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-between gap-3 py-2 sm:flex-row sm:items-center">
            <p className="text-sm font-medium text-slate-600">
              No patient is currently inside the consultation room.
            </p>
            {waitingList.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  callPatientNow(doctor.id, waitingList[0].id);
                  onNotify?.(`Called ${waitingList[0].tokenNumber} (${waitingList[0].patientName}).`);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-teal-700 sm:text-sm cursor-pointer"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Call Next ({waitingList[0].tokenNumber})</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Waiting Queue List */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Waiting Queue ({waitingList.length})
          </h3>
          <span className="text-xs text-slate-500">Ordered by queue position</span>
        </div>

        {waitingList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-10 text-center text-xs text-slate-500 sm:text-sm">
            No patients currently waiting in today&apos;s queue.
          </div>
        ) : (
          <div className="space-y-3">
            {waitingList.map((appt, index) => {
              const badge =
                QUEUE_STATUS_STYLES[appt.queueStatus] || QUEUE_STATUS_STYLES.waiting;

              return (
                <div
                  key={appt.id}
                  className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-slate-900 ring-1 ring-slate-200">
                      <span className="text-[9px] font-bold uppercase text-slate-400">
                        #{index + 1}
                      </span>
                      <span className="text-sm font-extrabold text-[#0d9488]">
                        {appt.tokenNumber}
                      </span>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-slate-900">
                          {appt.patientName}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                        {appt.isWalkIn && (
                          <span className="rounded-full bg-purple-50 px-2 py-0.5 text-[10px] font-bold text-purple-700 ring-1 ring-purple-200">
                            Walk-In
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span>{appt.phone}</span>
                        <span>·</span>
                        <span>
                          {formatTimeRange12h(appt.time, appt.duration || 30)} ({appt.duration || 30}{' '}
                          min)
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">{appt.symptomNote}</p>
                    </div>
                  </div>

                  {/* Queue Row Actions */}
                  <div className="flex flex-wrap items-center gap-2 sm:justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        callPatientNow(doctor.id, appt.id);
                        onNotify?.(`Called ${appt.tokenNumber} (${appt.patientName}) into consultation.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0d9488] px-3 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <PhoneCall className="h-3.5 w-3.5" />
                      <span>Call Now</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        skipMoveDown(doctor.id, appt.id);
                        onNotify?.(`Moved ${appt.tokenNumber} down in queue.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                      <span>Skip / Move Down</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        markNoShow(appt.id);
                        onNotify?.(`Marked ${appt.tokenNumber} as No-Show.`);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>Mark No-Show</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Finished Today (Completed & No-Show) */}
      {finishedList.length > 0 && (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h3 className="mb-3 text-sm font-bold text-slate-800">
            Completed & No-Show Today ({finishedList.length})
          </h3>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {finishedList.map((appt) => {
              const badge =
                QUEUE_STATUS_STYLES[appt.queueStatus] || QUEUE_STATUS_STYLES.completed;
              return (
                <div
                  key={appt.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-slate-50/60 p-3 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-extrabold text-slate-700">{appt.tokenNumber}</span>
                      <span className="truncate font-bold text-slate-900">
                        {appt.patientName}
                      </span>
                    </div>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {appt.queueStatus === 'completed' && (
                    <button
                      type="button"
                      onClick={() => onOpenPrescription?.(appt.id)}
                      className="shrink-0 rounded-lg border border-sky-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0284c7] hover:bg-sky-50 cursor-pointer"
                    >
                      {appt.prescription ? 'Edit Rx' : 'Prescribe'}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
