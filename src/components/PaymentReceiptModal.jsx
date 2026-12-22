import React, { useEffect } from 'react';
import {
  X,
  Printer,
  HeartPulse,
  Receipt,
  CheckCircle,
  MapPin,
  Calendar,
  User,
  CreditCard,
  IndianRupee,
} from 'lucide-react';
import { formatDayLabel, formatTimeRange12h } from '../utils/availability';

export default function PaymentReceiptModal({
  appointment,
  doctor,
  currentTime,
  onClose,
}) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!appointment) return null;

  const payment = appointment.payment || {};
  const amount = Number(payment.amount ?? appointment.fee ?? 0);
  const receiptId = `RCPT-${appointment.id.slice(-8).toUpperCase()}`;
  const paymentId = payment.razorpayPaymentId || `CLINIC-${appointment.id.slice(-6).toUpperCase()}`;
  const utrNumber = payment.utrNumber || '';
  const paidDateLabel = payment.paidAt
    ? new Date(payment.paidAt).toLocaleString([], {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : `${formatDayLabel(appointment.date, currentTime)} (${appointment.date})`;

  const doctorName = doctor?.name || appointment.doctorName;
  const specialty = doctor?.specialty || appointment.specialty;
  const clinicName = doctor?.clinic || appointment.clinic;
  const clinicAddress = doctor?.address || appointment.location || '';

  return (
    <div
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Payment Receipt"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Action Bar */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Receipt className="h-4 w-4 text-[#0d9488]" />
            <span>Payment Receipt / Invoice</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close receipt modal"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Sheet */}
        <div
          id="printable-receipt-sheet"
          className="flex-1 overflow-y-auto bg-white p-6 sm:p-8 space-y-6"
        >
          {/* Header */}
          <div className="flex flex-col justify-between gap-4 border-b-2 border-teal-500/30 pb-5 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white">
                <HeartPulse className="h-6 w-6" />
              </div>
              <div>
                <h1 className="text-xl font-extrabold tracking-tight text-slate-900">
                  Medi<span className="text-[#0d9488]">Find</span> Receipt
                </h1>
                <p className="text-xs font-semibold text-slate-700">{clinicName}</p>
                {clinicAddress && (
                  <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{clinicAddress}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-emerald-800 ring-1 ring-emerald-300">
                <CheckCircle className="h-3.5 w-3.5" />
                {payment.status === 'refunded' ? 'Refunded' : 'Paid'}
              </span>
              <p className="mt-2 text-xs font-bold text-slate-800">
                Receipt ID: {receiptId}
              </p>
              <p className="text-[11px] text-slate-500">
                Payment ID: {paymentId}
              </p>
              {utrNumber && (
                <p className="text-[11px] text-slate-500">
                  UTR Ref: {utrNumber}
                </p>
              )}
            </div>
          </div>

          {/* Patient & Consultation Details */}
          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-2">
            <div className="space-y-1 text-xs">
              <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                <User className="h-3.5 w-3.5 text-[#0d9488]" />
                Billed To
              </p>
              <p className="text-sm font-extrabold text-slate-900">
                {appointment.patientName}
              </p>
              <p className="text-slate-600">{appointment.phone}</p>
              <p className="text-slate-600">
                Payment Method:{' '}
                <strong className="text-slate-800">
                  {payment.method === 'online'
                    ? 'Online (UPI / Card / Netbanking)'
                    : 'Paid at Clinic'}
                </strong>
              </p>
            </div>

            <div className="space-y-1 text-xs">
              <p className="flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                <Calendar className="h-3.5 w-3.5 text-[#0284c7]" />
                Consultation Details
              </p>
              <p className="text-sm font-extrabold text-slate-900">{doctorName}</p>
              <p className="font-semibold text-[#0d9488]">{specialty}</p>
              <p className="text-slate-600">
                {formatDayLabel(appointment.date, currentTime)} ({appointment.date}) ·{' '}
                {formatTimeRange12h(appointment.time, appointment.duration || 30)}
              </p>
              {appointment.tokenNumber && (
                <p className="font-bold text-slate-800">
                  Queue Token: {appointment.tokenNumber}
                </p>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="overflow-hidden rounded-2xl border border-slate-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="px-4 py-3 font-semibold text-slate-800">
                    Medical Consultation — {doctorName} ({appointment.duration || 30} min)
                  </td>
                  <td className="px-4 py-3 text-right font-bold text-slate-900">
                    ₹{amount}
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-3 text-slate-600">
                    Platform / Convenience Fee
                  </td>
                  <td className="px-4 py-3 text-right font-semibold text-emerald-700">
                    ₹0
                  </td>
                </tr>
              </tbody>
              <tfoot className="border-t border-slate-200 bg-teal-50/60">
                <tr>
                  <td className="px-4 py-3.5 text-sm font-extrabold text-slate-900">
                    Total Paid ({payment.currency || 'INR'})
                  </td>
                  <td className="px-4 py-3.5 text-right text-lg font-black text-[#0d9488]">
                    <span className="inline-flex items-center justify-end">
                      <IndianRupee className="h-4 w-4" />
                      {amount}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Footer Meta */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5">
              <CreditCard className="h-3.5 w-3.5 text-[#0284c7]" />
              <span>Paid On: {paidDateLabel}</span>
            </span>
            {payment.razorpayOrderId && (
              <span>Order Ref: {payment.razorpayOrderId}</span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
