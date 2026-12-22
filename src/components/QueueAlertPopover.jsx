import React, { useState, useEffect, useRef } from 'react';
import {
  Bell,
  BellRing,
  X,
  CalendarCheck2,
  Navigation,
  Clock,
  Volume2,
  VolumeX,
  LocateFixed,
  Loader2,
  Play,
} from 'lucide-react';
import LiveClinicQueueTracker from './LiveClinicQueueTracker';
import {
  announcePatientQueueAlert,
  announceTimeToLeaveAlert,
  stopAllVoiceAlerts,
} from '../utils/voiceAlert';
import { formatDistanceKm } from '../utils/distance';

const PATIENT_VOICE_ALERTS_KEY = 'medifind_patient_voice_alerts';
const PATIENT_VOICE_LANG_KEY = 'medifind_patient_voice_lang';
const LEAVE_ALERT_STORAGE_PREFIX = 'medifind_leave_alert_';

function hasLeaveAlertSent(apptId) {
  try {
    return sessionStorage.getItem(`${LEAVE_ALERT_STORAGE_PREFIX}${apptId}`) === '1';
  } catch {
    return false;
  }
}

function markLeaveAlertSent(apptId) {
  try {
    sessionStorage.setItem(`${LEAVE_ALERT_STORAGE_PREFIX}${apptId}`, '1');
  } catch {
    // Ignore storage errors
  }
}

function fireWebNotification(title, body) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  try {
    if (Notification.permission === 'granted') {
      new Notification(title, { body });
    }
  } catch {
    // Ignore notification errors on unsupported mobile browsers
  }
}

