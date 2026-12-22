import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { KeyRound, Mail, Eye, EyeOff, CheckCircle2, X, ShieldCheck } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';

export default function ForgotPasswordModal({ visible, onClose, initialEmail = '' }) {
  const { forgotPassword, verifyOtp, resetPassword } = useAuth();

  const [step, setStep] = useState(1); // 1: Email, 2: OTP, 3: New Password, 4: Done
  const [email, setEmail] = useState(initialEmail);
  const [otp, setOtp] = useState('');
  const [demoOtp, setDemoOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setStep(1);
      setEmail(initialEmail || '');
      setOtp('');
      setDemoOtp('');
      setNewPassword('');
      setConfirmPassword('');
      setError('');
      setCountdown(0);
    }
  }, [visible, initialEmail]);

  useEffect(() => {
    if (countdown <= 0) return undefined;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  const handleSendOtp = async () => {
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) {
      setError('Please enter your registered email address.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const res = await forgotPassword(trimmed);
      setDemoOtp(res?.isDemoMode && res?.demoOtp ? res.demoOtp : '');
      setCountdown(60);
      setStep(2);
    } catch (err) {
      setError(err?.message || 'Unable to generate reset OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit numeric OTP.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await verifyOtp(email.trim().toLowerCase(), otp.trim());
      setStep(3);
    } catch (err) {
      setError(err?.message || 'Invalid or expired OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async () => {
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await resetPassword(email.trim().toLowerCase(), otp.trim(), newPassword);
      setStep(4);
    } catch (err) {
      setError(err?.message || 'Failed to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <KeyRound size={18} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.title}>Reset Password</Text>
                <Text style={styles.subtitle}>
                  {step === 1 && 'Step 1 of 3 · Verify email'}
                  {step === 2 && 'Step 2 of 3 · Enter 6-digit OTP'}
                  {step === 3 && 'Step 3 of 3 · Set new password'}
                  {step === 4 && 'Password updated'}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {!!error && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {step === 1 && (
            <View>
              <Text style={styles.label}>Registered Email Address</Text>
              <View style={styles.inputWrap}>
                <Mail size={16} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>
              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleSendOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Send Verification OTP</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {step === 2 && (
            <View>
              {!!demoOtp && (
                <View style={styles.demoBanner}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.demoTitle}>Demo / Dev Mode OTP</Text>
                    <Text style={styles.demoCode}>Code: {demoOtp}</Text>
                  </View>
                  <TouchableOpacity
                    style={styles.autoFillBtn}
                    onPress={() => setOtp(demoOtp)}
                  >
                    <Text style={styles.autoFillText}>Auto-fill</Text>
                  </TouchableOpacity>
                </View>
              )}

              <Text style={styles.label}>Enter 6-Digit OTP</Text>
              <TextInput
                style={styles.otpInput}
                value={otp}
                onChangeText={(v) => setOtp(v.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="123456"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="number-pad"
                maxLength={6}
              />

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleVerifyOtp}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Verify OTP</Text>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                disabled={countdown > 0 || loading}
                onPress={handleSendOtp}
                style={styles.resendBtn}
              >
                <Text style={[styles.resendText, countdown > 0 && { color: COLORS.textMuted }]}>
                  {countdown > 0 ? `Resend OTP in ${countdown}s` : 'Resend OTP'}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {step === 3 && (
            <View>
              <Text style={styles.label}>New Password</Text>
              <View style={styles.inputWrap}>
                <ShieldCheck size={16} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={newPassword}
                  onChangeText={setNewPassword}
                  placeholder="Min. 6 characters"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showPass}
                />
                <TouchableOpacity onPress={() => setShowPass((v) => !v)}>
                  {showPass ? (
                    <EyeOff size={18} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={18} color={COLORS.textMuted} />
                  )}
                </TouchableOpacity>
              </View>

              <Text style={styles.label}>Confirm New Password</Text>
              <View style={styles.inputWrap}>
                <ShieldCheck size={16} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  value={confirmPassword}
                  onChangeText={setConfirmPassword}
                  placeholder="Re-enter password"
                  placeholderTextColor={COLORS.textMuted}
                  secureTextEntry={!showConfirm}
                />
                <TouchableOpacity onPress={() => setShowConfirm((v) => !v)}>
                  {showConfirm ? (
                    <EyeOff size={18} color={COLORS.textMuted} />
                  ) : (
                    <Eye size={18} color={COLORS.textMuted} />
                  )}
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                style={styles.primaryBtn}
                onPress={handleResetPassword}
                disabled={loading}
              >
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryBtnText}>Update Password</Text>
                )}
              </TouchableOpacity>
            </View>
          )}

          {step === 4 && (
            <View style={styles.successBox}>
              <CheckCircle2 size={44} color={COLORS.success} />
              <Text style={styles.successTitle}>Password Reset Successful</Text>
              <Text style={styles.successBody}>
                You can now sign in with your new password across Patient, Doctor, or Hospital portals.
              </Text>
              <TouchableOpacity style={[styles.primaryBtn, { width: '100%' }]} onPress={onClose}>
                <Text style={styles.primaryBtnText}>Back to Sign In</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 22,
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
    marginBottom: 14,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.text,
  },
  otpInput: {
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    borderRadius: 12,
    paddingVertical: 12,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 8,
    textAlign: 'center',
    color: COLORS.text,
    backgroundColor: COLORS.bg,
    marginBottom: 14,
  },
  demoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.warningSoft,
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
  },
  demoTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.warning,
  },
  demoCode: {
    fontSize: 14,
    fontWeight: '800',
    color: COLORS.text,
  },
  autoFillBtn: {
    backgroundColor: COLORS.warning,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  autoFillText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  resendBtn: {
    marginTop: 12,
    alignItems: 'center',
  },
  resendText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.accent,
  },
  successBox: {
    alignItems: 'center',
    paddingVertical: 10,
    gap: 10,
  },
  successTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  successBody: {
    fontSize: 13,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
});
