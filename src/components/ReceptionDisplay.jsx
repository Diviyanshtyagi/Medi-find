import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  HeartPulse,
  Maximize2,
  Minimize2,
  LogOut,
  Volume2,
  VolumeX,
  Building2,
  Clock,
  Users,
  PauseCircle,
  BellRing,
  Sparkles,
  Info,
  Stethoscope,
  Languages,
  Play,
  ShieldCheck,
  MapPin,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import LocationPickerModal from './LocationPickerModal';
import { useAuth } from '../context/AuthContext';
import { receptionApi, isServerlessMode } from '../services/api';
import { getSocket } from '../services/socket';
import {
  VOICE_LANGUAGES,
  subscribeToVoices,
  hasHindiVoiceInstalled,
  announceReceptionTokenCall,
  testReceptionVoice,
  stopAllVoiceAlerts,
} from '../utils/voiceAlert';

const ALERT_DURATION_MS = 5000;
const RECEPTION_VOICE_LANG_KEY = 'medifind_reception_voice_lang';

function formatEstimateLabel(waitingCount, estimatedWaitMinutes, hasNowServing) {
  if (waitingCount === 0 && !hasNowServing) return 'No wait';
  if (estimatedWaitMinutes <= 0) return 'Short wait';
  if (estimatedWaitMinutes < 60) return `~${estimatedWaitMinutes} min est. wait`;
  const hrs = Math.floor(estimatedWaitMinutes / 60);
  const mins = estimatedWaitMinutes % 60;
  return mins > 0 ? `~${hrs}h ${mins}m est. wait` : `~${hrs}h est. wait`;
}

