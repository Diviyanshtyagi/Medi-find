import React, { useState, useEffect, useRef } from 'react';
import {
  BellRing,
  Pause,
  UserCheck,
  ChevronDown,
  ChevronUp,
  Users,
  Clock,
  Ticket,
  CalendarCheck2,
  Navigation,
  MapPin,
} from 'lucide-react';
import { useAppointments } from '../context/AppointmentsContext';
import { formatDistanceKm, getGoogleMapsDirectionsUrl } from '../utils/distance';

const ROW_STATUS_STYLES = {
  'in-room': {
    label: 'In Room',
    className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
    dotClass: 'bg-emerald-500 animate-pulse',
  },
  'up-next': {
    label: 'Up Next',
    className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
    dotClass: 'bg-amber-500',
  },
  'checked-in': {
    label: 'Checked In',
    className: 'bg-sky-100 text-[#0284c7] ring-1 ring-sky-200',
    dotClass: 'bg-[#0284c7]',
  },
  waiting: {
    label: 'Waiting',
    className: 'bg-slate-100 text-slate-700 ring-1 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
  skipped: {
    label: 'Skipped',
    className: 'bg-slate-100 text-slate-500 ring-1 ring-slate-200',
    dotClass: 'bg-slate-400',
  },
};

export default function LiveClinicQueueTracker({
  trackers,
  selectedIndex: controlledIndex,
  onSelectIndex,
  onOpenAppointments,
  onNotify,
  userLocation = null,
  triggeredLeaveAlertIds = null,
  compact = false,
}) {
  const { checkInAppointment } = useAppointments();
  const [internalIdx, setInternalIdx] = useState(0);
  const [isWaitingListOpen, setIsWaitingListOpen] = useState(true);
  const myRowRef = useRef(null);

  const selectedIdx =
    typeof controlledIndex === 'number' ? controlledIndex : internalIdx;
  const setSelectedIdx = onSelectIndex || setInternalIdx;

  useEffect(() => {
    if (selectedIdx >= trackers.length) {
      setSelectedIdx(0);
    }
  }, [trackers.length, selectedIdx, setSelectedIdx]);

  const activeTracker = trackers[selectedIdx] || trackers[0];

  // Auto-scroll the logged-in patient's row into view when expanded or updated
  useEffect(() => {
    if (isWaitingListOpen && myRowRef.current) {
      myRowRef.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [
    isWaitingListOpen,
    activeTracker?.yourToken,
    activeTracker?.waitingEntries?.length,
    activeTracker?.nowServingToken,
  ]);

  if (!activeTracker) return null;

  const { appointment: qAppt, waitingEntries = [] } = activeTracker;
  const canCheckIn =
    activeTracker.queueStatus === 'waiting' || activeTracker.queueStatus === 'skipped';

  // Header status pill & alert theme
  let headerStatusPill = {
    label: activeTracker.queueStatus === 'checked-in' ? 'Checked In' : 'Waiting',
    className: 'bg-teal-50 text-[#0d9488] ring-1 ring-teal-200',
  };
  let cardBorderTheme = 'border-teal-200 bg-white';
  let alertConfig = {
    container: 'bg-gradient-to-r from-[#0d9488] to-[#0284c7] text-white',
    icon: BellRing,
    message: "You are in the live queue — we'll alert you when it's your turn",
    animateIcon: false,
  };

  if (activeTracker.isQueuePaused) {
    headerStatusPill = {
      label: 'Paused',
      className: 'bg-slate-200 text-slate-700 ring-1 ring-slate-300',
    };
    cardBorderTheme = 'border-slate-300 bg-slate-50/60';
    alertConfig = {
      container: 'bg-slate-700 text-white',
      icon: Pause,
      message: 'Doctor is on a short break — Queue paused',
      animateIcon: false,
    };
  } else if (activeTracker.isTurn) {
    headerStatusPill = {
      label: 'In Room',
      className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
    };
    cardBorderTheme = 'border-2 border-emerald-400 bg-emerald-50/70';
    alertConfig = {
      container: 'bg-emerald-600 text-white',
      icon: BellRing,
      message: "It's Your Turn! Please proceed to the doctor's room",
      animateIcon: true,
    };
  } else if (activeTracker.isNext) {
    headerStatusPill = {
      label: "You're Next",
      className: 'bg-amber-100 text-amber-800 ring-1 ring-amber-300',
    };
    cardBorderTheme = 'border-2 border-amber-400 bg-amber-50/70';
    alertConfig = {
      container: 'bg-amber-500 text-white',
      icon: BellRing,
      message: "You're Next! Please be ready near the doctor's room",
      animateIcon: false,
    };
  }

  const AlertIcon = alertConfig.icon;
  const travel = activeTracker.travelEstimate || null;
  const formattedDistance = travel?.distanceKm != null ? formatDistanceKm(travel.distanceKm) : null;
  const showLeaveNowBanner =
    !activeTracker.isTurn &&
    (activeTracker.isTimeToLeave || triggeredLeaveAlertIds?.has(qAppt.id));
  const navUrl = activeTracker.doctor?.coordinates
    ? getGoogleMapsDirectionsUrl(activeTracker.doctor.coordinates, userLocation, 'driving')
    : null;

  return (
    <div className="space-y-3">
      {/* Multi-queue switcher when patient has 2+ active queues today */}
      {trackers.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mr-1">
            Active Queues:
          </span>
          {trackers.map((t, idx) => {
            const isSelected = idx === selectedIdx;
            return (
              <button
                key={t.appointment.id}
                type="button"
                onClick={() => setSelectedIdx(idx)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#0d9488] text-white shadow-xs'
                    : 'border border-slate-200 bg-white text-slate-700 hover:border-teal-300'
                }`}
              >
                <Ticket className="h-3.5 w-3.5" />
                <span>
                  {t.yourToken} · {t.appointment.doctorName}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Main Live Clinic Queue Tracker Card */}
      <div className={`rounded-2xl border shadow-sm transition-colors ${cardBorderTheme} ${compact ? 'p-4' : 'p-4 sm:p-5'}`}>
        {/* Card Header */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                LIVE CLINIC QUEUE TRACKER
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${headerStatusPill.className}`}
              >
                {activeTracker.isTurn && (
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                )}
                {headerStatusPill.label}
              </span>
            </div>
            <p className="mt-0.5 text-sm font-bold text-slate-900 sm:text-base">
              {qAppt.doctorName} · <span className="font-semibold text-slate-600">{qAppt.clinic}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canCheckIn ? (
              <button
                type="button"
                onClick={() => {
                  checkInAppointment(qAppt.id);
                  onNotify?.(`Checked in for ${qAppt.tokenNumber}!`);
                }}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0284c7] px-3 py-1.5 text-xs font-bold text-white shadow-2xs hover:bg-sky-700 cursor-pointer"
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Check In</span>
              </button>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-xl bg-white/90 px-2.5 py-1 text-xs font-bold text-[#0d9488] ring-1 ring-teal-200">
                <UserCheck className="h-3.5 w-3.5" />
                <span>{activeTracker.isTurn ? 'In Room' : 'Checked In'}</span>
              </span>
            )}

            {onOpenAppointments && (
              <button
                type="button"
                onClick={onOpenAppointments}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300 hover:text-[#0d9488] cursor-pointer"
              >
                <CalendarCheck2 className="h-3.5 w-3.5" />
                <span>My Appointments</span>
              </button>
            )}
          </div>
        </div>

        {/* Dynamic Alert Banner */}
        <div
          className={`mt-3 flex items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-bold sm:text-sm ${alertConfig.container}`}
        >
          <AlertIcon
            className={`h-4 w-4 shrink-0 ${alertConfig.animateIcon ? 'animate-bounce' : ''}`}
          />
          <span>{alertConfig.message}</span>
        </div>

        {/* Travel ETA Pill & Time-to-Leave Banner */}
        {(travel || showLeaveNowBanner) && (
          <div className="mt-2.5 space-y-2">
            {travel && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-200/80 bg-sky-50/80 px-3 py-2 text-xs">
                <span className="inline-flex items-center gap-1.5 font-bold text-[#0284c7]">
                  <MapPin className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {formattedDistance} • ~{travel.travelMinutes} min travel
                  </span>
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  {travel.source === 'google_maps' ? 'Live Driving ETA' : 'City ETA (+5m buffer)'}
                </span>
              </div>
            )}

            {showLeaveNowBanner && (
              <div className="flex flex-col gap-2.5 rounded-xl border-2 border-amber-400 bg-gradient-to-r from-amber-50 via-amber-50 to-sky-50 p-3 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-2">
                  <BellRing className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 animate-bounce" />
                  <div>
                    <p className="text-xs font-extrabold text-amber-950 sm:text-sm">
                      Time to Leave Now!
                    </p>
                    <p className="text-[11px] font-semibold text-amber-900/90">
                      {travel
                        ? `${formattedDistance} away (~${travel.travelMinutes} min travel) · Your token ${activeTracker.yourToken} is coming up soon.`
                        : `Your token ${activeTracker.yourToken} is coming up soon — please head to the clinic.`}
                    </p>
                  </div>
                </div>
                {navUrl && (
                  <a
                    href={navUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:opacity-95"
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    <span>Start Navigation (Google Maps)</span>
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* 4-Column Metric Row */}
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-xl bg-white/95 p-2.5 text-center ring-1 ring-slate-200/80">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              YOUR TOKEN
            </p>
            <p className="mt-0.5 text-base font-extrabold text-[#0d9488]">
              {activeTracker.yourToken}
            </p>
          </div>
          <div className="rounded-xl bg-white/95 p-2.5 text-center ring-1 ring-slate-200/80">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              NOW SERVING
            </p>
            <p className="mt-0.5 text-base font-extrabold text-slate-800">
              {activeTracker.nowServingToken || '—'}
            </p>
          </div>
          <div className="rounded-xl bg-white/95 p-2.5 text-center ring-1 ring-slate-200/80">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              AHEAD OF YOU
            </p>
            <p className="mt-0.5 text-base font-extrabold text-slate-800">
              {activeTracker.isTurn
                ? 'Your Turn'
                : `${activeTracker.patientsAheadCount} ${
                    activeTracker.patientsAheadCount === 1 ? 'patient' : 'patients'
                  }`}
            </p>
          </div>
          <div className="rounded-xl bg-white/95 p-2.5 text-center ring-1 ring-slate-200/80">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              EST. WAIT
            </p>
            <p className="mt-0.5 text-base font-extrabold text-[#0284c7]">
              {activeTracker.isTurn ? '0 min' : `~${activeTracker.estimatedWaitMinutes} min`}
            </p>
          </div>
        </div>

        {/* Collapsible Live Waiting List Panel */}
        <div className="mt-3.5 rounded-2xl border border-slate-200/90 bg-white/95 overflow-hidden">
          <button
            type="button"
            onClick={() => setIsWaitingListOpen((prev) => !prev)}
            className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-bold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Users className="h-3.5 w-3.5 text-[#0d9488]" />
              <span>Live Waiting List ({waitingEntries.length} in queue)</span>
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500">
              <span>{isWaitingListOpen ? 'Hide' : 'Show'}</span>
              {isWaitingListOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          {isWaitingListOpen && (
            <div className="max-h-56 divide-y divide-slate-100 overflow-y-auto border-t border-slate-100 px-2.5 py-1.5">
              {waitingEntries.map((entry) => {
                const statusMeta =
                  ROW_STATUS_STYLES[entry.liveStatus] || ROW_STATUS_STYLES.waiting;

                return (
                  <div
                    key={entry.id}
                    ref={entry.isCurrentUser ? myRowRef : null}
                    className={`my-1 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition ${
                      entry.isCurrentUser
                        ? 'border border-teal-400 bg-teal-50/80 ring-1 ring-teal-200/80'
                        : 'bg-white'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`inline-flex w-12 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-[11px] font-extrabold ${
                          entry.isCurrentUser
                            ? 'bg-[#0d9488] text-white'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {entry.tokenNumber}
                      </span>

                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`truncate font-bold ${
                              entry.isCurrentUser ? 'text-teal-900' : 'text-slate-700'
                            }`}
                          >
                            {entry.patientLabel}
                          </span>
                          {entry.isCurrentUser && (
                            <span className="rounded-full bg-[#0d9488] px-2 py-0.5 text-[10px] font-bold text-white">
                              Your Spot
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <span className="hidden items-center gap-1 text-[11px] font-medium text-slate-500 sm:inline-flex">
                        <Clock className="h-3 w-3 text-slate-400" />
                        {entry.duration} min
                      </span>

                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${statusMeta.className}`}
                      >
                        <span className={`h-1.5 w-1.5 rounded-full ${statusMeta.dotClass}`} />
                        {statusMeta.label}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
