import React, { useState, useEffect } from 'react';
import {
  X,
  CreditCard,
  Smartphone,
  Landmark,
  ShieldCheck,
  CheckCircle,
  AlertCircle,
  IndianRupee,
  Loader2,
} from 'lucide-react';

const PAYMENT_TABS = [
  { id: 'upi', label: 'UPI ID', icon: Smartphone },
  { id: 'card', label: 'Credit / Debit Card', icon: CreditCard },
  { id: 'netbanking', label: 'Netbanking', icon: Landmark },
];

export default function DemoPaymentModal({
  isOpen,
  orderData,
  doctorName,
  clinicName,
  patientName,
  onSimulateSuccess,
  onSimulateFailure,
  onClose,
}) {
  const [activeTab, setActiveTab] = useState('upi');
  const [upiId, setUpiId] = useState('patient@okaxis');
  const [cardNumber, setCardNumber] = useState('4111 •••• •••• 1111');
  const [cardExpiry, setCardExpiry] = useState('12/29');
  const [cardCvv, setCardCvv] = useState('123');
  const [selectedBank, setSelectedBank] = useState('HDFC Bank');
  const [isProcessing, setIsProcessing] = useState(false);
  const [simError, setSimError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSimError('');
    setIsProcessing(false);

    function onKeyDown(e) {
      if (e.key === 'Escape' && !isProcessing) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isProcessing, onClose]);

  if (!isOpen || !orderData) return null;

  const amountRupees =
    orderData.amountInRupees ?? Math.round((Number(orderData.amount) || 0) / 100);

  const handleSuccessClick = async () => {
    setSimError('');
    setIsProcessing(true);
    try {
      const demoPaymentId = `pay_demo_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      await onSimulateSuccess({
        razorpayOrderId: orderData.orderId,
        razorpayPaymentId: demoPaymentId,
        razorpaySignature: 'demo_verified_signature',
      });
    } catch (err) {
      setSimError(err.message || 'Payment verification failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleFailClick = () => {
    setSimError('Simulated payment declined by issuer. No appointment or token was confirmed.');
    onSimulateFailure?.('Payment was declined. Please retry or choose Pay at Clinic.');
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/65 p-3 backdrop-blur-xs sm:p-5"
      onClick={() => {
        if (!isProcessing) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Simulated Razorpay Demo Checkout"
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Checkout Header */}
        <div className="bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-4 text-white">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                <ShieldCheck className="h-3 w-3" />
                Razorpay Demo Checkout
              </span>
              <h2 className="mt-1.5 text-base font-extrabold tracking-tight">
                {clinicName || 'MediFind Clinic'}
              </h2>
              <p className="text-xs text-teal-50">
                {doctorName} · Patient: {patientName}
              </p>
            </div>
            <button
              type="button"
              disabled={isProcessing}
              onClick={onClose}
              aria-label="Close payment modal"
              className="rounded-xl p-1.5 text-white/80 transition hover:bg-white/20 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-3 flex items-center justify-between rounded-2xl bg-slate-950/25 px-3.5 py-2.5">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-teal-100">
                Order ID: {orderData.orderId}
              </p>
              <p className="text-xs text-white/90">Total Payable</p>
            </div>
            <p className="flex items-center text-2xl font-black tracking-tight">
              <IndianRupee className="h-5 w-5" />
              <span>{amountRupees}</span>
            </p>
          </div>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Payment Method Tabs */}
          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-slate-100 p-1">
            {PAYMENT_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(tab.id);
                    setSimError('');
                  }}
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[11px] font-bold transition cursor-pointer ${
                    isSelected
                      ? 'bg-white text-[#0d9488] shadow-xs ring-1 ring-teal-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="truncate">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Method Inputs */}
          {activeTab === 'upi' && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="block text-xs font-bold text-slate-700">
                Enter Demo UPI ID
              </label>
              <input
                type="text"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="name@upi"
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none"
              />
              <p className="text-[11px] text-slate-500">
                Supports GPay, PhonePe, Paytm, and BHIM in live Razorpay mode.
              </p>
            </div>
          )}

          {activeTab === 'card' && (
            <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Demo Card Number
                </label>
                <input
                  type="text"
                  value={cardNumber}
                  onChange={(e) => setCardNumber(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    Expiry
                  </label>
                  <input
                    type="text"
                    value={cardExpiry}
                    onChange={(e) => setCardExpiry(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold text-slate-700">
                    CVV
                  </label>
                  <input
                    type="password"
                    value={cardCvv}
                    onChange={(e) => setCardCvv(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0d9488] focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'netbanking' && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="block text-xs font-bold text-slate-700">
                Select Bank
              </label>
              <select
                value={selectedBank}
                onChange={(e) => setSelectedBank(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:border-[#0d9488] focus:outline-none"
              >
                <option>HDFC Bank</option>
                <option>ICICI Bank</option>
                <option>State Bank of India</option>
                <option>Axis Bank</option>
                <option>Kotak Mahindra Bank</option>
              </select>
            </div>
          )}

          {simError && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{simError}</span>
            </div>
          )}

          {/* Simulation Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              disabled={isProcessing}
              onClick={handleSuccessClick}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-emerald-600 px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              {isProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Verifying Payment...</span>
                </>
              ) : (
                <>
                  <CheckCircle className="h-4 w-4" />
                  <span>Simulate Successful Payment (₹{amountRupees})</span>
                </>
              )}
            </button>

            <button
              type="button"
              disabled={isProcessing}
              onClick={handleFailClick}
              className="w-full rounded-xl border border-rose-200 bg-rose-50/70 px-4 py-2.5 text-xs font-bold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60 cursor-pointer"
            >
              Simulate Failed Payment
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
