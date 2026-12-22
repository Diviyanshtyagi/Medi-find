import React from 'react';
import { CheckCircle, Clock, RotateCcw, AlertCircle, IndianRupee } from 'lucide-react';

export default function PaymentBadge({ payment, fee }) {
  const amount = Number(payment?.amount ?? fee ?? 0);
  const status = payment?.status || 'pending';

  if (status === 'paid') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800 ring-1 ring-emerald-200">
        <CheckCircle className="h-3 w-3 shrink-0" />
        <span>Paid • ₹{amount}</span>
      </span>
    );
  }

  if (status === 'refunded') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-bold text-[#0284c7] ring-1 ring-sky-200">
        <RotateCcw className="h-3 w-3 shrink-0" />
        <span>Refunded • ₹{amount}</span>
      </span>
    );
  }

  if (status === 'failed') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200">
        <AlertCircle className="h-3 w-3 shrink-0" />
        <span>Payment Failed</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-amber-200">
      <Clock className="h-3 w-3 shrink-0" />
      <span>Pay at Clinic • ₹{amount}</span>
    </span>
  );
}

export function FeeBreakdownBox({ baseFee, duration, totalPayable }) {
  const durationDiff = totalPayable - baseFee;
  return (
    <div className="rounded-2xl border border-slate-200 bg-slate-50/90 p-3.5 text-xs">
      <p className="mb-2 flex items-center gap-1.5 font-bold uppercase tracking-wider text-slate-500 text-[11px]">
        <IndianRupee className="h-3.5 w-3.5 text-[#0d9488]" />
        <span>Fee Breakdown</span>
      </p>
      <div className="space-y-1.5 text-slate-600">
        <div className="flex items-center justify-between">
          <span>Base Consultation Fee (30 min)</span>
          <span className="font-semibold text-slate-800">₹{baseFee}</span>
        </div>
        {duration !== 30 && (
          <div className="flex items-center justify-between">
            <span>Duration Adjustment ({duration} min)</span>
            <span className="font-semibold text-slate-800">
              {durationDiff >= 0 ? `+₹${durationDiff}` : `-₹${Math.abs(durationDiff)}`}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between">
          <span>Platform / Convenience Fee</span>
          <span className="font-semibold text-emerald-700">₹0</span>
        </div>
        <div className="flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-extrabold text-slate-900">
          <span>Total Payable</span>
          <span className="text-[#0d9488]">₹{totalPayable}</span>
        </div>
      </div>
    </div>
  );
}
