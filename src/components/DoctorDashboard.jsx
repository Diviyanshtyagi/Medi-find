import React, { useState, useMemo, useEffect } from 'react';
import {
  Activity,
  CalendarPlus,
  Clock,
  CheckCircle2,
  Trash2,
  Plus,
  Users,
  RotateCcw,
  Phone,
  FileText,
  Lock,
  X,
  UserCog,
  LayoutDashboard,
  Pill,
  ListOrdered,
  IndianRupee,
  CheckCircle,
  CreditCard,
  Receipt,
  Star,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import AppointmentFilterBar from './AppointmentFilterBar';
import DoctorProfileEditor from './DoctorProfileEditor';
import WritePrescriptionModal from './WritePrescriptionModal';
import LiveQueuePanel from './LiveQueuePanel';
import DoctorReceiptsPanel from './DoctorReceiptsPanel';
import DoctorReviewsPanel from './DoctorReviewsPanel';
import PaymentBadge from './PaymentBadge';
import { useDoctors } from '../context/DoctorsContext';
import { useAppointments } from '../context/AppointmentsContext';
import { filterAndSortAppointments } from '../utils/appointmentFilters';
import { getDoctorTodayQueue } from '../utils/queue';
import {
  toDateKey,
  addDays,
  formatDayLabel,
  formatTime12h,
  formatTimeRange12h,
  getDoctorSlotsForDate,
  getDoctorAvailabilitySummary,
  generateTimeRangeSlots,
} from '../utils/availability';

const PRESET_TIMES = ['09:00', '10:30', '12:00', '14:00', '15:30', '17:00', '18:30'];

const STATUS_OPTIONS = [
  {
    id: 'available_now',
    label: 'Available Now',
    desc: 'Green badge & pin',
    activeClass: 'border-emerald-500 bg-emerald-50 text-emerald-800 ring-2 ring-emerald-500/20',
    dotClass: 'bg-emerald-500 animate-pulse',
  },
  {
    id: 'next_available',
    label: 'Available Later',
    desc: 'Amber badge & pin',
    activeClass: 'border-amber-500 bg-amber-50 text-amber-800 ring-2 ring-amber-500/20',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'off_duty',
    label: 'Off Duty',
    desc: 'Gray badge & pin',
    activeClass: 'border-slate-500 bg-slate-100 text-slate-800 ring-2 ring-slate-400/30',
    dotClass: 'bg-slate-500',
  },
];

export default function DoctorDashboard({
  doctor,
  currentTime,
  onNotify,
}) {
  const {
    appointments: bookedAppointments,
    completeAppointment,
    cancelAppointment,
    savePrescription,
    markAppointmentAsPaid,
  } = useAppointments();
  const {
    setDoctorManualStatus,
    setDoctorDateSlots,
    getDoctorRawSlotsForDate,
  } = useDoctors();

  const todayKey = toDateKey(currentTime);
  const tomorrowKey = toDateKey(addDays(currentTime, 1));

  // Dashboard Section Tab
  const [dashboardTab, setDashboardTab] = useState('schedule'); // 'schedule' | 'profile'

  // Slot Management state
  const [selectedDate, setSelectedDate] = useState(todayKey);
  const [customTime, setCustomTime] = useState('09:30');
  const [rangeStart, setRangeStart] = useState('09:00');
  const [rangeEnd, setRangeEnd] = useState('13:00');
  const [rangeInterval, setRangeInterval] = useState(30);

  // Appointments filter & sort
  const [apptFilter, setApptFilter] = useState('all'); // 'all' | 'upcoming' | 'completed' | 'cancelled'
  const [apptSearchQuery, setApptSearchQuery] = useState('');
  const [apptDatePreset, setApptDatePreset] = useState('all');
  const [apptCustomDate, setApptCustomDate] = useState('');
  const [apptSortBy, setApptSortBy] = useState('date_asc');
  const [prescribingApptId, setPrescribingApptId] = useState(null);

  const liveSummary = useMemo(
    () => getDoctorAvailabilitySummary(doctor, bookedAppointments, '', currentTime),
    [doctor, bookedAppointments, currentTime]
  );

  const selectedDateSlots = useMemo(
    () => getDoctorSlotsForDate(doctor, selectedDate, bookedAppointments, currentTime),
    [doctor, selectedDate, bookedAppointments, currentTime]
  );

  const rawSlotsForDate = useMemo(
    () => getDoctorRawSlotsForDate(doctor, selectedDate),
    [doctor, selectedDate, getDoctorRawSlotsForDate]
  );

  const doctorAppointments = useMemo(() => {
    return bookedAppointments
      .filter((appt) => appt.doctorId === doctor.id)
      .map((appt) => ({ ...appt, status: appt.status || 'upcoming' }))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
  }, [bookedAppointments, doctor.id]);

  const filteredAppointments = useMemo(() => {
    return filterAndSortAppointments(
      doctorAppointments,
      {
        statusFilter: apptFilter,
        datePreset: apptDatePreset,
        customDate: apptCustomDate,
        searchQuery: apptSearchQuery,
        searchMode: 'patient',
        sortBy: apptSortBy,
      },
      currentTime
    );
  }, [
    doctorAppointments,
    apptFilter,
    apptDatePreset,
    apptCustomDate,
    apptSearchQuery,
    apptSortBy,
    currentTime,
  ]);

  const hasApptFilters =
    apptFilter !== 'all' ||
    apptDatePreset !== 'all' ||
    apptCustomDate !== '' ||
    apptSearchQuery.trim() !== '' ||
    apptSortBy !== 'date_asc';

  const handleResetApptFilters = () => {
    setApptFilter('all');
    setApptDatePreset('all');
    setApptCustomDate('');
    setApptSearchQuery('');
    setApptSortBy('date_asc');
  };

  const apptCounts = useMemo(() => {
    return {
      all: doctorAppointments.length,
      upcoming: doctorAppointments.filter((a) => a.status === 'upcoming').length,
      completed: doctorAppointments.filter((a) => a.status === 'completed').length,
      cancelled: doctorAppointments.filter((a) => a.status === 'cancelled').length,
    };
  }, [doctorAppointments]);

  const upcomingCount = apptCounts.upcoming;
  const openCountSelectedDate = selectedDateSlots.filter((s) => s.isAvailable).length;

  const paidReceiptsCount = useMemo(
    () =>
      doctorAppointments.filter((a) => a.payment?.status === 'paid').length,
    [doctorAppointments]
  );

  const earningsSummary = useMemo(() => {
    let todaysEarnings = 0;
    let totalOnlineCollected = 0;
    let pendingClinicAmount = 0;

    for (const appt of doctorAppointments) {
      const amount = Number(appt.payment?.amount ?? appt.fee ?? 0);
      const payStatus = appt.payment?.status || 'pending';
      const payMethod = appt.payment?.method || 'pay-at-clinic';

      if (payStatus === 'paid') {
        if (appt.date === todayKey) {
          todaysEarnings += amount;
        }
        if (payMethod === 'online') {
          totalOnlineCollected += amount;
        }
      } else if (payStatus === 'pending' && appt.status !== 'cancelled') {
        pendingClinicAmount += amount;
      }
    }

    return {
      todaysEarnings,
      totalOnlineCollected,
      pendingClinicAmount,
    };
  }, [doctorAppointments, todayKey]);

  const handleAddSingleSlot = (time24) => {
    if (!time24) return;
    if (rawSlotsForDate.includes(time24)) {
      onNotify?.(`${formatTime12h(time24)} is already on your schedule.`);
      return;
    }
    setDoctorDateSlots(doctor.id, selectedDate, [...rawSlotsForDate, time24]);
    onNotify?.(`Added ${formatTime12h(time24)} on ${formatDayLabel(selectedDate, currentTime)}.`);
  };

  const handleGenerateRange = (e) => {
    e.preventDefault();
    const generated = generateTimeRangeSlots(rangeStart, rangeEnd, Number(rangeInterval));
    if (generated.length === 0) {
      onNotify?.('End time must be after start time.');
      return;
    }
    setDoctorDateSlots(doctor.id, selectedDate, [...rawSlotsForDate, ...generated]);
    onNotify?.(
      `Added ${generated.length} slots (${formatTime12h(rangeStart)} – ${formatTime12h(rangeEnd)}) for ${formatDayLabel(selectedDate, currentTime)}.`
    );
  };

  const handleRemoveSlot = (time24) => {
    const next = rawSlotsForDate.filter((t) => t !== time24);
    setDoctorDateSlots(doctor.id, selectedDate, next);
    onNotify?.(`Removed ${formatTime12h(time24)} from ${formatDayLabel(selectedDate, currentTime)}.`);
  };

  const todayQueueSummary = useMemo(
    () => getDoctorTodayQueue(doctor.id, bookedAppointments, currentTime),
    [doctor.id, bookedAppointments, currentTime]
  );

  const prescribingAppointment = useMemo(
    () => doctorAppointments.find((a) => a.id === prescribingApptId) || null,
    [doctorAppointments, prescribingApptId]
  );

  const activeStatusId = doctor.manualStatus || liveSummary.status;

  return (
    <div className="mx-auto max-w-7xl px-4 py-7 sm:px-6 lg:px-8 space-y-6">
      {/* Top Overview Banner */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-center">
          <div className="flex items-start gap-4">
            <DoctorAvatar doctor={doctor} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">
                  {doctor.name}
                </h1>
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-[#0d9488] ring-1 ring-teal-200">
                  {doctor.specialty}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                {doctor.qualifications} · {doctor.clinic}
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-1 font-bold text-amber-800 ring-1 ring-amber-200">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {Number(doctor.rating ?? 5).toFixed(1)} ({doctor.reviewCount ?? 0} reviews)
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold ${
                    liveSummary.status === 'available_now'
                      ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                      : liveSummary.status === 'next_available'
                        ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                        : 'bg-slate-100 text-slate-600 ring-1 ring-slate-200'
                  }`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${
                      liveSummary.status === 'available_now'
                        ? 'bg-emerald-500 animate-pulse'
                        : liveSummary.status === 'next_available'
                          ? 'bg-amber-500'
                          : 'bg-slate-400'
                    }`}
                  />
                  Public Badge: {liveSummary.badgeText}
                </span>
                <span className="text-slate-500">
                  {doctor.manualStatus ? 'Manual override active' : 'Auto schedule active'}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Upcoming Visits
              </p>
              <p className="text-lg font-extrabold text-[#0284c7]">{upcomingCount}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Open ({formatDayLabel(selectedDate, currentTime)})
              </p>
              <p className="text-lg font-extrabold text-[#0d9488]">{openCountSelectedDate}</p>
            </div>
          </div>
        </div>

        {/* Compact Earnings Summary Bar */}
        <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
          <div className="flex items-center justify-between rounded-2xl border border-emerald-200/80 bg-emerald-50/60 px-4 py-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
                Today&apos;s Earnings
              </p>
              <p className="mt-0.5 text-lg font-black text-emerald-900 sm:text-xl">
                ₹{earningsSummary.todaysEarnings}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-100 text-emerald-700">
              <IndianRupee className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-teal-200/80 bg-teal-50/60 px-4 py-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#0d9488]">
                Total Collected (Online)
              </p>
              <p className="mt-0.5 text-lg font-black text-slate-900 sm:text-xl">
                ₹{earningsSummary.totalOnlineCollected}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-100 text-[#0d9488]">
              <CreditCard className="h-5 w-5" />
            </div>
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-amber-200/80 bg-amber-50/60 px-4 py-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-amber-800">
                Pending (Pay at Clinic)
              </p>
              <p className="mt-0.5 text-lg font-black text-amber-900 sm:text-xl">
                ₹{earningsSummary.pendingClinicAmount}
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
              <Clock className="h-5 w-5" />
            </div>
          </div>
        </div>

        {/* Dashboard Primary Tabs */}
        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          <button
            type="button"
            onClick={() => setDashboardTab('schedule')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
              dashboardTab === 'schedule'
                ? 'bg-[#0d9488] text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <LayoutDashboard className="h-4 w-4" />
            <span>Appointments & Availability</span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardTab('queue')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
              dashboardTab === 'queue'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ListOrdered className="h-4 w-4" />
            <span>Live Queue</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                dashboardTab === 'queue'
                  ? 'bg-white/25 text-white'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              {todayQueueSummary.totalActiveCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardTab('receipts')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
              dashboardTab === 'receipts'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Receipt className="h-4 w-4" />
            <span>Receipts</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                dashboardTab === 'receipts'
                  ? 'bg-white/25 text-white'
                  : 'bg-teal-100 text-[#0d9488]'
              }`}
            >
              {paidReceiptsCount}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardTab('profile')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
              dashboardTab === 'profile'
                ? 'bg-[#0284c7] text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <UserCog className="h-4 w-4" />
            <span>My Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardTab('reviews')}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
              dashboardTab === 'reviews'
                ? 'bg-amber-500 text-white shadow-xs'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <Star className="h-4 w-4" />
            <span>Reviews</span>
            <span
              className={`rounded-full px-1.5 py-0.2 text-[11px] font-extrabold ${
                dashboardTab === 'reviews'
                  ? 'bg-white/25 text-white'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              {Number(doctor.rating ?? 5).toFixed(1)}★
            </span>
          </button>
        </div>
      </section>

      {dashboardTab === 'profile' ? (
        <DoctorProfileEditor doctor={doctor} onNotify={onNotify} />
      ) : dashboardTab === 'reviews' ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-slate-900">
            <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
            <span>Patient Ratings &amp; Reviews</span>
          </h2>
          <DoctorReviewsPanel doctor={doctor} />
        </section>
      ) : dashboardTab === 'receipts' ? (
        <DoctorReceiptsPanel
          doctor={doctor}
          currentTime={currentTime}
          onNotify={onNotify}
        />
      ) : dashboardTab === 'queue' ? (
        <LiveQueuePanel
          doctor={doctor}
          currentTime={currentTime}
          onOpenPrescription={(apptId) => setPrescribingApptId(apptId)}
          onNotify={onNotify}
        />
      ) : (
        <>
      {/* Live Status Toggle */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Activity className="h-4 w-4 text-[#0d9488]" />
              <span>Live Availability Status</span>
            </h2>
            <p className="text-xs text-slate-500">
              Instantly updates your status badge and map marker color in the Patient Directory.
            </p>
          </div>

          {doctor.manualStatus && (
            <button
              type="button"
              onClick={() => {
                setDoctorManualStatus(doctor.id, null);
                onNotify?.('Live status reset to automatic schedule mode.');
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset to Auto Schedule</span>
            </button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {STATUS_OPTIONS.map((opt) => {
            const isSelected = activeStatusId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setDoctorManualStatus(doctor.id, opt.id);
                  onNotify?.(`Status updated to ${opt.label}.`);
                }}
                className={`flex items-center justify-between rounded-2xl border p-4 text-left transition cursor-pointer ${
                  isSelected
                    ? opt.activeClass
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center gap-3">
                  <span className={`h-3.5 w-3.5 rounded-full ${opt.dotClass}`} />
                  <div>
                    <p className="text-sm font-bold">{opt.label}</p>
                    <p className="text-xs opacity-80">{opt.desc}</p>
                  </div>
                </div>
                {isSelected && <CheckCircle2 className="h-5 w-5 shrink-0" />}
              </button>
            );
          })}
        </div>
      </section>

      {/* Main Two-Column Grid: Slots Management + Incoming Appointments */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Manage & Add Availability Slots */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <CalendarPlus className="h-4 w-4 text-[#0d9488]" />
                <span>Manage & Add Availability Slots</span>
              </h2>
              <p className="text-xs text-slate-500">
                Select a date to add quick slots, generate a range, or remove open slots.
              </p>
            </div>
          </div>

          {/* Date Selector */}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
            <button
              type="button"
              onClick={() => setSelectedDate(todayKey)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                selectedDate === todayKey
                  ? 'bg-[#0d9488] text-white shadow-xs'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50'
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDate(tomorrowKey)}
              className={`rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                selectedDate === tomorrowKey
                  ? 'bg-[#0d9488] text-white shadow-xs'
                  : 'bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-teal-50'
              }`}
            >
              Tomorrow
            </button>
            <input
              type="date"
              min={todayKey}
              value={selectedDate}
              onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
              aria-label="Choose schedule date"
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-[#0d9488] focus:outline-none cursor-pointer"
            />
            <span className="ml-auto text-xs font-semibold text-slate-600">
              Editing: {formatDayLabel(selectedDate, currentTime)}
            </span>
          </div>

          {/* Quick-Add Presets & Custom Time Picker */}
          <div className="mt-4 space-y-3">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Quick-Add Preset Slots
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PRESET_TIMES.map((time24) => {
                  const exists = rawSlotsForDate.includes(time24);
                  return (
                    <button
                      key={time24}
                      type="button"
                      disabled={exists}
                      onClick={() => handleAddSingleSlot(time24)}
                      className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        exists
                          ? 'cursor-default border-slate-200 bg-slate-100 text-slate-400'
                          : 'border-teal-200 bg-teal-50/70 text-[#0d9488] hover:bg-[#0d9488] hover:text-white cursor-pointer'
                      }`}
                    >
                      <Plus className="h-3 w-3" />
                      <span>{formatTime12h(time24)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Custom Slot + Range Generator */}
            <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Add Custom Time
                </p>
                <div className="flex gap-2">
                  <input
                    type="time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#0d9488] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleAddSingleSlot(customTime)}
                    className="rounded-xl bg-[#0d9488] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    Add Slot
                  </button>
                </div>
              </div>

              <form onSubmit={handleGenerateRange}>
                <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Generate Time Range
                </p>
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="time"
                    value={rangeStart}
                    onChange={(e) => setRangeStart(e.target.value)}
                    aria-label="Range start time"
                    className="w-24 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                  />
                  <span className="text-xs text-slate-400">to</span>
                  <input
                    type="time"
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(e.target.value)}
                    aria-label="Range end time"
                    className="w-24 rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-800"
                  />
                  <select
                    value={rangeInterval}
                    onChange={(e) => setRangeInterval(Number(e.target.value))}
                    aria-label="Interval minutes"
                    className="rounded-xl border border-slate-300 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700"
                  >
                    <option value={30}>30m</option>
                    <option value={60}>60m</option>
                  </select>
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0284c7] px-3 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                  >
                    Generate
                  </button>
                </div>
              </form>
            </div>
          </div>

          {/* Existing Slots Grid */}
          <div className="mt-4">
            <div className="mb-2 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700">
                Scheduled Slots ({selectedDateSlots.length})
              </span>
              <span className="text-slate-500">Click × to remove unbooked slots</span>
            </div>

            {selectedDateSlots.length > 0 ? (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {selectedDateSlots.map((slot) => (
                  <div
                    key={slot.time}
                    className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-xs font-semibold ${
                      slot.isBooked
                        ? 'border-sky-200 bg-sky-50 text-sky-900'
                        : slot.isPast
                          ? 'border-slate-200 bg-slate-100 text-slate-400'
                          : 'border-teal-200 bg-white text-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 shrink-0 text-[#0d9488]" />
                      {slot.displayTime}
                    </span>

                    {slot.isBooked ? (
                      <span
                        title="Booked by a patient"
                        className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-sky-700"
                      >
                        <Lock className="h-2.5 w-2.5" />
                        Booked
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slot.time)}
                        title={`Remove ${slot.displayTime}`}
                        aria-label={`Remove ${slot.displayTime}`}
                        className="rounded-md p-0.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 py-8 text-center text-xs text-slate-500">
                No slots scheduled for {formatDayLabel(selectedDate, currentTime)}. Use the preset
                chips or range generator above to open slots.
              </div>
            )}
          </div>
        </section>

        {/* Incoming Patient Appointments */}
        <section className="flex flex-col rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-5">
          <div className="mb-4 space-y-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                <Users className="h-4 w-4 text-[#0284c7]" />
                <span>Incoming Patient Appointments</span>
              </h2>
              <p className="text-xs text-slate-500">
                Manage upcoming visits and review completed or cancelled history
              </p>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 text-[11px] font-semibold">
              {[
                { id: 'all', label: 'All' },
                { id: 'upcoming', label: 'Upcoming' },
                { id: 'completed', label: 'Completed' },
                { id: 'cancelled', label: 'Cancelled' },
              ].map((tab) => {
                const isSelected = apptFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setApptFilter(tab.id)}
                    className={`flex items-center justify-center gap-1 rounded-lg px-2 py-1.5 transition cursor-pointer ${
                      isSelected
                        ? 'bg-white text-[#0d9488] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.2 text-[10px] font-bold ${
                        isSelected
                          ? 'bg-teal-100 text-[#0d9488]'
                          : 'bg-slate-200/80 text-slate-600'
                      }`}
                    >
                      {apptCounts[tab.id]}
                    </span>
                  </button>
                );
              })}
            </div>

            <AppointmentFilterBar
              searchQuery={apptSearchQuery}
              onSearchChange={setApptSearchQuery}
              searchPlaceholder="Search by patient name..."
              datePreset={apptDatePreset}
              onDatePresetChange={setApptDatePreset}
              customDate={apptCustomDate}
              onCustomDateChange={setApptCustomDate}
              sortBy={apptSortBy}
              onSortChange={setApptSortBy}
              hasActiveFilters={hasApptFilters}
              onResetFilters={handleResetApptFilters}
              resultCount={filteredAppointments.length}
              totalCount={doctorAppointments.length}
            />
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto max-h-[460px] pr-1">
            {filteredAppointments.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  {doctorAppointments.length > 0
                    ? 'No appointments match your current filters'
                    : 'No appointments booked yet'}
                </p>
                {hasApptFilters && (
                  <button
                    type="button"
                    onClick={handleResetApptFilters}
                    className="mt-3 rounded-xl bg-[#0d9488] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                  >
                    Reset Filters
                  </button>
                )}
              </div>
            ) : (
              filteredAppointments.map((appt) => {
                const status = appt.status || 'upcoming';
                const isUpcoming = status === 'upcoming';
                const isCompleted = status === 'completed';
                const isCancelled = status === 'cancelled';
                const cancelledByLabel =
                  appt.cancelledBy === 'doctor'
                    ? 'Cancelled by Doctor'
                    : appt.cancelledBy === 'patient'
                      ? 'Cancelled by Patient'
                      : 'Cancelled';

                return (
                  <div
                    key={appt.id}
                    className={`rounded-2xl border p-4 ${
                      isCompleted
                        ? 'border-emerald-200/80 bg-emerald-50/30'
                        : isCancelled
                          ? 'border-rose-200/70 bg-slate-50/80'
                          : 'border-slate-200 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{appt.patientName}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600">
                          <Phone className="h-3 w-3 text-slate-400" />
                          <span>{appt.phone}</span>
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isCompleted
                              ? 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200'
                              : isCancelled
                                ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-200'
                                : 'bg-sky-100 text-[#0284c7] ring-1 ring-sky-200'
                          }`}
                        >
                          {isCompleted ? 'Completed' : isCancelled ? 'Cancelled' : 'Upcoming'}
                        </span>
                        <PaymentBadge payment={appt.payment} fee={appt.fee} />
                        {appt.prescription && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                            <Pill className="h-2.5 w-2.5" />
                            Prescription Added
                          </span>
                        )}
                        {isCancelled && (
                          <span className="text-[10px] font-medium text-slate-500">
                            {cancelledByLabel}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs ring-1 ring-slate-200/70">
                      <span className="font-semibold text-slate-800">
                        {formatDayLabel(appt.date, currentTime)} ({appt.date})
                      </span>
                      <span className="font-bold text-[#0d9488]">
                        {formatTimeRange12h(appt.time, appt.duration || 30)} •{' '}
                        {appt.duration || 30} min
                      </span>
                    </div>

                    <p className="mt-2.5 flex items-start gap-1.5 text-xs text-slate-600">
                      <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span>{appt.symptomNote}</span>
                    </p>

                    {!isCancelled && (
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setPrescribingApptId(appt.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                              appt.prescription
                                ? 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                : 'border border-sky-200 bg-sky-50 text-[#0284c7] hover:bg-sky-100'
                            }`}
                          >
                            <Pill className="h-3.5 w-3.5" />
                            <span>
                              {appt.prescription ? 'View / Edit Prescription' : 'Prescribe Medicine'}
                            </span>
                          </button>

                          {(appt.payment?.status === 'pending' || !appt.payment?.status) && (
                            <button
                              type="button"
                              onClick={async () => {
                                await markAppointmentAsPaid(appt.id);
                                onNotify?.(
                                  `Marked ${appt.patientName}'s visit (₹${appt.payment?.amount ?? appt.fee}) as Paid.`
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-300 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                            >
                              <CheckCircle className="h-3.5 w-3.5" />
                              <span>Mark as Paid</span>
                            </button>
                          )}
                        </div>

                        {isUpcoming && (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                cancelAppointment(appt.id, 'doctor');
                                onNotify?.(
                                  'Appointment cancelled — time slot is now available again.'
                                );
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Cancel</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                completeAppointment(appt.id);
                                onNotify?.('Appointment marked as completed.');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0d9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              <span>Mark as Completed</span>
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>
        </>
      )}
      {/* Write / Edit Prescription Modal */}
      {prescribingAppointment && (
        <WritePrescriptionModal
          appointment={prescribingAppointment}
          currentTime={currentTime}
          onClose={() => setPrescribingApptId(null)}
          onSave={(apptId, rxData) => {
            savePrescription(apptId, rxData);
            setPrescribingApptId(null);
            onNotify?.('Prescription saved & shared with patient.');
          }}
        />
      )}
    </div>
  );
}
