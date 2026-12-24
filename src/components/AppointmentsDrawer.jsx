import React, { useEffect, useState, useMemo, useRef } from 'react';
import {
  X,
  CalendarCheck2,
  Clock,
  MapPin,
  Trash2,
  User,
  Phone,
  FileText,
  CalendarX2,
  ExternalLink,
  LogIn,
  CheckCircle2,
  XCircle,
  Pill,
  Ticket,
  UserCheck,
  CreditCard,
  Receipt,
  Star,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import AppointmentFilterBar from './AppointmentFilterBar';
import DigitalPrescriptionModal from './DigitalPrescriptionModal';
import LiveClinicQueueTracker from './LiveClinicQueueTracker';
import DemoPaymentModal from './DemoPaymentModal';
import PaymentReceiptModal from './PaymentReceiptModal';
import RateDoctorModal from './RateDoctorModal';
import PaymentBadge from './PaymentBadge';
import { useAppointments } from '../context/AppointmentsContext';
import { openRazorpayCheckout } from '../services/razorpay';
import { formatDayLabel, formatTimeRange12h, toDateKey } from '../utils/availability';
import { getActivePatientTrackers } from '../utils/queue';
import { filterAndSortAppointments } from '../utils/appointmentFilters';
import { getGoogleMapsDirectionsUrl } from '../utils/distance';

const STATUS_BADGES = {
  upcoming: {
    label: 'Upcoming',
    className: 'bg-sky-100 text-[#0284c7] ring-1 ring-sky-200',
  },
  completed: {
    label: 'Completed',
    className: 'bg-emerald-100 text-emerald-700 ring-1 ring-emerald-200',
  },
  cancelled: {
    label: 'Cancelled',
    className: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
  },
};

const FILTER_TABS = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'prescribed', label: 'Prescriptions' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function AppointmentsDrawer({
  isOpen,
  currentUser,
  doctors,
  currentTime,
  userLocation = null,
  onClose,
  onRequirePatientAuth,
  onNotify,
}) {
  const {
    appointments,
    clinicQueues,
    cancelAppointment,
    checkInAppointment,
    createPaymentOrder,
    verifyPayment,
    submitAppointmentReview,
    refreshAppointments,
  } = useAppointments();
  const [confirmCancelId, setConfirmCancelId] = useState(null);
  const [activeTab, setActiveTab] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [datePreset, setDatePreset] = useState('all');
  const [customDate, setCustomDate] = useState('');
  const [sortBy, setSortBy] = useState('date_asc');
  const [viewingRxApptId, setViewingRxApptId] = useState(null);
  const [viewingReceiptApptId, setViewingReceiptApptId] = useState(null);
  const [ratingApptId, setRatingApptId] = useState(null);
  const [payingApptId, setPayingApptId] = useState(null);
  const [demoPayState, setDemoPayState] = useState(null); // { orderData, appointment }

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen) {
      setConfirmCancelId(null);
      return;
    }
    refreshAppointments();
  }, [isOpen, refreshAppointments]);

  useEffect(() => {
    if (!isOpen) return undefined;
    function onKeyDown(e) {
      if (e.key === 'Escape') onCloseRef.current?.();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const patientAppointments = useMemo(() => {
    if (currentUser?.role !== 'patient') return [];
    return appointments
      .filter((appt) => appt.patientId === currentUser.id)
      .map((appt) => ({
        ...appt,
        status: appt.status || 'upcoming',
      }))
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [appointments, currentUser]);

  const counts = useMemo(() => {
    return {
      all: patientAppointments.length,
      upcoming: patientAppointments.filter((a) => a.status === 'upcoming').length,
      completed: patientAppointments.filter((a) => a.status === 'completed').length,
      prescribed: patientAppointments.filter((a) => Boolean(a.prescription)).length,
      cancelled: patientAppointments.filter((a) => a.status === 'cancelled').length,
    };
  }, [patientAppointments]);

  const viewingRxAppointment = useMemo(
    () => patientAppointments.find((a) => a.id === viewingRxApptId) || null,
    [patientAppointments, viewingRxApptId]
  );

  const viewingReceiptAppointment = useMemo(
    () => patientAppointments.find((a) => a.id === viewingReceiptApptId) || null,
    [patientAppointments, viewingReceiptApptId]
  );

  const ratingAppointment = useMemo(
    () => patientAppointments.find((a) => a.id === ratingApptId) || null,
    [patientAppointments, ratingApptId]
  );

  const handlePayNow = async (appt) => {
    try {
      setPayingApptId(appt.id);
      const orderData = await createPaymentOrder({ appointmentId: appt.id });
      if (orderData.isDemoMode) {
        setDemoPayState({ orderData, appointment: appt });
        return;
      }

      const rzpResponse = await openRazorpayCheckout({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amountInPaise: orderData.amount,
        currency: orderData.currency,
        doctorName: appt.doctorName,
        clinicName: appt.clinic,
        patientName: appt.patientName,
        patientEmail: currentUser?.email || '',
        patientPhone: appt.phone || currentUser?.phone || '',
      });

      await verifyPayment({
        appointmentId: appt.id,
        ...rzpResponse,
      });
      onNotify?.(`Payment successful for ${appt.doctorName}!`);
    } catch (err) {
      onNotify?.(err.message || 'Payment could not be completed.');
    } finally {
      setPayingApptId(null);
    }
  };

  const visibleAppointments = useMemo(() => {
    return filterAndSortAppointments(
      patientAppointments,
      {
        statusFilter: activeTab,
        datePreset,
        customDate,
        searchQuery,
        searchMode: 'doctor',
        sortBy,
      },
      currentTime
    );
  }, [
    patientAppointments,
    activeTab,
    datePreset,
    customDate,
    searchQuery,
    sortBy,
    currentTime,
  ]);

  const hasActiveFilters =
    activeTab !== 'all' ||
    datePreset !== 'all' ||
    customDate !== '' ||
    searchQuery.trim() !== '' ||
    sortBy !== 'date_asc';

  const handleResetFilters = () => {
    setActiveTab('all');
    setDatePreset('all');
    setCustomDate('');
    setSearchQuery('');
    setSortBy('date_asc');
  };

  const doctorById = useMemo(
    () => new Map(doctors.map((d) => [d.id, d])),
    [doctors]
  );

  const todayKey = toDateKey(currentTime);

  const activeQueueTrackers = useMemo(
    () =>
      getActivePatientTrackers(
        currentUser,
        appointments,
        doctors,
        currentTime,
        clinicQueues
      ),
    [currentUser, appointments, doctors, currentTime, clinicQueues]
  );

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/45 backdrop-blur-xs"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="My Appointments"
    >
      <aside
        className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0d9488]">
                <CalendarCheck2 className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">My Appointments</h2>
                <p className="text-xs text-slate-500">
                  {counts.upcoming} upcoming · {counts.completed} completed
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close appointments drawer"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Status Tabs & Unified Filter Bar */}
          {currentUser?.role === 'patient' && (
            <div className="mt-3 space-y-2.5">
              <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
                {FILTER_TABS.map((tab) => {
                  const isSelected = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveTab(tab.id)}
                      className={`flex-1 rounded-lg px-2 py-1.5 text-[11px] font-bold transition whitespace-nowrap cursor-pointer ${
                        isSelected
                          ? 'bg-white text-[#0d9488] shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {tab.label} ({counts[tab.id]})
                    </button>
                  );
                })}
              </div>

              <AppointmentFilterBar
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                searchPlaceholder="Search by doctor name..."
                datePreset={datePreset}
                onDatePresetChange={setDatePreset}
                customDate={customDate}
                onCustomDateChange={setCustomDate}
                sortBy={sortBy}
                onSortChange={setSortBy}
                hasActiveFilters={hasActiveFilters}
                onResetFilters={handleResetFilters}
                resultCount={visibleAppointments.length}
                totalCount={patientAppointments.length}
              />
            </div>
          )}
        </div>

        {/* Appointment List & Live Queue Tracker */}
        <div className="flex-1 overflow-y-auto bg-slate-50/60 p-4 sm:p-5 space-y-4">
          {currentUser?.role === 'patient' && activeQueueTrackers.length > 0 && (
            <LiveClinicQueueTracker
              trackers={activeQueueTrackers}
              userLocation={userLocation}
              onNotify={onNotify}
              compact
            />
          )}

          {currentUser?.role !== 'patient' ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-50 text-[#0d9488]">
                <LogIn className="h-7 w-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                Sign in as a Patient to view your appointments
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Your booked slots and upcoming consultations are saved to your patient account.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRequirePatientAuth?.();
                }}
                className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>Sign In as Patient</span>
              </button>
            </div>
          ) : visibleAppointments.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <CalendarX2 className="h-7 w-7" />
              </div>
              <h3 className="text-sm font-bold text-slate-800">
                {patientAppointments.length > 0
                  ? 'No appointments match your current filters'
                  : 'No appointments yet'}
              </h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                {patientAppointments.length > 0
                  ? 'Try adjusting your date chip, search term, or status tab.'
                  : 'Search for a symptom or browse available doctors to reserve a consultation slot.'}
              </p>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="mt-4 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-3.5">
              {visibleAppointments.map((appt) => {
                const doc = doctorById.get(appt.doctorId);
                const isConfirming = confirmCancelId === appt.id;
                const status = appt.status || 'upcoming';
                const badge = STATUS_BADGES[status] || STATUS_BADGES.upcoming;
                const isCompleted = status === 'completed';
                const isCancelled = status === 'cancelled';
                const isTodayActive = appt.date === todayKey && status === 'upcoming';
                const qStatus = appt.queueStatus || 'waiting';
                const canCheckIn =
                  isTodayActive && (qStatus === 'waiting' || qStatus === 'skipped');

                return (
                  <div
                    key={appt.id}
                    className={`rounded-2xl border bg-white p-4 shadow-xs ${
                      isCompleted
                        ? 'border-emerald-200/90'
                        : isCancelled
                          ? 'border-slate-200 opacity-80'
                          : 'border-slate-200'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {doc && <DoctorAvatar doctor={doc} size="sm" />}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {appt.doctorName}
                          </h3>
                          <div className="flex flex-col items-end gap-1">
                            <span
                              className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.className}`}
                            >
                              {isCompleted && <CheckCircle2 className="h-3 w-3" />}
                              {isCancelled && <XCircle className="h-3 w-3" />}
                              {badge.label}
                            </span>
                            <PaymentBadge payment={appt.payment} fee={appt.fee} />
                            {appt.payment?.status === 'paid' && (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptApptId(appt.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>View Receipt</span>
                          </button>
                        )}

                        {status === 'upcoming' &&
                          (appt.payment?.status === 'pending' ||
                            appt.payment?.status === 'failed' ||
                            !appt.payment?.status) && (
                            <button
                              type="button"
                              disabled={payingApptId === appt.id}
                              onClick={() => handlePayNow(appt)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              <span>
                                {payingApptId === appt.id
                                  ? 'Opening...'
                                  : `Pay Now (₹${appt.payment?.amount ?? appt.fee})`}
                              </span>
                            </button>
                          )}

                        {appt.prescription && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700 ring-1 ring-emerald-200">
                                <Pill className="h-2.5 w-2.5" />
                                Prescription Ready
                              </span>
                            )}
                            {isCancelled && appt.cancelledBy && (
                              <span className="text-[10px] font-medium text-slate-500">
                                {appt.cancelledBy === 'doctor'
                                  ? 'Cancelled by Doctor'
                                  : 'Cancelled by Patient'}
                              </span>
                            )}
                          </div>
                        </div>

                        <p className="text-xs font-semibold text-[#0d9488]">{appt.specialty}</p>
                        {appt.tokenNumber && (
                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 text-[11px] font-extrabold text-[#0d9488] ring-1 ring-teal-200">
                              <Ticket className="h-3 w-3" />
                              Token {appt.tokenNumber}
                            </span>
                            {isTodayActive && (
                              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-bold capitalize text-slate-700">
                                {qStatus.replace('-', ' ')}
                              </span>
                            )}
                          </div>
                        )}
                        <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                          <MapPin className="h-3 w-3 shrink-0" />
                          <span className="truncate">{appt.clinic}</span>
                        </div>
                      </div>
                    </div>

                    {/* Date & Time Pill */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-teal-50/70 px-3 py-2 text-xs">
                      <span className="font-semibold text-slate-800">
                        {formatDayLabel(appt.date, currentTime)} ({appt.date})
                      </span>
                      <span className="inline-flex items-center gap-1 font-bold text-[#0d9488]">
                        <Clock className="h-3.5 w-3.5" />
                        {formatTimeRange12h(appt.time, appt.duration || 30)} •{' '}
                        {appt.duration || 30} min
                      </span>
                    </div>

                    {/* Patient Metadata */}
                    <div className="mt-3 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5 text-slate-400" />
                        <span>{appt.patientName}</span>
                        <span className="text-slate-300">·</span>
                        <Phone className="h-3.5 w-3.5 text-slate-400" />
                        <span>{appt.phone}</span>
                      </div>
                      <div className="flex items-start gap-2">
                        <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="text-slate-600">{appt.symptomNote}</span>
                      </div>
                    </div>

                    {/* Prescription, Check In, Directions & Cancel Actions */}
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {canCheckIn && (
                          <button
                            type="button"
                            onClick={() => {
                              checkInAppointment(appt.id);
                              onNotify?.(`Checked in with token ${appt.tokenNumber}!`);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0284c7] px-2.5 py-1.5 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
                          >
                            <UserCheck className="h-3.5 w-3.5" />
                            <span>Check In</span>
                          </button>
                        )}

                        {appt.payment?.status === 'paid' && (
                          <button
                            type="button"
                            onClick={() => setViewingReceiptApptId(appt.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                          >
                            <Receipt className="h-3.5 w-3.5" />
                            <span>View Receipt</span>
                          </button>
                        )}

                        {status === 'upcoming' &&
                          (appt.payment?.status === 'pending' ||
                            appt.payment?.status === 'failed' ||
                            !appt.payment?.status) && (
                            <button
                              type="button"
                              disabled={payingApptId === appt.id}
                              onClick={() => handlePayNow(appt)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-2.5 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
                            >
                              <CreditCard className="h-3.5 w-3.5" />
                              <span>
                                {payingApptId === appt.id
                                  ? 'Opening...'
                                  : `Pay Now (₹${appt.payment?.amount ?? appt.fee})`}
                              </span>
                            </button>
                          )}

                        {appt.prescription && (
                          <button
                            type="button"
                            onClick={() => setViewingRxApptId(appt.id)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1.5 text-xs font-bold text-[#0d9488] ring-1 ring-teal-200 transition hover:bg-[#0d9488] hover:text-white cursor-pointer"
                          >
                            <Pill className="h-3.5 w-3.5" />
                            <span>View Prescription</span>
                          </button>
                        )}

                        {isCompleted && (
                          <button
                            type="button"
                            onClick={() => setRatingApptId(appt.id)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                              appt.review?.rating
                                ? 'border border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'bg-amber-500 text-white shadow-2xs hover:bg-amber-600'
                            }`}
                          >
                            <Star
                              className={`h-3.5 w-3.5 ${
                                appt.review?.rating ? 'fill-amber-400 text-amber-500' : 'fill-white text-white'
                              }`}
                            />
                            <span>
                              {appt.review?.rating
                                ? `Rated ${appt.review.rating}/5 · Edit`
                                : 'Rate Doctor'}
                            </span>
                          </button>
                        )}

                        {doc?.coordinates && (
                          <a
                            href={getGoogleMapsDirectionsUrl(doc.coordinates, userLocation)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-[#0284c7] hover:bg-sky-50"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                            <span>Directions</span>
                          </a>
                        )}
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-medium text-slate-600">
                            Free this slot?
                          </span>
                          <button
                            type="button"
                            onClick={() => setConfirmCancelId(null)}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                          >
                            Keep
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              cancelAppointment(appt.id, 'patient');
                              setConfirmCancelId(null);
                              onNotify?.('Appointment cancelled — time slot is now available again.');
                            }}
                            className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Yes, Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={isCompleted || isCancelled}
                          onClick={() => setConfirmCancelId(appt.id)}
                          title={
                            isCompleted
                              ? 'Completed appointments cannot be cancelled'
                              : isCancelled
                                ? 'Already cancelled'
                                : 'Cancel appointment'
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                            isCompleted || isCancelled
                              ? 'cursor-not-allowed bg-slate-100 text-slate-400 opacity-70'
                              : 'text-rose-600 hover:bg-rose-50 cursor-pointer'
                          }`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Cancel Appointment</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </aside>

      {/* Digital Prescription View & Print Modal */}
      {viewingRxAppointment && (
        <DigitalPrescriptionModal
          appointment={viewingRxAppointment}
          doctor={doctorById.get(viewingRxAppointment.doctorId)}
          currentTime={currentTime}
          onClose={() => setViewingRxApptId(null)}
        />
      )}

      {/* Printable Payment Receipt Modal */}
      {viewingReceiptAppointment && (
        <PaymentReceiptModal
          appointment={viewingReceiptAppointment}
          doctor={doctorById.get(viewingReceiptAppointment.doctorId)}
          currentTime={currentTime}
          onClose={() => setViewingReceiptApptId(null)}
        />
      )}

      {/* Simulated Razorpay Demo Checkout Modal for "Pay Now" */}
      <DemoPaymentModal
        isOpen={Boolean(demoPayState)}
        orderData={demoPayState?.orderData}
        doctorName={demoPayState?.appointment?.doctorName}
        clinicName={demoPayState?.appointment?.clinic}
        patientName={demoPayState?.appointment?.patientName || currentUser?.name}
        onSimulateSuccess={async (paymentResp) => {
          await verifyPayment({
            appointmentId: demoPayState.appointment.id,
            ...paymentResp,
          });
          setDemoPayState(null);
          onNotify?.('Payment completed! Receipt is now available.');
        }}
        onSimulateFailure={(msg) => {
          setDemoPayState(null);
          onNotify?.(msg);
        }}
        onClose={() => setDemoPayState(null)}
      />

      {/* Rate Doctor & Review Modal */}
      <RateDoctorModal
        isOpen={Boolean(ratingAppointment)}
        appointment={ratingAppointment}
        doctor={ratingAppointment ? doctorById.get(ratingAppointment.doctorId) : null}
        onSubmit={async (apptId, reviewPayload) => {
          await submitAppointmentReview(apptId, reviewPayload);
          onNotify?.('Thank you! Your rating has been saved.');
        }}
        onClose={() => setRatingApptId(null)}
      />
    </div>
  );
}
