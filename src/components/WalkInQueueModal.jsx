import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Users,
  Clock,
  Ticket,
  FileText,
  CheckCircle2,
  Pause,
  AlertCircle,
  CreditCard,
  Building2,
  Receipt,
} from 'lucide-react';
import DoctorAvatar from './DoctorAvatar';
import DemoPaymentModal from './DemoPaymentModal';
import PaymentReceiptModal from './PaymentReceiptModal';
import PaymentBadge, { FeeBreakdownBox } from './PaymentBadge';
import { useAppointments } from '../context/AppointmentsContext';
import { queueApi } from '../services/api';
import { openRazorpayCheckout } from '../services/razorpay';
import {
  getDoctorTodayQueue,
  getNextDailyToken,
  parseTokenNumeric,
} from '../utils/queue';
import {
  toDateKey,
  calculateDurationFee,
  getDoctorSupportedDurations,
} from '../utils/availability';

export default function WalkInQueueModal({
  doctor,
  currentUser,
  defaultSymptomNote,
  currentTime,
  onClose,
  onOpenAppointments,
  onNotify,
}) {
  const {
    appointments,
    clinicQueues,
    addWalkInPatient,
    createPaymentOrder,
    verifyPayment,
  } = useAppointments();

  const supportedDurations = useMemo(
    () => getDoctorSupportedDurations(doctor),
    [doctor]
  );
  const defaultDuration = supportedDurations.includes(30)
    ? 30
    : supportedDurations[0];

  const [duration, setDuration] = useState(defaultDuration);
  const [symptomNote, setSymptomNote] = useState(defaultSymptomNote || '');
  const [paymentMethod, setPaymentMethod] = useState('online'); // 'online' | 'pay-at-clinic'
  const [demoCheckout, setDemoCheckout] = useState(null);
  const [confirmedAppt, setConfirmedAppt] = useState(null);
  const [confirmedToken, setConfirmedToken] = useState(null);
  const [showReceipt, setShowReceipt] = useState(false);
  const [error, setError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [doctorQueuePreview, setDoctorQueuePreview] = useState(null);

  useEffect(() => {
    if (!doctor?.id) return;
    let cancelled = false;
    queueApi
      .getDoctorSummary(doctor.id)
      .then((res) => {
        if (!cancelled) setDoctorQueuePreview(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [doctor?.id]);

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape' && !demoCheckout && !showReceipt) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, demoCheckout, showReceipt]);

  const todayKey = toDateKey(currentTime);
  const serverQueue = useMemo(
    () =>
      doctorQueuePreview?.queue ||
      (clinicQueues || []).find((q) => q.doctorId === doctor?.id) ||
      null,
    [doctorQueuePreview, clinicQueues, doctor?.id]
  );

  const localQueue = useMemo(
    () =>
      doctor
        ? getDoctorTodayQueue(doctor.id, appointments, currentTime)
        : { nowServing: null, waitingList: [] },
    [doctor, appointments, currentTime]
  );

  const nowServing = serverQueue ? serverQueue.nowServing : localQueue.nowServing;
  const waitingList = serverQueue ? serverQueue.waitingList || [] : localQueue.waitingList;

  const nextToken = useMemo(() => {
    if (doctorQueuePreview?.nextToken) return doctorQueuePreview.nextToken;
    if (!doctor) return 'T-01';
    if (serverQueue) {
      const tokens = [
        ...(serverQueue.nowServing ? [serverQueue.nowServing] : []),
        ...(serverQueue.waitingList || []),
      ];
      let maxNum = 0;
      for (const entry of tokens) {
        const n = parseTokenNumeric(entry.tokenNumber);
        if (n > maxNum) maxNum = n;
      }
      const localMax =
        parseTokenNumeric(getNextDailyToken(doctor.id, todayKey, appointments)) - 1;
      return `T-${String(Math.max(maxNum, localMax) + 1).padStart(2, '0')}`;
    }
    return getNextDailyToken(doctor.id, todayKey, appointments);
  }, [serverQueue, doctor, todayKey, appointments]);

  if (!doctor || !currentUser) return null;

  const aheadCount = (nowServing ? 1 : 0) + waitingList.length;
  const estWaitMins = serverQueue
    ? serverQueue.estimatedWaitMinutes ??
      (nowServing ? Number(nowServing.duration) || 30 : 0) +
        waitingList.reduce((sum, a) => sum + (Number(a.duration) || 30), 0)
    : (nowServing ? Number(nowServing.duration) || 30 : 0) +
      waitingList.reduce((sum, a) => sum + (Number(a.duration) || 30), 0);

  const fee = calculateDurationFee(doctor.fee, duration);

  const handleJoinQueue = async (e) => {
    e.preventDefault();
    if (currentUser.role !== 'patient') {
      setError('Only signed-in patients can join the walk-in queue.');
      return;
    }

    try {
      setIsSubmitting(true);
      setError('');

      if (paymentMethod === 'pay-at-clinic') {
        const issued = await addWalkInPatient({
          doctor,
          patientName: currentUser.name,
          phone: currentUser.phone || '(555) 000-0000',
          symptomNote: symptomNote.trim() || 'Walk-in urgent consultation',
          duration,
        });

        const resolvedToken = issued || nextToken;
        setConfirmedToken(resolvedToken);
        onNotify?.(`Joined ${doctor.name}'s live queue — Token ${resolvedToken}`);
        return;
      }

      const bookingPayload = {
        doctorId: doctor.id,
        date: todayKey,
        duration,
        patientName: currentUser.name,
        patientPhone: currentUser.phone || '(555) 000-0000',
        symptomNote: symptomNote.trim() || 'Walk-in urgent consultation',
        isWalkIn: true,
      };

      const orderData = await createPaymentOrder({
        doctorId: doctor.id,
        duration,
        isWalkIn: true,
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
        patientName: currentUser.name,
        patientEmail: currentUser.email || '',
        patientPhone: currentUser.phone || '',
      });

      const verifiedAppt = await verifyPayment({
        ...rzpResponse,
        bookingPayload,
      });
      setConfirmedAppt(verifiedAppt);
      setConfirmedToken(verifiedAppt.tokenNumber || nextToken);
      onNotify?.(
        `Payment complete & joined queue — Token ${verifiedAppt.tokenNumber || nextToken}`
      );
    } catch (err) {
      setError(err.message || 'Unable to join the walk-in queue right now.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Join Live Walk-In Queue"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-emerald-50/80 via-white to-teal-50/70 px-5 py-4">
          <div className="flex items-center gap-3">
            <DoctorAvatar doctor={doctor} size="sm" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Join Live Walk-In Queue
              </h2>
              <p className="text-xs text-slate-600">
                {doctor.name} · {doctor.clinic}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-y-auto p-5 sm:p-6">
          {confirmedToken ? (
            <div className="py-3 text-center">
              <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-9 w-9" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                You&apos;re in the Queue!
              </h3>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Your live queue token is{' '}
                <strong className="text-[#0d9488]">{confirmedToken}</strong>. Track your turn
                live in My Appointments and click <strong>Check In</strong> when you arrive.
              </p>

              {confirmedAppt && (
                <div className="mt-3 flex justify-center">
                  <PaymentBadge payment={confirmedAppt.payment} fee={confirmedAppt.fee} />
                </div>
              )}

              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {confirmedAppt?.payment?.status === 'paid' && (
                  <button
                    type="button"
                    onClick={() => setShowReceipt(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100 sm:text-sm cursor-pointer"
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
                  className="rounded-xl bg-[#0d9488] px-5 py-2.5 text-xs font-bold text-white hover:bg-teal-700 sm:text-sm cursor-pointer"
                >
                  Track Live Queue
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-slate-200 px-5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleJoinQueue} className="space-y-4">
              {doctor.queuePaused && (
                <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-800">
                  <Pause className="h-4 w-4 shrink-0" />
                  <span>Doctor is on a short break — Queue paused. You can still take a token.</span>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Live Queue Preview Stats */}
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-slate-200 bg-slate-50 p-3 text-center">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Next Token
                  </p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-[#0d9488]">
                    <Ticket className="h-4 w-4" />
                    {nextToken}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Ahead of You
                  </p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-slate-800">
                    <Users className="h-4 w-4 text-[#0284c7]" />
                    {aheadCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Est. Wait
                  </p>
                  <p className="mt-0.5 flex items-center justify-center gap-1 text-base font-extrabold text-slate-800">
                    <Clock className="h-4 w-4 text-amber-500" />
                    {estWaitMins}m
                  </p>
                </div>
              </div>

              {/* Duration Picker */}
              <div>
                <label className="mb-1.5 block text-xs font-bold text-slate-700">
                  Consultation Duration
                </label>
                <div className="grid grid-cols-4 gap-2">
                  {supportedDurations.map((mins) => {
                    const isPicked = duration === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setDuration(mins)}
                        className={`rounded-xl border py-2 text-center text-xs font-bold transition cursor-pointer ${
                          isPicked
                            ? 'border-[#0284c7] bg-sky-50 text-[#0284c7] ring-2 ring-[#0284c7]/20'
                            : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300'
                        }`}
                      >
                        {mins}m · ₹{calculateDurationFee(doctor.fee, mins)}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Symptom Note */}
              <div>
                <label
                  htmlFor="walkin-symptom"
                  className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700"
                >
                  <FileText className="h-3.5 w-3.5 text-slate-400" />
                  Reason / Symptom Note
                </label>
                <textarea
                  id="walkin-symptom"
                  rows={2}
                  value={symptomNote}
                  onChange={(e) => setSymptomNote(e.target.value)}
                  placeholder="Briefly describe what brings you in today..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              {/* Fee Breakdown & Payment Method */}
              <FeeBreakdownBox
                baseFee={doctor.fee}
                duration={duration}
                totalPayable={fee}
              />

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('online')}
                  className={`flex items-start gap-2 rounded-2xl border p-3 text-left transition cursor-pointer ${
                    paymentMethod === 'online'
                      ? 'border-[#0d9488] bg-teal-50/70 ring-2 ring-[#0d9488]/20'
                      : 'border-slate-200 bg-white hover:border-teal-300'
                  }`}
                >
                  <CreditCard className="mt-0.5 h-4 w-4 shrink-0 text-[#0d9488]" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">Pay Online Now</p>
                    <p className="text-[10px] text-slate-500">UPI / Card / Netbanking</p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('pay-at-clinic')}
                  className={`flex items-start gap-2 rounded-2xl border p-3 text-left transition cursor-pointer ${
                    paymentMethod === 'pay-at-clinic'
                      ? 'border-[#0284c7] bg-sky-50/70 ring-2 ring-[#0284c7]/20'
                      : 'border-slate-200 bg-white hover:border-sky-300'
                  }`}
                >
                  <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0284c7]" />
                  <div>
                    <p className="text-xs font-bold text-slate-900">Pay at Clinic</p>
                    <p className="text-[10px] text-slate-500">Status: Pending</p>
                  </div>
                </button>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">
                  Patient: <strong className="text-slate-800">{currentUser.name}</strong>
                </span>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 sm:text-sm cursor-pointer"
                >
                  {isSubmitting
                    ? 'Processing...'
                    : paymentMethod === 'online'
                      ? `Pay ₹${fee} & Grab Token`
                      : `Grab Token ${nextToken} (Pay at Clinic)`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>

      {/* Simulated Razorpay Demo Checkout Modal */}
      <DemoPaymentModal
        isOpen={Boolean(demoCheckout)}
        orderData={demoCheckout?.orderData}
        doctorName={doctor.name}
        clinicName={doctor.clinic}
        patientName={currentUser.name}
        onSimulateSuccess={async (paymentResp) => {
          const verifiedAppt = await verifyPayment({
            ...paymentResp,
            bookingPayload: demoCheckout.bookingPayload,
          });
          setDemoCheckout(null);
          setConfirmedAppt(verifiedAppt);
          setConfirmedToken(verifiedAppt.tokenNumber || nextToken);
          onNotify?.(
            `Payment complete & joined queue — Token ${verifiedAppt.tokenNumber || nextToken}`
          );
        }}
        onSimulateFailure={(msg) => {
          setDemoCheckout(null);
          setError(msg);
        }}
        onClose={() => setDemoCheckout(null)}
      />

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
