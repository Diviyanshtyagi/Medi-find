import React, { useState, useEffect, useCallback } from 'react';
import {
  Receipt,
  IndianRupee,
  CreditCard,
  Building2,
  Calendar,
  Search,
  Printer,
  Download,
  X,
  CheckCircle,
  Phone,
  Clock,
} from 'lucide-react';
import PaymentReceiptModal from './PaymentReceiptModal';
import { paymentsApi } from '../services/api';
import { getSocket } from '../services/socket';
import {
  toDateKey,
  formatDayLabel,
  formatTimeRange12h,
} from '../utils/availability';

const DATE_FILTER_PILLS = [
  { id: 'all', label: 'All Receipts' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'past', label: 'Past Dates' },
];

function formatReceiptCode(appt) {
  return `RCPT-${String(appt.id || '').slice(-8).toUpperCase()}`;
}

function formatPaidTimestamp(paidAt) {
  if (!paidAt) return 'Recorded at clinic';
  return new Date(paidAt).toLocaleString([], {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function escapeCsvCell(val) {
  const str = String(val ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export default function DoctorReceiptsPanel({
  doctor,
  currentTime,
  onNotify,
}) {
  const todayKey = toDateKey(currentTime);

  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'yesterday' | 'past' | 'custom'
  const [customDate, setCustomDate] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [methodFilter, setMethodFilter] = useState('all'); // 'all' | 'online' | 'pay-at-clinic'

  const [receipts, setReceipts] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalAmount: 0,
    onlineAmount: 0,
    clinicAmount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [viewingReceipt, setViewingReceipt] = useState(null);

  const fetchReceipts = useCallback(async () => {
    try {
      const params = {
        dateFilter,
        method: methodFilter,
      };
      if (dateFilter === 'custom' && customDate) {
        params.date = customDate;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const data = await paymentsApi.getDoctorReceipts(params);
      setReceipts(data.receipts || []);
      setSummary(
        data.summary || {
          totalCount: 0,
          totalAmount: 0,
          onlineAmount: 0,
          clinicAmount: 0,
        }
      );
    } catch (err) {
      console.error('Failed to load doctor receipts:', err);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, customDate, searchQuery, methodFilter]);

  useEffect(() => {
    fetchReceipts();
  }, [fetchReceipts]);

  // Real-time Socket.io refresh whenever payments or appointments update
  useEffect(() => {
    const socket = getSocket();
    function handleAppointmentUpdated({ appointment }) {
      if (!appointment || appointment.doctorId === doctor.id) {
        fetchReceipts();
      }
    }
    socket.on('appointment:updated', handleAppointmentUpdated);
    return () => {
      socket.off('appointment:updated', handleAppointmentUpdated);
    };
  }, [doctor.id, fetchReceipts]);

  const hasActiveFilters =
    dateFilter !== 'all' ||
    customDate !== '' ||
    searchQuery.trim() !== '' ||
    methodFilter !== 'all';

  const handleClearFilters = () => {
    setDateFilter('all');
    setCustomDate('');
    setSearchQuery('');
    setMethodFilter('all');
  };

  const handleExportCsv = () => {
    if (receipts.length === 0) {
      onNotify?.('No receipts to export for the current filter.');
      return;
    }

    const headers = [
      'Receipt ID',
      'Payment / UTR ID',
      'Patient Name',
      'Phone',
      'Appointment Date',
      'Visit Time',
      'Paid At',
      'Payment Method',
      'Amount (INR)',
      'Appointment Status',
      'Payment Status',
    ];

    const rows = receipts.map((appt) => {
      const payment = appt.payment || {};
      const paymentRef =
        payment.utrNumber ||
        payment.razorpayPaymentId ||
        `CLINIC-${appt.id.slice(-6).toUpperCase()}`;
      return [
        formatReceiptCode(appt),
        paymentRef,
        appt.patientName,
        appt.phone || '',
        appt.date,
        formatTimeRange12h(appt.time, appt.duration || 30),
        payment.paidAt ? new Date(payment.paidAt).toISOString() : '',
        payment.method === 'online' ? 'Online / UPI' : 'Pay at Clinic',
        Number(payment.amount ?? appt.fee ?? 0),
        appt.status || 'upcoming',
        payment.status || 'paid',
      ];
    });

    const csvContent = [headers, ...rows]
      .map((row) => row.map(escapeCsvCell).join(','))
      .join('\r\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `medifind-receipts-${dateFilter}-${todayKey}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${receipts.length} receipt${receipts.length === 1 ? '' : 's'} to CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* 1. Filtered Revenue Summary Bar */}
      <section className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Receipts Count
            </p>
            <p className="mt-1 text-2xl font-black text-slate-900">
              {summary.totalCount}{' '}
              <span className="text-sm font-bold text-slate-500">
                {summary.totalCount === 1 ? 'Receipt' : 'Receipts'}
              </span>
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-sky-50 text-[#0284c7]">
            <Receipt className="h-5 w-5" />
          </div>
        </div>

        <div className="flex items-center justify-between rounded-3xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/70 to-white p-5 shadow-xs">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-800">
              Total Collected
            </p>
            <p className="mt-1 text-2xl font-black text-emerald-900">
              ₹{summary.totalAmount.toLocaleString('en-IN')}
            </p>
          </div>
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700">
            <IndianRupee className="h-5 w-5" />
          </div>
        </div>

        <div className="flex flex-col justify-center rounded-3xl border border-teal-200/80 bg-gradient-to-br from-teal-50/60 to-white p-5 shadow-xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#0d9488]">
            Payment Breakdown
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-slate-800">
              <CreditCard className="h-3.5 w-3.5 text-[#0d9488]" />
              <span>Online / UPI:</span>
              <span className="text-[#0d9488]">
                ₹{summary.onlineAmount.toLocaleString('en-IN')}
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-800">
              <Building2 className="h-3.5 w-3.5 text-[#0284c7]" />
              <span>Pay at Clinic:</span>
              <span className="text-[#0284c7]">
                ₹{summary.clinicAmount.toLocaleString('en-IN')}
              </span>
            </span>
          </div>
        </div>
      </section>

      {/* 2. Date Filter, Search & Export Toolbar */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Receipt className="h-4 w-4 text-[#0d9488]" />
              <span>Completed Payment Receipts</span>
            </h2>
            <p className="text-xs text-slate-500">
              View, filter by date or payment mode, print invoices, and export accounting records.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={receipts.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-teal-300 bg-teal-50/70 px-3.5 py-2 text-xs font-bold text-[#0d9488] transition hover:bg-teal-100 disabled:opacity-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>

        {/* Date Filter Pills + Custom Date Picker */}
        <div className="flex flex-wrap items-center gap-2">
          {DATE_FILTER_PILLS.map((pill) => {
            const isSelected = dateFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => {
                  setDateFilter(pill.id);
                  if (pill.id !== 'custom') setCustomDate('');
                }}
                className={`rounded-xl px-3.5 py-2 text-xs font-bold transition cursor-pointer ${
                  isSelected
                    ? 'bg-[#0d9488] text-white shadow-xs'
                    : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                }`}
              >
                {pill.label}
              </button>
            );
          })}

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5">
            <Calendar className="h-3.5 w-3.5 text-[#0284c7]" />
            <input
              type="date"
              aria-label="Pick a specific past date"
              max={todayKey}
              value={customDate}
              onChange={(e) => {
                const val = e.target.value;
                setCustomDate(val);
                setDateFilter(val ? 'custom' : 'all');
              }}
              className="bg-transparent text-xs font-semibold text-slate-700 outline-none cursor-pointer"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
              <span>Clear</span>
            </button>
          )}
        </div>

        {/* Search & Payment Method Filter */}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by patient name or Receipt/UTR ID..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2.5 pr-3.5 pl-10 text-xs sm:text-sm focus:border-[#0d9488] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <select
            aria-label="Filter by payment method"
            value={methodFilter}
            onChange={(e) => setMethodFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-xs font-bold text-slate-700 sm:text-sm focus:border-[#0284c7] focus:bg-white focus:outline-none"
          >
            <option value="all">All Methods</option>
            <option value="online">Online / UPI</option>
            <option value="pay-at-clinic">Pay at Clinic</option>
          </select>
        </div>
      </section>

      {/* 3. Receipts Table (Desktop) & Stacked Cards (Mobile) */}
      <section className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="p-10 text-center text-sm font-semibold text-slate-500">
            Loading completed receipts...
          </div>
        ) : receipts.length === 0 ? (
          <div className="p-10 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <Receipt className="h-6 w-6" />
            </div>
            <p className="text-sm font-bold text-slate-800">
              No paid receipts found
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {hasActiveFilters
                ? 'Try clearing or adjusting your date, search, or payment method filters.'
                : 'Paid online bookings and clinic-settled appointments will appear here automatically.'}
            </p>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="mt-4 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white hover:bg-teal-700 cursor-pointer"
              >
                Clear Filters
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50/90 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-3.5">Receipt / Payment ID</th>
                    <th className="px-5 py-3.5">Patient</th>
                    <th className="px-5 py-3.5">Date & Time</th>
                    <th className="px-5 py-3.5">Method</th>
                    <th className="px-5 py-3.5">Amount</th>
                    <th className="px-5 py-3.5">Status</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {receipts.map((appt) => {
                    const payment = appt.payment || {};
                    const rcptId = formatReceiptCode(appt);
                    const paymentRef =
                      payment.utrNumber ||
                      payment.razorpayPaymentId ||
                      `CLINIC-${appt.id.slice(-6).toUpperCase()}`;
                    const amount = Number(payment.amount ?? appt.fee ?? 0);
                    const isOnline = payment.method === 'online';
                    const isCompleted = appt.status === 'completed';

                    return (
                      <tr key={appt.id} className="transition hover:bg-slate-50/70">
                        <td className="px-5 py-3.5">
                          <p className="font-extrabold text-slate-900">{rcptId}</p>
                          <p className="mt-0.5 text-[11px] font-mono text-slate-500">
                            {paymentRef}
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-bold text-slate-900">{appt.patientName}</p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                            <Phone className="h-3 w-3" />
                            <span>{appt.phone || '—'}</span>
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-slate-800">
                            {formatDayLabel(appt.date, currentTime)} ({appt.date})
                          </p>
                          <p className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
                            <Clock className="h-3 w-3" />
                            <span>Paid: {formatPaidTimestamp(payment.paidAt)}</span>
                          </p>
                        </td>
                        <td className="px-5 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ${
                              isOnline
                                ? 'bg-teal-50 text-[#0d9488] ring-1 ring-teal-200'
                                : 'bg-sky-50 text-[#0284c7] ring-1 ring-sky-200'
                            }`}
                          >
                            {isOnline ? (
                              <CreditCard className="h-3 w-3" />
                            ) : (
                              <Building2 className="h-3 w-3" />
                            )}
                            <span>{isOnline ? 'UPI / Online' : 'Paid at Clinic'}</span>
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-sm font-extrabold text-slate-900">
                          ₹{amount}
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex flex-wrap items-center gap-1">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
                              <CheckCircle className="h-3 w-3" />
                              Paid
                            </span>
                            {isCompleted && (
                              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200">
                                Completed
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => setViewingReceipt(appt)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-1.5 text-xs font-bold text-white shadow-2xs transition hover:opacity-95 cursor-pointer"
                          >
                            <Printer className="h-3.5 w-3.5" />
                            <span>View / Print Receipt</span>
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Stacked Cards */}
            <div className="divide-y divide-slate-100 md:hidden">
              {receipts.map((appt) => {
                const payment = appt.payment || {};
                const rcptId = formatReceiptCode(appt);
                const paymentRef =
                  payment.utrNumber ||
                  payment.razorpayPaymentId ||
                  `CLINIC-${appt.id.slice(-6).toUpperCase()}`;
                const amount = Number(payment.amount ?? appt.fee ?? 0);
                const isOnline = payment.method === 'online';
                const isCompleted = appt.status === 'completed';

                return (
                  <div key={appt.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-extrabold text-slate-900">{rcptId}</p>
                        <p className="text-[11px] font-mono text-slate-500">{paymentRef}</p>
                      </div>
                      <span className="text-base font-black text-[#0d9488]">₹{amount}</span>
                    </div>

                    <div className="text-xs">
                      <p className="font-bold text-slate-900">{appt.patientName}</p>
                      <p className="text-slate-500">
                        {appt.phone || '—'} · {formatDayLabel(appt.date, currentTime)} ({appt.date})
                      </p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        Paid: {formatPaidTimestamp(payment.paidAt)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            isOnline
                              ? 'bg-teal-50 text-[#0d9488] ring-1 ring-teal-200'
                              : 'bg-sky-50 text-[#0284c7] ring-1 ring-sky-200'
                          }`}
                        >
                          {isOnline ? 'UPI / Online' : 'Paid at Clinic'}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                          Paid{isCompleted ? ' · Completed' : ''}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setViewingReceipt(appt)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-3 py-1.5 text-xs font-bold text-white cursor-pointer"
                      >
                        <Printer className="h-3.5 w-3.5" />
                        <span>View / Print Receipt</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* Printable Payment Receipt Modal */}
      {viewingReceipt && (
        <PaymentReceiptModal
          appointment={viewingReceipt}
          doctor={doctor}
          currentTime={currentTime}
          onClose={() => setViewingReceipt(null)}
        />
      )}
    </div>
  );
}
