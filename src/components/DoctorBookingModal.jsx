import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Star,
  MapPin,
  BriefcaseMedical,
  Clock,
  CheckCircle2,
  Calendar,
  Phone,
  User,
  FileText,
  Stethoscope,
  AlertCircle,
  Navigation,
  LogIn,
  Ticket,
  CreditCard,
  Building2,
  Receipt,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import LocationDirectionsPanel from './LocationDirectionsPanel';
import DoctorReviewsPanel from './DoctorReviewsPanel';
import DemoPaymentModal from './DemoPaymentModal';
import PaymentReceiptModal from './PaymentReceiptModal';
import PaymentBadge, { FeeBreakdownBox } from './PaymentBadge';
import { useAppointments } from '../context/AppointmentsContext';
import { openRazorpayCheckout } from '../services/razorpay';
import {
  getNextSevenDays,
  getDoctorSlotsForDate,
  formatDayLabel,
  formatTime12h,
  formatTimeRange12h,
  calculateEndTime24,
  getDoctorSupportedDurations,
  calculateDurationFee,
} from '../utils/availability';
import { formatDistanceKm } from '../utils/distance';

export default function DoctorBookingModal({
  doctor,
  currentUser,
  availabilityStatus,
  distanceKm,
  initialTab = 'booking',
  initialDateKey,
  initialTime,
  defaultSymptomNote,
  bookedAppointments,
  currentTime,
  userLocation,
  isLocating,
  locationError,
  onRequestLocation,
  onRequirePatientAuth,
  onJoinWalkInQueue,
  onClose,
  onConfirmBooking,
  onOpenAppointments,
}) {
  const days = useMemo(() => getNextSevenDays(currentTime), [currentTime]);

  // Pick initial day: explicit initialDateKey if provided, otherwise first day with open slots
  const resolvedInitialDate = useMemo(() => {
    if (initialDateKey && days.some((d) => d.dateKey === initialDateKey)) {
      return initialDateKey;
    }
    for (const d of days) {
      const slots = getDoctorSlotsForDate(doctor, d.dateKey, bookedAppointments, currentTime);
      if (slots.some((s) => s.isAvailable)) {
        return d.dateKey;
      }
    }
    return days[0]?.dateKey || '';
  }, [initialDateKey, days, doctor, bookedAppointments, currentTime]);

  const supportedDurations = useMemo(
    () => getDoctorSupportedDurations(doctor),
    [doctor]
  );
  const defaultDuration = supportedDurations.includes(30)
    ? 30
    : supportedDurations[0];

  const isPatientUser = currentUser?.role === 'patient';

  const { createPaymentOrder, verifyPayment } = useAppointments();
  const [activeTab, setActiveTab] = useState(initialTab);
  const [selectedDuration, setSelectedDuration] = useState(defaultDuration);
  const [selectedDate, setSelectedDate] = useState(resolvedInitialDate);
  const [selectedTime, setSelectedTime] = useState(initialTime || '');
  const [durationNotice, setDurationNotice] = useState('');
  const [patientName, setPatientName] = useState(isPatientUser ? currentUser.name : '');
  const [phone, setPhone] = useState(isPatientUser ? currentUser.phone || '' : '');
  const [symptomNote, setSymptomNote] = useState(defaultSymptomNote || '');
  const [paymentMethod, setPaymentMethod] = useState('online'); // 'online' | 'pay-at-clinic'
  const [demoCheckout, setDemoCheckout] = useState(null); // { orderData, bookingPayload }
  const [showReceipt, setShowReceipt] = useState(false);
  const [formError, setFormError] = useState('');
  const [confirmedAppt, setConfirmedAppt] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
    setSelectedDuration(defaultDuration);
    setSelectedDate(resolvedInitialDate);
    setSelectedTime(initialTime || '');
    setDurationNotice('');
    setConfirmedAppt(null);
    setFormError('');
    setDemoCheckout(null);
    setShowReceipt(false);
  }, [doctor.id, initialTab, resolvedInitialDate, initialTime, defaultDuration]);

  useEffect(() => {
    if (currentUser?.role === 'patient') {
      setPatientName(currentUser.name || '');
      setPhone(currentUser.phone || '');
    }
  }, [currentUser]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const daySummaries = useMemo(() => {
    return days.map((day) => {
      const slots = getDoctorSlotsForDate(
        doctor,
        day.dateKey,
        bookedAppointments,
        currentTime,
        selectedDuration
      );
      const openCount = slots.filter((s) => s.isAvailable).length;
      return { ...day, slots, openCount };
    });
  }, [days, doctor, bookedAppointments, currentTime, selectedDuration]);

  const activeDay = daySummaries.find((d) => d.dateKey === selectedDate) || daySummaries[0];
  const finalFee = calculateDurationFee(doctor.fee, selectedDuration);

  const handleDurationSelect = (newDuration) => {
    setSelectedDuration(newDuration);
    setDurationNotice('');
    setFormError('');

    if (selectedTime) {
      const updatedSlots = getDoctorSlotsForDate(
        doctor,
        selectedDate,
        bookedAppointments,
        currentTime,
        newDuration
      );
      const match = updatedSlots.find((s) => s.time === selectedTime);
      if (!match || !match.isAvailable) {
        const reason = match?.conflictReason
          ? ` (${match.conflictReason})`
          : '';
        setSelectedTime('');
        setDurationNotice(
          `${formatTime12h(selectedTime)} cannot accommodate a ${newDuration} min appointment${reason}. Please choose another slot.`
        );
      }
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isPatientUser) {
      onRequirePatientAuth?.();
      return;
    }
    if (!selectedTime) {
      setFormError('Please select an available time slot above.');
      return;
    }
    if (!patientName.trim()) {
      setFormError('Please enter your full name.');
      return;
    }
    if (!phone.trim() || phone.trim().length < 7) {
      setFormError('Please enter a valid contact phone number.');
      return;
    }

    const endTime = calculateEndTime24(selectedTime, selectedDuration);

    const newAppt = {
      doctorId: doctor.id,
      doctorName: doctor.name,
      specialty: doctor.specialty,
      clinic: doctor.clinic,
      location: doctor.location,
      fee: finalFee,
      date: selectedDate,
      time: selectedTime,
      endTime,
      duration: selectedDuration,
      patientId: currentUser.id,
      patientName: patientName.trim(),
      phone: phone.trim(),
      symptomNote: symptomNote.trim() || 'General consultation',
      status: 'upcoming',
    };

    try {
      setIsSubmitting(true);
      setFormError('');

      if (paymentMethod === 'pay-at-clinic') {
        const created = await onConfirmBooking(newAppt);
        setConfirmedAppt(created || newAppt);
        return;
      }

      const bookingPayload = {
        doctorId: doctor.id,
        date: selectedDate,
        startTime: selectedTime,
        duration: selectedDuration,
        patientName: patientName.trim(),
        patientPhone: phone.trim(),
        symptomNote: symptomNote.trim() || 'General consultation',
        isWalkIn: false,
      };

      const orderData = await createPaymentOrder({
        doctorId: doctor.id,
        date: selectedDate,
        startTime: selectedTime,
        duration: selectedDuration,
        isWalkIn: false,
      });

      if (orderData.isDemoMode) {
        setDemoCheckout({ orderData, bookingPayload });
        return;
      }

      const rzpResponse = await openRazorpayCheckout({
        keyId: orderData.keyId,
        orderId: orderData.orderId,
        amountInPaise: orderData.amount,
        currency: orderData.currency,
        doctorName: doctor.name,
        clinicName: doctor.clinic,
        patientName: patientName.trim(),
        patientEmail: currentUser?.email || '',
        patientPhone: phone.trim(),
      });

      const verifiedAppt = await verifyPayment({
        ...rzpResponse,
        bookingPayload,
      });
      setConfirmedAppt(verifiedAppt);
    } catch (err) {
      setFormError(err.message || 'Unable to confirm booking right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-doctor-name"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-4">
            <DoctorAvatar doctor={doctor} size="lg" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 id="modal-doctor-name" className="text-lg font-bold text-slate-900 sm:text-xl">
                  {doctor.name}
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-100/80 px-2.5 py-0.5 text-xs font-semibold text-[#0d9488]">
                  <Stethoscope className="h-3 w-3" />
                  {doctor.specialty}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">{doctor.qualifications}</p>
              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {doctor.rating.toFixed(1)} ({doctor.reviewCount} reviews)
                </span>
                <span className="inline-flex items-center gap-1">
                  <BriefcaseMedical className="h-3.5 w-3.5 text-[#0284c7]" />
                  {doctor.experience} years exp.
                </span>
                <span className="inline-flex items-center gap-1 font-semibold text-slate-900">
                  Fee: ₹{doctor.fee}
                </span>
                {distanceKm != null && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-100/80 px-2 py-0.5 font-semibold text-[#0284c7]">
                    <Navigation className="h-3 w-3" />
                    {formatDistanceKm(distanceKm)} away
                  </span>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Tabs: Schedule & Book vs Location & Directions */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 pt-2.5 sm:px-6">
          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => setActiveTab('booking')}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 pb-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
                activeTab === 'booking'
                  ? 'border-[#0d9488] text-[#0d9488]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Calendar className="h-4 w-4" />
              <span>Schedule & Book</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('directions')}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 pb-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
                activeTab === 'directions'
                  ? 'border-[#0284c7] text-[#0284c7]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Navigation className="h-4 w-4" />
              <span>Location & Directions</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 pb-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
                activeTab === 'reviews'
                  ? 'border-amber-500 text-amber-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
              <span>Reviews ({doctor.reviewCount})</span>
            </button>
          </div>

          {availabilityStatus === 'available_now' && onJoinWalkInQueue && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onJoinWalkInQueue(doctor);
              }}
              className="mb-2 inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800 transition hover:bg-emerald-600 hover:text-white cursor-pointer"
            >
              <Ticket className="h-3.5 w-3.5" />
              <span>Join Live Walk-In Queue</span>
            </button>
          )}
        </div>

        {/* Scrollable Body */}
        <div className="overflow-y-auto px-5 py-5 sm:px-6">
          {activeTab === 'directions' ? (
            <LocationDirectionsPanel
              doctor={doctor}
              availabilityStatus={availabilityStatus}
              distanceKm={distanceKm}
              userLocation={userLocation}
              isLocating={isLocating}
              locationError={locationError}
              onRequestLocation={onRequestLocation}
            />
          ) : activeTab === 'reviews' ? (
            <DoctorReviewsPanel doctor={doctor} />
          ) : confirmedAppt ? (
            /* Confirmation View */
            <div className="py-4 text-center">
              <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="text-xl font-bold text-slate-900">Appointment Confirmed!</h3>
              <p className="mt-1 text-sm text-slate-600">
                Your slot with <strong className="text-slate-800">{doctor.name}</strong> has been
                reserved and saved to My Appointments.
              </p>

              <div className="mx-auto mt-6 max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left text-sm">
                <div className="grid grid-cols-2 gap-y-2.5 text-xs sm:text-sm">
                  <span className="text-slate-500">Date</span>
                  <span className="font-semibold text-slate-900">
                    {formatDayLabel(confirmedAppt.date, currentTime)} ({confirmedAppt.date})
                  </span>

                  <span className="text-slate-500">Time & Duration</span>
                  <span className="font-semibold text-[#0d9488]">
                    {formatTimeRange12h(confirmedAppt.time, confirmedAppt.duration || 30)} •{' '}
                    {confirmedAppt.duration || 30} min
                  </span>

                  <span className="text-slate-500">Fee & Payment</span>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-slate-900">₹{confirmedAppt.fee}</span>
                    <PaymentBadge payment={confirmedAppt.payment} fee={confirmedAppt.fee} />
                  </div>

                  {confirmedAppt.tokenNumber && (
                    <>
                      <span className="text-slate-500">Queue Token</span>
                      <span className="font-bold text-[#0d9488]">{confirmedAppt.tokenNumber}</span>
                    </>
                  )}

                  <span className="text-slate-500">Clinic</span>
                  <span className="font-semibold text-slate-900">{confirmedAppt.clinic}</span>

                  <span className="text-slate-500">Patient</span>
                  <span className="font-semibold text-slate-900">{confirmedAppt.patientName}</span>

                  <span className="text-slate-500">Symptom Note</span>
                  <span className="font-medium text-slate-700">{confirmedAppt.symptomNote}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                {confirmedAppt.payment?.status === 'paid' && (
                  <button
                    type="button"
                    onClick={() => setShowReceipt(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-5 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
                  >
                    <Receipt className="h-4 w-4" />
                    <span>View Receipt</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAppointments();
                  }}
                  className="rounded-xl border border-teal-200 bg-teal-50 px-5 py-2.5 text-sm font-semibold text-[#0d9488] transition hover:bg-teal-100 cursor-pointer"
                >
                  View My Appointments
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl bg-[#0d9488] px-6 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Bio & Location */}
              <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-4">
                <p className="text-sm leading-relaxed text-slate-700">{doctor.bio}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <MapPin className="h-3.5 w-3.5 text-[#0d9488]" />
                  <span className="font-semibold text-slate-800">{doctor.clinic}</span>
                  <span>·</span>
                  <span>{doctor.location}</span>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {doctor.treatedSymptoms.map((sym) => (
                    <span
                      key={sym}
                      className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600"
                    >
                      {sym}
                    </span>
                  ))}
                </div>
              </div>

              {/* Appointment Duration Selector */}
              <div>
                <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Clock className="h-4 w-4 text-[#0284c7]" />
                    <span>1. Appointment Duration</span>
                  </h3>
                  <span className="text-xs text-slate-500">
                    Base 30 min fee: <strong className="text-slate-800">₹{doctor.fee}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {supportedDurations.map((mins) => {
                    const isPicked = selectedDuration === mins;
                    const price = calculateDurationFee(doctor.fee, mins);
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => handleDurationSelect(mins)}
                        className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                          isPicked
                            ? 'border-[#0284c7] bg-sky-50 text-[#0284c7] ring-2 ring-[#0284c7]/20'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/40'
                        }`}
                      >
                        <span className="text-xs font-bold sm:text-sm">{mins} min</span>
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                            isPicked
                              ? 'bg-[#0284c7] text-white'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          ₹{price}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Schedule Tabs */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <Calendar className="h-4 w-4 text-[#0d9488]" />
                    <span>2. Select Date & Start Time (Next 7 Days)</span>
                  </h3>
                  {selectedTime && (
                    <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0d9488] ring-1 ring-teal-200">
                      {formatDayLabel(selectedDate, currentTime)},{' '}
                      {formatTimeRange12h(selectedTime, selectedDuration)} ({selectedDuration} mins)
                    </span>
                  )}
                </div>

                {durationNotice && (
                  <div className="mb-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{durationNotice}</span>
                  </div>
                )}

                {/* Day Selector Strip */}
                <div className="grid grid-cols-7 gap-1.5">
                  {daySummaries.map((day) => {
                    const isSelected = day.dateKey === selectedDate;
                    return (
                      <button
                        key={day.dateKey}
                        type="button"
                        onClick={() => {
                          setSelectedDate(day.dateKey);
                          setSelectedTime('');
                          setDurationNotice('');
                          setFormError('');
                        }}
                        className={`flex flex-col items-center rounded-xl border px-1.5 py-2 text-center transition cursor-pointer ${
                          isSelected
                            ? 'border-[#0d9488] bg-[#0d9488] text-white shadow-xs'
                            : day.openCount > 0
                              ? 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/50'
                              : 'border-slate-100 bg-slate-50 text-slate-400'
                        }`}
                      >
                        <span className="text-[10px] font-semibold uppercase tracking-wide">
                          {day.shortLabel}
                        </span>
                        <span className="mt-0.5 text-sm font-bold">{day.dayNum}</span>
                        <span
                          className={`mt-1 rounded-full px-1.5 text-[10px] font-medium ${
                            isSelected
                              ? 'bg-white/20 text-white'
                              : day.openCount > 0
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-200/70 text-slate-500'
                          }`}
                        >
                          {day.openCount > 0 ? `${day.openCount} open` : 'Off'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Slots Grid */}
                <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-4">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Schedule for {activeDay?.label}
                    </span>
                    <div className="flex items-center gap-3 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-xs border border-teal-400 bg-teal-50" />
                        Open
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <span className="h-2.5 w-2.5 rounded-xs bg-slate-200" />
                        Booked / Unavailable
                      </span>
                    </div>
                  </div>

                  {activeDay && activeDay.slots.length > 0 ? (
                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                      {activeDay.slots.map((slot) => {
                        const isPicked = selectedTime === slot.time;
                        return (
                          <button
                            key={slot.time}
                            type="button"
                            disabled={!slot.isAvailable}
                            onClick={() => {
                              setSelectedTime(slot.time);
                              setDurationNotice('');
                              setFormError('');
                            }}
                            className={`flex items-center justify-center gap-1 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                              !slot.isAvailable
                                ? 'cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through'
                                : isPicked
                                  ? 'border-[#0d9488] bg-[#0d9488] text-white shadow-sm cursor-pointer'
                                  : 'border-teal-200 bg-teal-50/50 text-slate-800 hover:border-[#0d9488] hover:bg-teal-100/70 cursor-pointer'
                            }`}
                            title={
                              slot.isUserBooked
                                ? 'Already booked'
                                : slot.isBooked
                                  ? 'Unavailable — overlaps an existing booking'
                                  : slot.isPast
                                    ? 'Time has passed'
                                    : slot.conflictReason
                                      ? slot.conflictReason
                                      : `Select ${formatTimeRange12h(slot.time, selectedDuration)}`
                            }
                          >
                            <Clock className="h-3 w-3 shrink-0" />
                            <span>{slot.displayTime}</span>
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="py-6 text-center text-sm text-slate-500">
                      {doctor.offDutyReason ||
                        'No clinic hours scheduled on this day. Please pick another day above.'}
                    </div>
                  )}
                </div>
              </div>

              {/* Booking Form / Guest Sign-In Gate */}
              <form onSubmit={handleSubmit} className="space-y-4 border-t border-slate-200 pt-5">
                <h3 className="text-sm font-bold text-slate-900">
                  3. Patient Details & Confirmation
                </h3>

                {!isPatientUser && (
                  <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-teal-200 bg-teal-50/80 p-4 sm:flex-row sm:items-center">
                    <div>
                      <p className="text-xs font-bold text-teal-900 sm:text-sm">
                        {currentUser?.role === 'doctor'
                          ? 'Signed in as a Doctor'
                          : 'Sign in as a Patient to book this slot'}
                      </p>
                      <p className="mt-0.5 text-xs text-teal-800">
                        {currentUser?.role === 'doctor'
                          ? 'Switch to a Patient account to reserve an appointment slot.'
                          : 'Your name, phone number, and My Appointments will be linked to your patient profile.'}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRequirePatientAuth?.()}
                      className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-teal-700 cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>Sign In as Patient</span>
                    </button>
                  </div>
                )}

                {formError && (
                  <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div className="grid gap-3.5 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="patient-name"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <User className="h-3.5 w-3.5 text-slate-400" />
                      Patient Full Name *
                    </label>
                    <input
                      id="patient-name"
                      type="text"
                      value={patientName}
                      onChange={(e) => setPatientName(e.target.value)}
                      placeholder="e.g. Alex Morgan"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="patient-phone"
                      className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                    >
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      Phone Number *
                    </label>
                    <input
                      id="patient-phone"
                      type="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. (555) 234-5678"
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="symptom-note"
                    className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700"
                  >
                    <FileText className="h-3.5 w-3.5 text-slate-400" />
                    Brief Symptom Note
                  </label>
                  <textarea
                    id="symptom-note"
                    rows={2}
                    value={symptomNote}
                    onChange={(e) => setSymptomNote(e.target.value)}
                    placeholder="Describe your symptoms or reason for visit (e.g. fever since last night, mild cough)..."
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                </div>

                {/* 4. Fee Breakdown & Payment Method */}
                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                    <CreditCard className="h-4 w-4 text-[#0d9488]" />
                    <span>4. Consultation Fee & Payment Method</span>
                  </h3>

                  <FeeBreakdownBox
                    baseFee={doctor.fee}
                    duration={selectedDuration}
                    totalPayable={finalFee}
                  />

                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('online')}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        paymentMethod === 'online'
                          ? 'border-[#0d9488] bg-teal-50/70 ring-2 ring-[#0d9488]/20'
                          : 'border-slate-200 bg-white hover:border-teal-300'
                      }`}
                    >
                      <CreditCard
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          paymentMethod === 'online' ? 'text-[#0d9488]' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-900 sm:text-sm">
                          Pay Online Now
                        </p>
                        <p className="text-[11px] text-slate-500">
                          UPI / Card / Netbanking via Razorpay
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPaymentMethod('pay-at-clinic')}
                      className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition cursor-pointer ${
                        paymentMethod === 'pay-at-clinic'
                          ? 'border-[#0284c7] bg-sky-50/70 ring-2 ring-[#0284c7]/20'
                          : 'border-slate-200 bg-white hover:border-sky-300'
                      }`}
                    >
                      <Building2
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          paymentMethod === 'pay-at-clinic' ? 'text-[#0284c7]' : 'text-slate-400'
                        }`}
                      />
                      <div>
                        <p className="text-xs font-bold text-slate-900 sm:text-sm">
                          Pay at Clinic
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Reserve slot now · Status: Pending
                        </p>
                      </div>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col-reverse items-center justify-between gap-3 pt-2 sm:flex-row">
                  <div className="text-xs text-slate-500">
                    <p>
                      Total Payable:{' '}
                      <strong className="text-sm font-bold text-slate-900">₹{finalFee}</strong>{' '}
                      <span>({selectedDuration} min consultation)</span>
                    </p>
                    {selectedTime && (
                      <p className="mt-0.5 font-semibold text-[#0d9488]">
                        {formatTimeRange12h(selectedTime, selectedDuration)} ({selectedDuration} mins)
                      </p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[#0d9488]/40 disabled:opacity-60 sm:w-auto cursor-pointer"
                  >
                    {isSubmitting
                      ? 'Processing...'
                      : paymentMethod === 'online'
                        ? `Pay ₹${finalFee} & Confirm Slot`
                        : `Confirm Appointment (Pay ₹${finalFee} at Clinic)`}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Simulated Razorpay Demo Checkout Modal */}
      <DemoPaymentModal
        isOpen={Boolean(demoCheckout)}
        orderData={demoCheckout?.orderData}
        doctorName={doctor.name}
        clinicName={doctor.clinic}
        patientName={patientName.trim() || currentUser?.name || 'Patient'}
        onSimulateSuccess={async (paymentResp) => {
          const verifiedAppt = await verifyPayment({
            ...paymentResp,
            bookingPayload: demoCheckout.bookingPayload,
          });
          setDemoCheckout(null);
          setConfirmedAppt(verifiedAppt);
        }}
        onSimulateFailure={(msg) => {
          setDemoCheckout(null);
          setFormError(msg);
        }}
        onClose={() => setDemoCheckout(null)}
      />

      {/* Printable Receipt Modal */}
      {showReceipt && confirmedAppt && (
        <PaymentReceiptModal
          appointment={confirmedAppt}
          doctor={doctor}
          currentTime={currentTime}
          onClose={() => setShowReceipt(false)}
        />
      )}
    </div>
  );
}
