import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Receipt, CheckCircle2, X, IndianRupee } from 'lucide-react-native';
import { COLORS } from '../theme/colors';

export default function ReceiptModal({ visible, onClose, appointment }) {
  if (!appointment) return null;
  const p = appointment.payment || {};
  const amount = p.amount ?? appointment.fee ?? 0;
  const status = p.status || 'pending';
  const methodLabel = p.method === 'online' ? 'Online UPI / Razorpay' : 'Pay at Clinic';

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <Receipt size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.title}>Payment Receipt</Text>
                <Text style={styles.subtitle}>MediFind Healthcare</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <View style={styles.amountHero}>
            <View style={styles.statusPill}>
              <CheckCircle2
                size={14}
                color={status === 'paid' ? COLORS.success : COLORS.warning}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: status === 'paid' ? COLORS.success : COLORS.warning },
                ]}
              >
                {status.toUpperCase()}
              </Text>
            </View>
            <View style={styles.amountRow}>
              <IndianRupee size={22} color={COLORS.text} />
              <Text style={styles.amountVal}>{amount}</Text>
            </View>
            <Text style={styles.methodText}>{methodLabel}</Text>
          </View>

          <View style={styles.rows}>
            <Row label="Patient" value={appointment.patientName} />
            <Row label="Doctor" value={`${appointment.doctorName} (${appointment.specialty})`} />
            <Row label="Clinic" value={appointment.clinicName || appointment.clinic || '-'} />
            <Row
              label="Visit Slot"
              value={`${appointment.date} at ${appointment.startTime || appointment.time || '-'}`}
            />
            {!!appointment.tokenNumber && <Row label="Queue Token" value={appointment.tokenNumber} />}
            {!!p.razorpayPaymentId && <Row label="Payment ID" value={p.razorpayPaymentId} />}
            {!!p.razorpayOrderId && <Row label="Order ID" value={p.razorpayOrderId} />}
            {!!p.utrNumber && <Row label="UPI UTR" value={p.utrNumber} />}
            {!!p.paidAt && (
              <Row label="Paid On" value={new Date(p.paidAt).toLocaleString()} />
            )}
          </View>

          <TouchableOpacity style={styles.doneBtn} onPress={onClose}>
            <Text style={styles.doneBtnText}>Close Receipt</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  card: { backgroundColor: COLORS.card, borderRadius: 22, padding: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 11, color: COLORS.textMuted },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  amountHero: {
    backgroundColor: COLORS.bg,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 16,
    alignItems: 'center',
    marginBottom: 14,
  },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 6 },
  statusText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.6 },
  amountRow: { flexDirection: 'row', alignItems: 'center' },
  amountVal: { fontSize: 30, fontWeight: '900', color: COLORS.text },
  methodText: { fontSize: 12, color: COLORS.textMuted, marginTop: 4 },
  rows: { gap: 8, marginBottom: 16 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  rowLabel: { fontSize: 12, color: COLORS.textMuted },
  rowValue: { fontSize: 12, fontWeight: '700', color: COLORS.text, flex: 1, textAlign: 'right' },
  doneBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  doneBtnText: { color: '#fff', fontWeight: '800', fontSize: 14 },
});
