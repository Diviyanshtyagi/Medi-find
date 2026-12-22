import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Calendar, Clock, IndianRupee, X, CreditCard, Wallet } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentsContext';
import {
  getNextSevenDays,
  getDoctorSlotsForDate,
  calculateDurationFee,
  formatTimeRange,
  toDateKey,
} from '../../utils/availability';
import PaymentCheckoutModal from '../../components/PaymentCheckoutModal';

export default function BookingModal({ visible, onClose, doctor }) {
  const { currentUser } = useAuth();
  const { appointments, bookAppointment } = useAppointments();

  const days = useMemo(() => getNextSevenDays(new Date()), []);
  const durations = doctor?.supportedDurations?.length
    ? doctor.supportedDurations
    : [15, 30, 45, 60];

  const [selectedDate, setSelectedDate] = useState(() => days[0]?.dateKey || toDateKey(new Date()));
  const [duration, setDuration] = useState(durations[0] || 30);
  const [selectedSlot, setSelectedSlot] = useState('');
  const [patientName, setPatientName] = useState(currentUser?.name || '');
  const [patientPhone, setPatientPhone] = useState(currentUser?.phone || '');
  const [symptomNote, setSymptomNote] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('online'); // 'online' | 'pay-at-clinic'
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [showCheckout, setShowCheckout] = useState(false);
  const [pendingPayload, setPendingPayload] = useState(null);

  useEffect(() => {
    if (visible && doctor) {
      setSelectedDate(days[0]?.dateKey || toDateKey(new Date()));
      setDuration(doctor.supportedDurations?.includes(30) ? 30 : doctor.supportedDurations?.[0] || 30);
      setPatientName(currentUser?.name || '');
      setPatientPhone(currentUser?.phone || '');
      setSymptomNote('');
      setError('');
      setShowCheckout(false);
    }
  }, [visible, doctor, currentUser, days]);

  const slotResult = useMemo(() => {
    if (!doctor) return { slots: [] };
    return getDoctorSlotsForDate(doctor, selectedDate, appointments, new Date(), duration);
  }, [doctor, selectedDate, appointments, duration]);

  const availableSlots = useMemo(
    () => (slotResult?.slots || []).filter((s) => s.available),
    [slotResult]
  );

  useEffect(() => {
    if (availableSlots.length > 0) {
      const stillValid = availableSlots.some((s) => s.time === selectedSlot);
      if (!stillValid) setSelectedSlot(availableSlots[0].time);
    } else {
      setSelectedSlot('');
    }
  }, [availableSlots, selectedSlot]);

  if (!doctor) return null;

  const baseFee = Number(doctor.fee ?? doctor.consultationFee ?? 500);
  const totalFee = calculateDurationFee(baseFee, duration);

  const handleConfirm = async () => {
    setError('');
    if (!selectedSlot) {
      setError('Please pick an available time slot.');
      return;
    }
    if (!patientName.trim()) {
      setError('Patient name is required.');
      return;
    }

    const payload = {
      doctorId: doctor.id,
      date: selectedDate,
      startTime: selectedSlot,
      duration,
      patientName: patientName.trim(),
      patientPhone: patientPhone.trim(),
      symptomNote: symptomNote.trim(),
    };

    if (paymentMethod === 'online') {
      setPendingPayload(payload);
      setShowCheckout(true);
      return;
    }

    setSubmitting(true);
    try {
      const appt = await bookAppointment(payload);
      Alert.alert(
        'Appointment Confirmed',
        `Booked with ${doctor.name} on ${selectedDate} at ${selectedSlot}.${
          appt?.tokenNumber ? ` Queue Token: ${appt.tokenNumber}.` : ''
        }`
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Booking failed.');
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
                <Text style={styles.title}>Book Appointment</Text>
                <Text style={styles.subtitle}>
                  {doctor.name} · {doctor.clinicName || doctor.clinic}
                </Text>
              </View>
              <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
                <X size={18} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              {!!error && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{error}</Text>
                </View>
              )}

              {/* Day Picker */}
              <Text style={styles.label}>Select Date</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.hScroll}>
                {days.map((d) => {
                  const active = d.dateKey === selectedDate;
                  return (
                    <TouchableOpacity
                      key={d.dateKey}
                      onPress={() => setSelectedDate(d.dateKey)}
                      style={[styles.dayCard, active && styles.dayCardActive]}
                    >
                      <Text style={[styles.dayLabel, active && styles.activeText]}>
                        {d.isToday ? 'Today' : d.weekdayShort}
                      </Text>
                      <Text style={[styles.dayNum, active && styles.activeText]}>{d.dayNum}</Text>
                      <Text style={[styles.dayMon, active && styles.activeText]}>{d.monthShort}</Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              {/* Duration */}
              <Text style={styles.label}>Consultation Duration</Text>
              <View style={styles.pillRow}>
                {durations.map((dur) => {
                  const active = dur === duration;
                  return (
                    <TouchableOpacity
                      key={dur}
                      onPress={() => setDuration(dur)}
                      style={[styles.pill, active && styles.pillActive]}
                    >
                      <Clock size={12} color={active ? '#fff' : COLORS.textSecondary} />
                      <Text style={[styles.pillText, active && { color: '#fff' }]}>{dur} min</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Time Slots */}
              <Text style={styles.label}>Available Time Slots</Text>
              {availableSlots.length === 0 ? (
                <View style={styles.noSlots}>
                  <Calendar size={16} color={COLORS.textMuted} />
                  <Text style={styles.noSlotsText}>
                    No {duration}-min slots open on this day. Try another date or Join Walk-In Queue.
                  </Text>
                </View>
              ) : (
                <View style={styles.slotsGrid}>
                  {availableSlots.map((slot) => {
                    const active = slot.time === selectedSlot;
                    return (
                      <TouchableOpacity
                        key={slot.time}
                        onPress={() => setSelectedSlot(slot.time)}
                        style={[styles.slotChip, active && styles.slotChipActive]}
                      >
                        <Text style={[styles.slotText, active && { color: '#fff' }]}>
                          {slot.time}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              {!!selectedSlot && (
                <Text style={styles.rangeHint}>
                  Slot window: {formatTimeRange(selectedSlot, duration)}
                </Text>
              )}

              {/* Patient Info */}
              <Text style={styles.label}>Patient Name</Text>
              <TextInput
                style={styles.input}
                value={patientName}
                onChangeText={setPatientName}
                placeholder="Full Name"
              />

              <Text style={styles.label}>Phone Number</Text>
              <TextInput
                style={styles.input}
                value={patientPhone}
                onChangeText={setPatientPhone}
                placeholder="+91 98765 43210"
                keyboardType="phone-pad"
              />

              <Text style={styles.label}>Symptoms / Reason for Visit</Text>
              <TextInput
                style={[styles.input, { minHeight: 62, textAlignVertical: 'top' }]}
                value={symptomNote}
                onChangeText={setSymptomNote}
                placeholder="Describe symptoms briefly (optional)"
                multiline
              />

              {/* Payment Method */}
              <Text style={styles.label}>Payment Option</Text>
              <View style={styles.payMethodRow}>
                <TouchableOpacity
                  onPress={() => setPaymentMethod('online')}
                  style={[styles.payCard, paymentMethod === 'online' && styles.payCardActive]}
                >
                  <CreditCard
                    size={16}
                    color={paymentMethod === 'online' ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text style={styles.payCardTitle}>Pay via UPI / Online</Text>
                  <Text style={styles.payCardSub}>Instant confirmation</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => setPaymentMethod('pay-at-clinic')}
                  style={[styles.payCard, paymentMethod === 'pay-at-clinic' && styles.payCardActive]}
                >
                  <Wallet
                    size={16}
                    color={paymentMethod === 'pay-at-clinic' ? COLORS.primary : COLORS.textMuted}
                  />
                  <Text style={styles.payCardTitle}>Pay at Clinic</Text>
                  <Text style={styles.payCardSub}>Cash / Desk UPI</Text>
                </TouchableOpacity>
              </View>

              {/* Fee Summary + CTA */}
              <View style={styles.footerBar}>
                <View>
                  <Text style={styles.totalLabel}>Total Fee ({duration}m)</Text>
                  <View style={styles.totalAmtRow}>
                    <IndianRupee size={16} color={COLORS.text} />
                    <Text style={styles.totalAmt}>{totalFee}</Text>
                  </View>
                </View>

                <TouchableOpacity
                  style={[styles.confirmBtn, (!selectedSlot || submitting) && { opacity: 0.55 }]}
                  onPress={handleConfirm}
                  disabled={!selectedSlot || submitting}
                >
                  {submitting ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.confirmBtnText}>
                      {paymentMethod === 'online' ? 'Proceed to UPI Pay' : 'Confirm Booking'}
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
        bookingPayload={pendingPayload}
        title="Pay & Confirm Appointment"
        onSuccess={(appt) => {
          Alert.alert(
            'Payment Successful!',
            `Confirmed with ${doctor.name} for ${selectedDate} at ${selectedSlot}.${
              appt?.tokenNumber ? ` Queue Token: ${appt.tokenNumber}.` : ''
            }`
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
    maxHeight: '92%',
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
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { color: COLORS.danger, fontSize: 12, fontWeight: '600' },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    marginBottom: 8,
    marginTop: 4,
  },
  hScroll: { marginBottom: 14 },
  dayCard: {
    width: 64,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    marginRight: 8,
  },
  dayCardActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  dayLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  dayNum: { fontSize: 17, fontWeight: '900', color: COLORS.text, marginVertical: 2 },
  dayMon: { fontSize: 10, color: COLORS.textMuted },
  activeText: { color: '#ffffff' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  noSlots: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  noSlotsText: { flex: 1, fontSize: 12, color: COLORS.textMuted },
  slotsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  slotChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  slotChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  slotText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  rangeHint: { fontSize: 11, color: COLORS.primaryDark, fontWeight: '600', marginBottom: 12 },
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
  payMethodRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  payCard: {
    flex: 1,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    gap: 3,
  },
  payCardActive: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.primarySoft,
  },
  payCardTitle: { fontSize: 13, fontWeight: '700', color: COLORS.text, marginTop: 4 },
  payCardSub: { fontSize: 11, color: COLORS.textMuted },
  footerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    marginBottom: 8,
  },
  totalLabel: { fontSize: 11, color: COLORS.textMuted, fontWeight: '600' },
  totalAmtRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  totalAmt: { fontSize: 22, fontWeight: '900', color: COLORS.text },
  confirmBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingVertical: 14,
    borderRadius: 14,
  },
  confirmBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
