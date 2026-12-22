import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  ScrollView,
} from 'react-native';
import { Users, Clock, Ticket, X, IndianRupee, CreditCard, Wallet } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentsContext';
import { queueApi } from '../../services/api';
import { calculateDurationFee, toDateKey } from '../../utils/availability';
import PaymentCheckoutModal from '../../components/PaymentCheckoutModal';

export default function WalkInModal({ visible, onClose, doctor }) {
  const { currentUser } = useAuth();
  const { joinWalkInQueue } = useAppointments();

  const [summary, setSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [duration, setDuration] = useState(15);
  const [patientName, setPatientName] = useState(currentUser?.name || '');
  const [patientPhone, setPatientPhone] = useState(currentUser?.phone || '');
  const [symptomNote, setSymptomNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('online');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showCheckout, setShowCheckout] = useState(false);

  useEffect(() => {
    if (!visible || !doctor?.id) return;
    setPatientName(currentUser?.name || '');
    setPatientPhone(currentUser?.phone || '');
    setSymptomNote('');
    setError('');
    setShowCheckout(false);

    let active = true;
    setLoadingSummary(true);
    queueApi
      .getDoctorSummary(doctor.id)
      .then((res) => {
        if (active) setSummary(res);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingSummary(false);
      });
    return () => {
      active = false;
    };
  }, [visible, doctor, currentUser]);

  if (!doctor) return null;

  const baseFee = Number(doctor.fee ?? doctor.consultationFee ?? 500);
  const totalFee = calculateDurationFee(baseFee, duration);
  const queueList = summary?.queue || [];
  const waitingCount = queueList.filter((q) =>
    ['waiting', 'checked-in', 'in-consultation'].includes(q.queueStatus)
  ).length;
  const estWait = waitingCount * 15;

  const bookingPayload = {
    doctorId: doctor.id,
    date: toDateKey(new Date()),
    duration,
    patientName: patientName.trim() || currentUser?.name,
    patientPhone: patientPhone.trim() || currentUser?.phone,
    symptomNote: symptomNote.trim(),
    isWalkIn: true,
  };

  const handleJoin = async () => {
    setError('');
    if (!patientName.trim()) {
      setError('Patient name is required.');
      return;
    }

    if (paymentMethod === 'online') {
      setShowCheckout(true);
      return;
    }

    setSubmitting(true);
    try {
      const res = await joinWalkInQueue(bookingPayload);
      Alert.alert(
        'Walk-In Token Issued!',
        `Your live token for ${doctor.name} is ${res?.tokenNumber || 'issued'}. Track it anytime from the Live Queue bell.`
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to join walk-in queue.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Modal visible={visible && !showCheckout} animationType="slide" transparent onRequestClose={onClose}>
        <View style={styles.overlay}>
          <View style={styles.sheet}>
            <View style={styles.header}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>Join Walk-In Queue</Text>
                <Text style={styles.subtitle}>
                  {doctor.name} · {doctor.clinicName || doctor.clinic}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {/* Live Queue Metrics */}
              <View style={styles.statsRow}>
                <View style={styles.statCard}>
                  <Users size={16} color={COLORS.primary} />
                  <Text style={styles.statVal}>{loadingSummary ? '...' : waitingCount}</Text>
                  <Text style={styles.statLbl}>In Queue</Text>
                </View>
                <View style={styles.statCard}>
                  <Clock size={16} color={COLORS.accent} />
                  <Text style={styles.statVal}>{loadingSummary ? '...' : `~${estWait}m`}</Text>
                  <Text style={styles.statLbl}>Est. Wait</Text>
                </View>
                <View style={styles.statCard}>
                  <Ticket size={16} color={COLORS.warning} />
                  <Text style={styles.statVal}>{summary?.nextToken || 'T-01'}</Text>
                  <Text style={styles.statLbl}>Next Token</Text>
                </View>
              </View>

              {!!error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              <Text style={styles.label}>Consultation Length</Text>
              <View style={styles.durRow}>
                {[15, 30].map((d) => {
                  const active = duration === d;
                  return (
                    <TouchableOpacity
                      key={d}
                      onPress={() => setDuration(d)}
                      style={[styles.durBtn, active && styles.durBtnActive]}
                    >
                      <Text style={[styles.durText, active && { color: '#fff' }]}>
                        {d} mins · ₹{calculateDurationFee(baseFee, d)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.label}>Patient Name</Text>
              <TextInput
                style={styles.input}
                value={patientName}
                onChangeText={setPatientName}
                placeholder="Your full name"
              />

              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={patientPhone}
                onChangeText={setPatientPhone}
                placeholder="+91 98765 43210"
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>Symptoms / Reason</Text>
              <TextInput
                style={[styles.input, { minHeight: 58, textAlignVertical: 'top' }]}
                value={symptomNote}
                onChangeText={setSymptomNote}
                placeholder="Brief walk-in concern (optional)"
                multiline
              />

              <Text style={styles.label}>Payment Mode</Text>
              <View style={styles.payRow}>
                <TouchableOpacity
                  onPress={() => setPaymentMethod('online')}
                  style={[styles.payCard, paymentMethod === 'online' && styles.payCardActive]}
                >
                  <CreditCard
                    size={16}
                    color={paymentMethod === 'online' ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text style={styles.payTitle}>Pay via UPI / Online</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setPaymentMethod('pay-at-clinic')}
                  style={[styles.payCard, paymentMethod === 'pay-at-clinic' && styles.payCardActive]}
                >
                  <Wallet
                    size={16}
                    color={paymentMethod === 'pay-at-clinic' ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text style={styles.payTitle}>Pay at Clinic</Text>
                </TouchableOpacity>
              </View>

              <View style={styles.footer}>
                <View>
                  <Text style={styles.feeLbl}>Walk-In Fee</Text>
                  <View style={styles.feeRow}>
                    <IndianRupee size={16} color={COLORS.text} />
                    <Text style={styles.feeVal}>{totalFee}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={styles.ctaBtn}
                  onPress={handleJoin}
                  disabled={submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.ctaText}>
                      {paymentMethod === 'online' ? 'Pay & Get Token' : 'Get Walk-In Token'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      <PaymentCheckoutModal
        visible={showCheckout}
        onClose={() => setShowCheckout(false)}
        doctor={doctor}
        amount={totalFee}
        bookingPayload={bookingPayload}
        title="Pay & Join Walk-In Queue"
        onSuccess={(appt) => {
          Alert.alert(
            'Joined Walk-In Queue!',
            `Payment complete! Your token for ${doctor.name} is ${appt?.tokenNumber || 'issued'}.`
          );
          onClose();
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: COLORS.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 18,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  statsRow: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    gap: 3,
  },
  statVal: { fontSize: 18, fontWeight: '900', color: COLORS.text },
  statLbl: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  durRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  durBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  durBtnActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  durText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.bg,
    marginBottom: 12,
  },
  payRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  payCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  payCardActive: { borderColor: COLORS.primary, backgroundColor: COLORS.primarySoft },
  payTitle: { fontSize: 12, fontWeight: '700', color: COLORS.text, flex: 1 },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  feeLbl: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  feeRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  feeVal: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  ctaBtn: {
    backgroundColor: COLORS.accent,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 14,
  },
  ctaText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