function DoctorQueueCard({ item, isRecentlyCalled }) {
  const {
    doctorName,
    specialty,
    avatar,
    avatarBg,
    initials,
    boardStatus,
    nowServing,
    upNext = [],
    waitingCount,
    estimatedWaitMinutes,
  } = item;

  const isPaused = boardStatus === 'paused';
  const isServing = Boolean(nowServing);
  const servingInitials = nowServing?.maskedInitials || '';

  const statusBadge = isPaused
    ? {
        label: 'On Break / Paused',
        className: 'bg-amber-100 text-amber-900 ring-1 ring-amber-300',
        dotClass: 'bg-amber-500',
      }
    : isServing
      ? {
          label: 'Serving',
          className: 'bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300',
          dotClass: 'bg-emerald-500 animate-pulse',
        }
      : {
          label: 'Available',
          className: 'bg-sky-100 text-[#0284c7] ring-1 ring-sky-200',
          dotClass: 'bg-[#0284c7]',
        };

  return (
    <article
      className={`relative flex flex-col justify-between overflow-hidden rounded-3xl border bg-white p-5 transition-all duration-300 ${
        isRecentlyCalled
          ? 'border-emerald-500 ring-4 ring-emerald-400/70 shadow-2xl shadow-emerald-500/20'
          : isPaused
            ? 'border-amber-300 bg-amber-50/20 shadow-md'
            : 'border-slate-200 shadow-sm'
      }`}
    >
      {/* Top 5-second live call pulse bar */}
      {isRecentlyCalled && (
        <div className="mb-3 flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-emerald-600 px-3 py-1.5 text-xs font-extrabold uppercase tracking-widest text-white animate-pulse">
          <BellRing className="h-4 w-4" />
          <span>Now Calling Token {nowServing?.tokenNumber}</span>
        </div>
      )}

      {/* Doctor Header */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <DoctorAvatar
            doctor={{ name: doctorName, photo: avatar, avatarBg, initials }}
            size="sm"
          />
          <div className="min-w-0">
            <h2 className="truncate text-lg font-extrabold tracking-tight text-slate-900 sm:text-xl">
              {doctorName}
            </h2>
            <p className="truncate text-xs font-bold uppercase tracking-wide text-[#0d9488] sm:text-sm">
              {specialty}
            </p>
          </div>
        </div>

        <span
          className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${statusBadge.className}`}
        >
          <span className={`h-2 w-2 rounded-full ${statusBadge.dotClass}`} />
          <span>{statusBadge.label}</span>
        </span>
      </div>

      {/* Paused Queue Banner */}
      {isPaused && (
        <div className="mt-3.5 flex items-center gap-2.5 rounded-2xl border border-amber-300 bg-amber-100/90 px-3.5 py-2.5 text-amber-950 shadow-2xs">
          <PauseCircle className="h-5 w-5 shrink-0 text-amber-700" />
          <p className="text-xs font-extrabold tracking-tight sm:text-sm">
            Doctor on Short Break — Queue Paused
          </p>
        </div>
      )}

      {/* NOW SERVING Spotlight */}
      <div
        className={`mt-4 rounded-2xl p-4 text-center transition-colors ${
          isServing
            ? 'bg-gradient-to-br from-[#0d9488] to-emerald-600 text-white shadow-md'
            : 'border border-teal-200 bg-teal-50/70 text-slate-700'
        }`}
      >
        <div className="flex items-center justify-between text-[11px] font-extrabold uppercase tracking-[0.16em]">
          <span className={isServing ? 'text-teal-100' : 'text-teal-700'}>
            Now Serving
          </span>
          {isServing && servingInitials && (
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold tracking-normal text-white">
              Patient: {servingInitials}
            </span>
          )}
        </div>

        <div className="mt-1.5 flex items-center justify-center">
          <span
            className={`font-black tracking-tight tabular-nums ${
              isServing
                ? 'text-5xl text-white sm:text-6xl'
                : 'text-4xl text-teal-800/45 sm:text-5xl'
            }`}
          >
            {nowServing?.tokenNumber || '—'}
          </span>
        </div>

        <p
          className={`mt-1 text-xs font-semibold ${
            isServing ? 'text-teal-50' : 'text-slate-500'
          }`}
        >
          {isServing
            ? nowServing.isWalkIn
              ? 'Walk-In Consultation in Progress'
              : 'Consultation in Progress'
            : 'Ready for next patient'}
        </p>
      </div>

      {/* UP NEXT Strip */}
      <div className="mt-3.5 rounded-2xl border border-amber-200 bg-amber-50/90 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-amber-900">
            Up Next
          </span>
          <span className="text-[11px] font-bold text-amber-700">
            {upNext.length > 0 ? `Next ${upNext.length}` : 'Queue Clear'}
          </span>
        </div>

        {upNext.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {upNext.map((entry, idx) => (
              <div
                key={entry.id}
                className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center ${
                  idx === 0
                    ? 'border-amber-400 bg-white shadow-2xs ring-1 ring-amber-300/70'
                    : 'border-amber-200/80 bg-white/80'
                }`}
              >
                <span className="text-lg font-black tracking-tight text-amber-950 tabular-nums sm:text-xl">
                  {entry.tokenNumber || 'T-01'}
                </span>
                {entry.maskedInitials && (
                  <span className="text-[11px] font-bold text-amber-800/80">
                    {entry.maskedInitials}
                  </span>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="py-1.5 text-center text-xs font-semibold text-amber-800/75">
            No patients currently waiting
          </p>
        )}
      </div>

      {/* Queue Stats Footer */}
      <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-3 text-xs font-bold text-slate-700 sm:text-sm">
        <span className="inline-flex items-center gap-1.5 text-slate-800">
          <Users className="h-4 w-4 text-[#0284c7]" />
          <span>{waitingCount} Waiting</span>
        </span>
        <span className="inline-flex items-center gap-1.5 text-slate-600">
          <Clock className="h-4 w-4 text-[#0d9488]" />
          <span>
            {formatEstimateLabel(waitingCount, estimatedWaitMinutes, isServing)}
          </span>
        </span>
      </div>
    </article>
  );
}

