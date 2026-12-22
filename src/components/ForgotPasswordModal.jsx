import React, { useState, useEffect } from 'react';
import {
  X,
  KeyRound,
  Mail,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
  Lock,
} from 'lucide-react';
import { authApi } from '../services/api';

const RESEND_COOLDOWN_SEC = 60;

export default function ForgotPasswordModal({
  isOpen,
  initialEmail = '',
  onClose,
  onResetSuccess,
}) {
  const [step, setStep] = useState(1); // 1: email, 2: otp, 3: new password, 4: success
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [demoOtpBanner, setDemoOtpBanner] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [resendSeconds, setResendSeconds] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [resetRole, setResetRole] = useState(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setEmail(initialEmail || '');
    setOtp('');
    setDemoOtpBanner('');
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResendSeconds(0);
    setError('');
    setIsSubmitting(false);
    setResetRole(null);
  }, [isOpen, initialEmail]);

  // 60-second Resend Code countdown timer
  useEffect(() => {
    if (!isOpen || resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isOpen, resendSeconds]);

  // Escape key close
  useEffect(() => {
    if (!isOpen) return;
    function onKeyDown(e) {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  // Auto-redirect back to Sign-In after success
  useEffect(() => {
    if (!isOpen || step !== 4) return;
    const timer = setTimeout(() => {
      onResetSuccess?.(email.trim().toLowerCase(), resetRole);
    }, 1800);
    return () => clearTimeout(timer);
  }, [isOpen, step, email, resetRole, onResetSuccess]);

  if (!isOpen) return null;

  const handleRequestOtp = async (e) => {
    e?.preventDefault?.();
    setError('');

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid registered email address.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await authApi.forgotPassword({ email: cleanEmail });
      setEmail(cleanEmail);
      setDemoOtpBanner(res.demoOtp ? String(res.demoOtp) : '');
      setResendSeconds(RESEND_COOLDOWN_SEC);
      setStep(2);
    } catch (err) {
      setError(err.message || 'Unable to send reset code. Please check your email.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit numeric verification code.');
      return;
    }

    try {
      setIsSubmitting(true);
      await authApi.verifyOtp({ email: email.trim().toLowerCase(), otp: cleanOtp });
      setStep(3);
    } catch (err) {
      setError(err.message || 'Invalid or expired verification code.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    setError('');

    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match. Please check both fields.');
      return;
    }

    try {
      setIsSubmitting(true);
      const res = await authApi.resetPassword({
        email: email.trim().toLowerCase(),
        otp: otp.trim(),
        newPassword,
      });
      setResetRole(res.role || null);
      setStep(4);
    } catch (err) {
      setError(err.message || 'Failed to reset password. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Forgot Password and OTP Verification"
    >
      <div
        className="relative w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-teal-50/85 via-white to-sky-50/75 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-xs">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Reset Your Password
              </h2>
              <p className="text-xs text-slate-500">
                Works for Patient, Doctor, and Hospital accounts
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            aria-label="Close password reset modal"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Stepper Indicator */}
        {step < 4 && (
          <div className="grid grid-cols-3 gap-1.5 border-b border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] font-bold">
            {[
              { id: 1, label: '1. Email' },
              { id: 2, label: '2. Verify OTP' },
              { id: 3, label: '3. New Password' },
            ].map((item) => (
              <div
                key={item.id}
                className={`rounded-lg px-2 py-1 text-center transition ${
                  step === item.id
                    ? 'bg-[#0d9488] text-white shadow-2xs'
                    : step > item.id
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'text-slate-400'
                }`}
              >
                {item.label}
              </div>
            ))}
          </div>
        )}

        <div className="p-5 sm:p-6">
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Step 1: Request OTP */}
          {step === 1 && (
            <form onSubmit={handleRequestOtp} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Enter the email address registered with your MediFind account. We&apos;ll send a
                6-digit OTP valid for 10 minutes.
              </p>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Mail className="h-3.5 w-3.5 text-slate-400" />
                  Registered Email Address *
                </label>
                <input
                  type="email"
                  autoFocus
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setError('');
                  }}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Sending Reset Code...</span>
                  </>
                ) : (
                  <>
                    <Mail className="h-4 w-4" />
                    <span>Send Reset Code</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Step 2: Verify 6-Digit OTP */}
          {step === 2 && (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Enter the 6-digit verification code sent to{' '}
                <strong className="text-slate-900">{email}</strong>.
              </p>

              {demoOtpBanner && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-bold text-amber-900">
                  <span>Demo Mode: Your OTP is {demoOtpBanner}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setOtp(demoOtpBanner);
                      setError('');
                    }}
                    className="shrink-0 rounded-lg bg-amber-200/80 px-2 py-1 text-[11px] font-extrabold text-amber-950 hover:bg-amber-300 cursor-pointer"
                  >
                    Auto-Fill
                  </button>
                </div>
              )}

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0d9488]" />
                  6-Digit Verification Code *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  autoFocus
                  value={otp}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(digits);
                    setError('');
                  }}
                  placeholder="• • • • • •"
                  className="w-full rounded-xl border border-slate-300 px-4 py-3 text-center font-mono text-2xl font-black tracking-[0.4em] text-slate-900 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => {
                    setStep(1);
                    setError('');
                  }}
                  className="font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Change Email
                </button>

                <button
                  type="button"
                  disabled={resendSeconds > 0 || isSubmitting}
                  onClick={handleRequestOtp}
                  className="inline-flex items-center gap-1 font-bold text-[#0284c7] hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>
                    {resendSeconds > 0
                      ? `Resend Code (${resendSeconds}s)`
                      : 'Resend Code'}
                  </span>
                </button>
              </div>

              <button
                type="submit"
                disabled={isSubmitting || otp.length < 6}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Verifying Code...</span>
                  </>
                ) : (
                  <>
                    <ShieldCheck className="h-4 w-4" />
                    <span>Verify Code</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Step 3: Set New Password */}
          {step === 3 && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <p className="text-xs leading-relaxed text-slate-600">
                Code verified for <strong className="text-slate-900">{email}</strong>. Create a
                new password (minimum 6 characters).
              </p>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  New Password *
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    autoFocus
                    value={newPassword}
                    onChange={(e) => {
                      setNewPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Minimum 6 characters"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showNewPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Lock className="h-3.5 w-3.5 text-slate-400" />
                  Confirm Password *
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      setError('');
                    }}
                    placeholder="Re-enter new password"
                    className="w-full rounded-xl border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute top-1/2 right-3 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Resetting Password...</span>
                  </>
                ) : (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>Reset Password</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Step 4: Success State */}
          {step === 4 && (
            <div className="py-4 text-center space-y-3">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                <CheckCircle2 className="h-8 w-8" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Password Reset Complete
              </h3>
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                Password reset successfully! You can now sign in with your new password.
              </p>
              <button
                type="button"
                onClick={() =>
                  onResetSuccess?.(email.trim().toLowerCase(), resetRole)
                }
                className="w-full rounded-xl bg-[#0d9488] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-teal-700 cursor-pointer"
              >
                Back to Sign In
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