export default function QueueAlertPopover({
  trackers,
  userLocation = null,
  isLocating = false,
  locationError = '',
  onRequestLocation,
  onOpenAppointments,
  onGetDirections,
  onNotify,
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [voiceAlertsEnabled, setVoiceAlertsEnabled] = useState(() => {
    try {
      const saved = localStorage.getItem(PATIENT_VOICE_ALERTS_KEY);
      return saved === null ? true : saved === 'true';
    } catch {
      return true;
    }
  });
  const [voiceLanguage, setVoiceLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem(PATIENT_VOICE_LANG_KEY);
      return saved === 'en' || saved === 'bilingual' || saved === 'hi' ? saved : 'hi';
    } catch {
      return 'hi';
    }
  });
  const [triggeredLeaveIds, setTriggeredLeaveIds] = useState(() => new Set());

  const containerRef = useRef(null);
  const prevCriticalStatesRef = useRef(new Map());
  const prevPausedStatesRef = useRef(new Map());
  const isInitialMountRef = useRef(true);
  const voiceEnabledRef = useRef(voiceAlertsEnabled);
  const voiceLanguageRef = useRef(voiceLanguage);

  useEffect(() => {
    voiceEnabledRef.current = voiceAlertsEnabled;
    try {
      localStorage.setItem(PATIENT_VOICE_ALERTS_KEY, String(voiceAlertsEnabled));
    } catch {
      // Ignore storage errors
    }
    if (!voiceAlertsEnabled) {
      stopAllVoiceAlerts();
    }
  }, [voiceAlertsEnabled]);

  useEffect(() => {
    voiceLanguageRef.current = voiceLanguage;
    try {
      localStorage.setItem(PATIENT_VOICE_LANG_KEY, voiceLanguage);
    } catch {
      // Ignore storage errors
    }
  }, [voiceLanguage]);

  const hasActiveQueues = trackers.length > 0;
  const hasCriticalTurn = trackers.some(
    (t) => t.isTurn || t.isNext || t.isTimeToLeave
  );

  // Auto-open popup & fire voice/web-notification alerts on queue transitions and Time-to-Leave
  useEffect(() => {
    const nextStates = new Map();
    const nextPaused = new Map();
    let autoOpenIdx = -1;
    let voiceAlertPayload = null;
    let leaveAlertPayload = null;
    const newlyTriggeredLeaveIds = [];

    trackers.forEach((tracker, idx) => {
      const apptId = tracker.appointment.id;
      const state = tracker.isTurn ? 'turn' : tracker.isNext ? 'next' : 'none';
      const isPaused = Boolean(tracker.isQueuePaused);
      nextStates.set(apptId, state);
      nextPaused.set(apptId, isPaused);

      const prevState = prevCriticalStatesRef.current.get(apptId);
      const prevPaused = prevPausedStatesRef.current.get(apptId);

      const transitionedIntoCritical =
        (state === 'turn' || state === 'next') &&
        (isInitialMountRef.current ? true : prevState !== state);

      if (transitionedIntoCritical && autoOpenIdx === -1) {
        autoOpenIdx = idx;
      }

      const docName = tracker.doctor?.name || tracker.appointment.doctorName;

      // One-time Time-to-Leave check per appointment
      if (tracker.isTimeToLeave && !hasLeaveAlertSent(apptId)) {
        markLeaveAlertSent(apptId);
        newlyTriggeredLeaveIds.push(apptId);
        if (autoOpenIdx === -1) {
          autoOpenIdx = idx;
        }
        if (!leaveAlertPayload) {
          leaveAlertPayload = {
            tokenNumber: tracker.yourToken,
            doctorName: docName,
            travelMinutes: tracker.travelEstimate?.travelMinutes || 10,
            distanceKm: tracker.travelEstimate?.distanceKm ?? null,
          };
        }
      }

      if (!isInitialMountRef.current) {
        if (state === 'turn' && prevState !== 'turn') {
          voiceAlertPayload = {
            type: 'turn',
            tokenNumber: tracker.yourToken,
            doctorName: docName,
          };
        } else if (state === 'next' && prevState !== 'next' && !voiceAlertPayload) {
          voiceAlertPayload = {
            type: 'next',
            tokenNumber: tracker.yourToken,
            doctorName: docName,
          };
        } else if (isPaused && prevPaused === false && !voiceAlertPayload) {
          voiceAlertPayload = {
            type: 'paused',
            tokenNumber: tracker.yourToken,
            doctorName: docName,
          };
        }
      }
    });

    prevCriticalStatesRef.current = nextStates;
    prevPausedStatesRef.current = nextPaused;
    isInitialMountRef.current = false;

    if (newlyTriggeredLeaveIds.length > 0) {
      setTriggeredLeaveIds((prev) => {
        const next = new Set(prev);
        newlyTriggeredLeaveIds.forEach((id) => next.add(id));
        return next;
      });
    }

    if (autoOpenIdx !== -1) {
      setSelectedIndex(autoOpenIdx);
      setIsOpen(true);
    }

    if (leaveAlertPayload) {
      if (voiceEnabledRef.current) {
        announceTimeToLeaveAlert({
          ...leaveAlertPayload,
          language: voiceLanguageRef.current,
        });
      }
      const distText =
        leaveAlertPayload.distanceKm != null
          ? `${formatDistanceKm(leaveAlertPayload.distanceKm)} • `
          : '';
      fireWebNotification(
        'MediFind: Time to Leave Now!',
        `${distText}~${leaveAlertPayload.travelMinutes} min travel to ${leaveAlertPayload.doctorName}. Token ${leaveAlertPayload.tokenNumber} is coming up soon.`
      );
    } else if (voiceAlertPayload && voiceEnabledRef.current) {
      announcePatientQueueAlert({
        ...voiceAlertPayload,
        language: voiceLanguageRef.current,
      });
    }
  }, [trackers]);

  // Close on click-outside or Escape key
  useEffect(() => {
    if (!isOpen) return;

    function handleMouseDown(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    }

    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }

    document.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const activeTracker = trackers[selectedIndex] || trackers[0] || null;
  const BellIcon = hasCriticalTurn ? BellRing : Bell;

  const handleTestLeaveAlert = () => {
    if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
    if (!userLocation) {
      onRequestLocation?.();
    }

    if (!voiceAlertsEnabled) {
      setVoiceAlertsEnabled(true);
    }

    const targetTracker = activeTracker;
    const doctorName =
      targetTracker?.doctor?.name ||
      targetTracker?.appointment?.doctorName ||
      'Dr. Elena Rostova';
    const tokenNumber = targetTracker?.yourToken || 'T-02';
    const travelMinutes = targetTracker?.travelEstimate?.travelMinutes || 12;

    if (targetTracker?.appointment?.id) {
      setTriggeredLeaveIds((prev) => {
        const next = new Set(prev);
        next.add(targetTracker.appointment.id);
        return next;
      });
    }

    announceTimeToLeaveAlert({
      tokenNumber,
      doctorName,
      travelMinutes,
      language: voiceLanguage,
    });

    fireWebNotification(
      'MediFind: Time to Leave Now! (Test)',
      `~${travelMinutes} min travel to ${doctorName}. Token ${tokenNumber} is coming up soon.`
    );

    onNotify?.(`Playing Time-to-Leave alert (~${travelMinutes} min travel).`);
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Navbar Queue Alert Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Live Queue Alerts"
        aria-expanded={isOpen}
        className={`relative inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold shadow-xs transition sm:text-sm cursor-pointer ${
          isOpen
            ? 'border-[#0d9488] bg-teal-50 text-[#0d9488]'
            : hasCriticalTurn
              ? 'border-rose-200 bg-rose-50/70 text-rose-700 hover:bg-rose-100/70'
              : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/60 hover:text-[#0d9488]'
        }`}
      >
        <span className="relative inline-flex">
          <BellIcon
            className={`h-4 w-4 ${
              hasCriticalTurn
                ? 'text-rose-600'
                : hasActiveQueues
                  ? 'text-[#0d9488]'
                  : 'text-slate-500'
            }`}
          />

          {/* Red Alert Dot */}
          {hasActiveQueues && (
            <span className="absolute -top-1 -right-1 flex h-2.5 w-2.5">
              <span
                className={`absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75 ${
                  hasCriticalTurn ? 'animate-ping' : 'animate-pulse'
                }`}
              />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-rose-600 ring-1 ring-white" />
            </span>
          )}
        </span>

        <span className="hidden md:inline">Queue</span>

        {hasActiveQueues && (
          <span
            className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-extrabold ${
              hasCriticalTurn
                ? 'bg-rose-600 text-white'
                : 'bg-[#0d9488] text-white'
            }`}
          >
            {trackers.length}
          </span>
        )}
      </button>

      {/* Top-Right Floating Popup Card */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Live Queue Alerts"
          className="fixed inset-x-3 top-16 z-50 flex max-h-[82vh] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-[460px] sm:max-w-[calc(100vw-2rem)]"
        >
          {/* Popup Header */}
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-[#0d9488]">
                <BellRing className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-slate-900">Live Queue Alerts</h2>
                <p className="text-[11px] text-slate-500">
                  {hasActiveQueues
                    ? `${trackers.length} active ${
                        trackers.length === 1 ? 'queue' : 'queues'
                      } today`
                    : 'No active queues right now'}
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <select
                aria-label="Patient voice alert language"
                value={voiceLanguage}
                onChange={(e) => setVoiceLanguage(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-bold text-slate-700 outline-none cursor-pointer"
              >
                <option value="hi">हिन्दी</option>
                <option value="en">English</option>
                <option value="bilingual">Both</option>
              </select>

              <button
                type="button"
                onClick={() => {
                  const next = !voiceAlertsEnabled;
                  setVoiceAlertsEnabled(next);
                  onNotify?.(
                    next
                      ? 'Voice alerts enabled.'
                      : 'Voice alerts muted.'
                  );
                }}
                title={
                  voiceAlertsEnabled
                    ? 'Voice Alerts ON (Click to mute)'
                    : 'Voice Alerts OFF (Click to enable)'
                }
                aria-label="Toggle voice alerts"
                aria-pressed={voiceAlertsEnabled}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition cursor-pointer ${
                  voiceAlertsEnabled
                    ? 'border-teal-200 bg-teal-50 text-[#0d9488] hover:bg-teal-100'
                    : 'border-slate-200 bg-white text-slate-400 hover:bg-slate-100 hover:text-slate-600'
                }`}
              >
                {voiceAlertsEnabled ? (
                  <Volume2 className="h-3.5 w-3.5" />
                ) : (
                  <VolumeX className="h-3.5 w-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close queue popup"
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* GPS Travel-Time Status & Test Leave Alert Strip */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 bg-slate-50 px-4 py-2 text-[11px]">
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'default') {
                  Notification.requestPermission().catch(() => {});
                }
                onRequestLocation?.();
              }}
              disabled={isLocating}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold transition cursor-pointer ${
                userLocation
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                  : 'border-sky-200 bg-sky-50 text-[#0284c7] hover:bg-sky-100'
              }`}
            >
              {isLocating ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <LocateFixed className="h-3 w-3" />
              )}
              <span>
                {isLocating
                  ? 'Updating GPS...'
                  : userLocation
                    ? 'Refresh Location'
                    : 'Enable GPS Travel Alerts'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleTestLeaveAlert}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-bold text-amber-900 transition hover:bg-amber-100 cursor-pointer"
            >
              <Play className="h-3 w-3 fill-current" />
              <span>Test Leave Alert</span>
            </button>

            {locationError && (
              <p className="w-full text-[11px] font-medium text-rose-600">
                {locationError}
              </p>
            )}
          </div>

          {/* Popup Body */}
          <div className="flex-1 overflow-y-auto bg-slate-50/60 p-3.5">
            {hasActiveQueues ? (
              <LiveClinicQueueTracker
                trackers={trackers}
                selectedIndex={selectedIndex}
                onSelectIndex={setSelectedIndex}
                onNotify={onNotify}
                userLocation={userLocation}
                triggeredLeaveAlertIds={triggeredLeaveIds}
                compact
              />
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-white px-4 py-8 text-center">
                <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <Clock className="h-5 w-5" />
                </div>
                <p className="text-sm font-bold text-slate-800">No active clinic queue today</p>
                <p className="mt-1 text-xs text-slate-500">
                  Book a same-day appointment or join a doctor&apos;s Live Walk-In Queue to track
                  your token, travel time, and leave alerts here.
                </p>
              </div>
            )}
          </div>

          {/* Quick Navigation Footer */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenAppointments?.();
              }}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-[#0d9488] cursor-pointer"
            >
              <CalendarCheck2 className="h-3.5 w-3.5" />
              <span>Go to My Appointments</span>
            </button>

            {activeTracker?.doctor && (
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onGetDirections?.(activeTracker.doctor);
                }}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0284c7] px-3 py-2 text-xs font-bold text-white shadow-2xs transition hover:bg-sky-700 cursor-pointer"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>Get Clinic Directions</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