export default function ReceptionDisplay({ hospitalUser, onSignOut }) {
  const { updateUserLocation } = useAuth();
  const lockedClinicName = hospitalUser?.clinicName || 'Hospital Reception';
  const normalizedLockedClinic = lockedClinicName.trim().toLowerCase();
  const hospitalAddress =
    hospitalUser?.location?.address || hospitalUser?.hospitalAddress || '';

  const [boardDoctors, setBoardDoctors] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLocationModalOpen, setIsLocationModalOpen] = useState(false);

  const [voiceAlertsEnabled, setVoiceAlertsEnabled] = useState(true);
  const [voiceLanguage, setVoiceLanguage] = useState(() => {
    try {
      const saved = localStorage.getItem(RECEPTION_VOICE_LANG_KEY);
      return saved === 'en' || saved === 'bilingual' || saved === 'hi' ? saved : 'hi';
    } catch {
      return 'hi';
    }
  });
  const [voicesLoaded, setVoicesLoaded] = useState(false);
  const [hasHindiVoice, setHasHindiVoice] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(() =>
    Boolean(typeof document !== 'undefined' && document.fullscreenElement)
  );
  const [liveTime, setLiveTime] = useState(() => new Date());

  // Announcement & 5-second card highlight state
  const [highlightedDoctorIds, setHighlightedDoctorIds] = useState(() => new Set());
  const [announcementBanner, setAnnouncementBanner] = useState(null);

  const prevNowServingRef = useRef(null);
  const lastAnnouncedKeyRef = useRef('');
  const highlightTimersRef = useRef(new Map());
  const bannerTimerRef = useRef(null);
  const voiceEnabledRef = useRef(voiceAlertsEnabled);
  const voiceLanguageRef = useRef(voiceLanguage);

  useEffect(() => {
    voiceEnabledRef.current = voiceAlertsEnabled;
    if (!voiceAlertsEnabled) {
      stopAllVoiceAlerts();
    }
  }, [voiceAlertsEnabled]);

  useEffect(() => {
    voiceLanguageRef.current = voiceLanguage;
    try {
      localStorage.setItem(RECEPTION_VOICE_LANG_KEY, voiceLanguage);
    } catch {
      // Ignore storage errors
    }
  }, [voiceLanguage]);

  // Subscribe to async speechSynthesis voices to detect Hindi voice pack availability
  useEffect(() => {
    return subscribeToVoices((voices) => {
      if (voices && voices.length > 0) {
        setVoicesLoaded(true);
        setHasHindiVoice(hasHindiVoiceInstalled(voices));
      }
    });
  }, []);

  // Live 1-second digital clock for waiting room display
  useEffect(() => {
    const timer = setInterval(() => setLiveTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const triggerCallAlert = useCallback(
    (doctorId, doctorName, clinicName, tokenNumber, appointmentId) => {
      const dedupeKey = `${doctorId}:${appointmentId || tokenNumber}`;
      if (lastAnnouncedKeyRef.current === dedupeKey) return;
      lastAnnouncedKeyRef.current = dedupeKey;

      setHighlightedDoctorIds((prev) => {
        const next = new Set(prev);
        next.add(doctorId);
        return next;
      });

      if (highlightTimersRef.current.has(doctorId)) {
        clearTimeout(highlightTimersRef.current.get(doctorId));
      }
      const cardTimer = setTimeout(() => {
        setHighlightedDoctorIds((prev) => {
          const next = new Set(prev);
          next.delete(doctorId);
          return next;
        });
        highlightTimersRef.current.delete(doctorId);
      }, ALERT_DURATION_MS);
      highlightTimersRef.current.set(doctorId, cardTimer);

      setAnnouncementBanner({
        tokenNumber: tokenNumber || 'T-01',
        doctorName,
        clinic: clinicName,
      });
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      bannerTimerRef.current = setTimeout(() => {
        setAnnouncementBanner(null);
      }, ALERT_DURATION_MS);

      if (voiceEnabledRef.current) {
        announceReceptionTokenCall({
          tokenNumber: tokenNumber || 'T-01',
          doctorName,
          language: voiceLanguageRef.current,
        });
      }
    },
    []
  );

  const fetchReceptionQueue = useCallback(async () => {
    try {
      const data = await receptionApi.getQueue();
      setBoardDoctors(data.doctors || []);
    } catch (err) {
      console.error('Failed to load hospital reception queue:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    prevNowServingRef.current = null;
    setIsLoading(true);
    fetchReceptionQueue();
  }, [fetchReceptionQueue]);

  // Real-time Socket.io sync strictly scoped to this hospital's clinicName
  useEffect(() => {
    const socket = getSocket();

    function matchesThisHospital(payload) {
      if (!payload?.clinicName) return true;
      return payload.clinicName.trim().toLowerCase() === normalizedLockedClinic;
    }

    function handleQueueRefresh(payload) {
      if (!matchesThisHospital(payload)) return;
      fetchReceptionQueue();
    }

    function handleDoctorUpdated(payload) {
      if (payload?.doctor?.clinicName && !matchesThisHospital(payload.doctor)) return;
      fetchReceptionQueue();
    }

    function handleAppointmentUpdated(payload) {
      if (payload?.appointment?.clinicName && !matchesThisHospital(payload.appointment)) return;
      fetchReceptionQueue();
    }

    function handleTokenCalled(payload) {
      if (!matchesThisHospital(payload)) return;
      if (payload) {
        triggerCallAlert(
          payload.doctorId,
          payload.doctorName,
          payload.clinicName,
          payload.tokenNumber,
          payload.appointmentId
        );
      }
      fetchReceptionQueue();
    }

    socket.on('queue:updated', handleQueueRefresh);
    socket.on('doctor:updated', handleDoctorUpdated);
    socket.on('appointment:updated', handleAppointmentUpdated);
    socket.on('token:called', handleTokenCalled);

    const pollId = isServerlessMode()
      ? setInterval(() => {
          fetchReceptionQueue();
        }, 10000)
      : null;

    return () => {
      if (pollId) clearInterval(pollId);
      socket.off('queue:updated', handleQueueRefresh);
      socket.off('doctor:updated', handleDoctorUpdated);
      socket.off('appointment:updated', handleAppointmentUpdated);
      socket.off('token:called', handleTokenCalled);
    };
  }, [normalizedLockedClinic, fetchReceptionQueue, triggerCallAlert]);

  // Fallback transition detector if nowServing updates via poll/refresh
  useEffect(() => {
    const nextMap = new Map();
    for (const item of boardDoctors) {
      nextMap.set(item.doctorId, item.nowServing?.id || null);
    }

    if (prevNowServingRef.current === null) {
      prevNowServingRef.current = nextMap;
      return;
    }

    const prevMap = prevNowServingRef.current;
    for (const item of boardDoctors) {
      const prevId = prevMap.get(item.doctorId) || null;
      if (item.nowServing && item.nowServing.id !== prevId) {
        triggerCallAlert(
          item.doctorId,
          item.doctorName,
          item.clinicName,
          item.nowServing.tokenNumber,
          item.nowServing.id
        );
      }
    }

    prevNowServingRef.current = nextMap;
  }, [boardDoctors, triggerCallAlert]);

  // Sync fullscreen state with browser fullscreenchange event (e.g. Esc key)
  useEffect(() => {
    function handleFullscreenChange() {
      setIsFullscreen(Boolean(document.fullscreenElement));
    }
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () =>
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  // Cleanup active timers and speech on unmount
  useEffect(() => {
    const timers = highlightTimersRef.current;
    return () => {
      timers.forEach((t) => clearTimeout(t));
      timers.clear();
      if (bannerTimerRef.current) {
        clearTimeout(bannerTimerRef.current);
      }
      stopAllVoiceAlerts();
    };
  }, []);

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in restricted iframes/browsers
    }
  };

  const handleSignOutClick = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore exit errors
    }
    stopAllVoiceAlerts();
    onSignOut?.();
  };

  const formattedClock = liveTime.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const formattedDate = liveTime.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });

  const totalWaitingPatients = useMemo(
    () => boardDoctors.reduce((sum, item) => sum + item.waitingCount, 0),
    [boardDoctors]
  );

  const totalServingCount = useMemo(
    () => boardDoctors.filter((item) => Boolean(item.nowServing)).length,
    [boardDoctors]
  );

  return (
    <div className="flex min-h-screen flex-col bg-slate-100 text-slate-900">
      {/* TV-Optimized High-Visibility Header (Locked to Logged-In Hospital) */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur-md">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
          {/* Left: Locked Hospital Name + MediFind Branding */}
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-md">
              <HeartPulse className="h-6 w-6" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <span className="text-xl font-black tracking-tight text-slate-900 sm:text-2xl">
                  Medi<span className="text-[#0d9488]">Find</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-3 py-0.5 text-xs font-extrabold uppercase tracking-wider text-[#0d9488] ring-1 ring-teal-200">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Hospital Reception Display
                </span>
              </div>
              <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-sm font-bold text-slate-800 sm:text-base">
                <Building2 className="h-4 w-4 text-[#0284c7]" />
                <span>{lockedClinicName}</span>
                <button
                  type="button"
                  onClick={() => setIsLocationModalOpen(true)}
                  className="ml-1 inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-semibold text-slate-600 transition hover:border-teal-300 hover:bg-teal-50 hover:text-[#0d9488] cursor-pointer"
                >
                  <MapPin className="h-3 w-3 text-[#0d9488]" />
                  <span className="max-w-[220px] truncate">
                    {hospitalAddress || 'Set Hospital Location'}
                  </span>
                </button>
              </p>
            </div>
          </div>

          {/* Center/Right: Voice Controls, Full Screen, Sign Out & Live Clock */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Voice / Chime Alerts Toggle */}
            <button
              type="button"
              onClick={() => setVoiceAlertsEnabled((prev) => !prev)}
              aria-pressed={voiceAlertsEnabled}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
                voiceAlertsEnabled
                  ? 'border-teal-300 bg-teal-50 text-[#0d9488] hover:bg-teal-100/70'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {voiceAlertsEnabled ? (
                <Volume2 className="h-4 w-4" />
              ) : (
                <VolumeX className="h-4 w-4" />
              )}
              <span>Voice Alerts: {voiceAlertsEnabled ? 'ON' : 'OFF'}</span>
            </button>

            {/* Voice Language Selector */}
            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
              <Languages className="h-4 w-4 shrink-0 text-[#0284c7]" />
              <select
                aria-label="Voice Alert Language"
                value={voiceLanguage}
                onChange={(e) => setVoiceLanguage(e.target.value)}
                className="bg-transparent text-xs font-bold text-slate-800 outline-none sm:text-sm cursor-pointer"
              >
                {VOICE_LANGUAGES.map((langOpt) => (
                  <option key={langOpt.id} value={langOpt.id}>
                    {langOpt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Test Voice + Graceful Fallback Tip */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!voiceAlertsEnabled) {
                    setVoiceAlertsEnabled(true);
                  }
                  testReceptionVoice(voiceLanguage);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-bold text-[#0284c7] transition hover:bg-sky-100 sm:text-sm cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>Test Voice (आवाज़ जांचें)</span>
              </button>
              {voicesLoaded && !hasHindiVoice && voiceLanguage !== 'en' && (
                <span className="inline-block rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-800">
                  Tip: Use Chrome or Edge for the clearest Hindi voice
                </span>
              )}
            </div>

            {/* Full Screen Toggle */}
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 transition hover:border-sky-300 hover:bg-sky-50 hover:text-[#0284c7] sm:text-sm cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
              <span>{isFullscreen ? 'Exit Full Screen' : 'Full Screen'}</span>
            </button>

            {/* Sign Out */}
            <button
              type="button"
              onClick={handleSignOutClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 sm:text-sm cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>

            {/* Large Digital Clock & Today's Date */}
            <div className="ml-1 flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-2 text-white shadow-sm">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <div className="text-right leading-tight">
                <p className="text-lg font-black tracking-tight tabular-nums sm:text-2xl">
                  {formattedClock}
                </p>
                <p className="text-[11px] font-semibold text-slate-300">
                  {formattedDate}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Live Announcement Call Banner */}
        {announcementBanner && (
          <div className="border-t border-emerald-400/40 bg-gradient-to-r from-[#0d9488] via-emerald-600 to-[#0284c7] px-4 py-3 text-white shadow-md">
            <div className="mx-auto flex max-w-[1800px] items-center justify-center gap-3 text-center">
              <BellRing className="h-6 w-6 shrink-0 animate-bounce" />
              <p className="text-base font-black tracking-wide sm:text-xl">
                Now Calling Token {announcementBanner.tokenNumber} —{' '}
                {announcementBanner.doctorName}
              </p>
            </div>
          </div>
        )}
      </header>

      {/* Live Board Summary Strip */}
      <div className="border-b border-slate-200/80 bg-white/75 px-4 py-2.5 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600 sm:text-sm">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5 text-slate-800">
              <Stethoscope className="h-4 w-4 text-[#0d9488]" />
              <span>{boardDoctors.length} Active Doctors at {lockedClinicName}</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-emerald-700">
              <Sparkles className="h-4 w-4" />
              <span>{totalServingCount} In Consultation</span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-[#0284c7]">
              <Users className="h-4 w-4" />
              <span>{totalWaitingPatients} Patients Waiting</span>
            </span>
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Hospital-scoped real-time Socket.io sync active
          </span>
        </div>
      </div>

      {/* Main Multi-Doctor Live Queue Grid */}
      <main className="mx-auto w-full max-w-[1800px] flex-1 px-4 pt-6 pb-20 sm:px-6 lg:px-8">
        {isLoading ? (
          <div className="mx-auto my-12 max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
            <p className="text-sm font-bold text-slate-700">
              Loading {lockedClinicName} live queue...
            </p>
          </div>
        ) : boardDoctors.length > 0 ? (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {boardDoctors.map((item) => (
              <DoctorQueueCard
                key={item.doctorId}
                item={item}
                isRecentlyCalled={highlightedDoctorIds.has(item.doctorId)}
              />
            ))}
          </div>
        ) : (
          <div className="mx-auto my-12 max-w-lg rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-sm">
            <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Users className="h-7 w-7" />
            </div>
            <h2 className="text-xl font-extrabold text-slate-900">
              No active queues right now
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              There are currently no active doctors or queued patients for{' '}
              <span className="font-bold text-slate-800">{lockedClinicName}</span>.
            </p>
          </div>
        )}
      </main>

      {/* Fixed Bottom Waiting Room Information Bar */}
      <footer className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-slate-900 px-4 py-3 text-slate-100 shadow-lg sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1800px] flex-wrap items-center justify-center gap-x-4 gap-y-1 text-center text-xs font-semibold sm:text-sm">
          <span className="inline-flex items-center gap-1.5 text-teal-300">
            <Info className="h-4 w-4 shrink-0" />
            <span>Waiting Room Notice:</span>
          </span>
          <span>
            Please keep your token number ready • If your token is skipped, please
            check in at the reception desk • Please wait until your token is called
          </span>
        </div>
      </footer>

      <LocationPickerModal
        isOpen={isLocationModalOpen}
        title="Hospital Location Settings"
        subtitle={`Update the saved address & GPS pin for ${lockedClinicName}.`}
        currentAddress={hospitalAddress}
        currentCoordinates={hospitalUser?.location?.coordinates}
        onSaveLocation={(loc) => updateUserLocation(loc)}
        onClose={() => setIsLocationModalOpen(false)}
      />
    </div>
  );
}
