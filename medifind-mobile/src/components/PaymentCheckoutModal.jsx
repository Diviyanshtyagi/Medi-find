import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Linking,
  ScrollView,
} from 'react-native';
import {
  ShieldCheck,
  Smartphone,
  CheckCircle2,
  X,
  IndianRupee,
  AlertCircle,
  Sparkles,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { useAppointments } from '../context/AppointmentsContext';

const UPI_APPS = [
  { id: 'gpay', label: 'Google Pay', scheme: 'tez://upi/pay', color: '#1a73e8' },
  { id: 'phonepe', label: 'PhonePe', scheme: 'phonepe://pay', color: '#5f259f' },
  { id: 'paytm', label: 'Paytm', scheme: 'paytmmp://pay', color: '#00baf2' },
  { id: 'generic', label: 'Any UPI App', scheme: 'upi://pay', color: COLORS.primary },
];

export default function PaymentCheckoutModal({
  visible,
  onClose,
  doctor,
  amount,
  appointmentId = null,
  bookingPayload = null,
  title = 'Complete Consultation Payment',
  onSuccess,
}) {
  const { createPaymentOrder, verifyPayment } = useAppointments();

  const [order, setOrder] = useState(null);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [upiLaunchNote, setUpiLaunchNote] = useState('');
  const [error, setError] = useState('');

  const upiId = doctor?.upiId || 'medifind.clinic@okaxis';
  const payeeName = doctor?.clinicName || doctor?.clinic || doctor?.name || 'MediFind Clinic';

  useEffect(() => {
    if (!visible) {
      setOrder(null);
      setUpiLaunchNote('');
      setError('');
      return;
    }

    let active = true;
    (async () => {
      setCreatingOrder(true);
      setError('');
      try {
        const orderPayload = appointmentId
          ? { appointmentId }
          : {
              doctorId: bookingPayload?.doctorId || doctor?.id,
              date: bookingPayload?.date,
              startTime: bookingPayload?.startTime,
              duration: bookingPayload?.duration || 30,
              isWalkIn: Boolean(bookingPayload?.isWalkIn),
            };
        const created = await createPaymentOrder(orderPayload);
        if (active) setOrder(created);
      } catch (err) {
        if (active) setError(err?.message || 'Could not initialize payment order.');
      } finally {
        if (active) setCreatingOrder(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [visible, appointmentId, bookingPayload, doctor?.id, createPaymentOrder]);

  const buildUpiUrl = (schemeBase) => {
    const amt = Number(order?.amountInRupees || amount || 0).toFixed(2);
    const note = encodeURIComponent(`MediFind-${order?.orderId || 'Consult'}`);
    const pn = encodeURIComponent(payeeName);
    const pa = encodeURIComponent(upiId);
    const tr = encodeURIComponent(order?.orderId || `MF${Date.now()}`);
    return `${schemeBase}?pa=${pa}&pn=${pn}&tr=${tr}&tn=${note}&am=${amt}&cu=INR`;
  };

  const handleOpenUpiApp = async (app) => {
    setError('');
    setUpiLaunchNote('');
    const primaryUrl = buildUpiUrl(app.scheme);
    const fallbackUrl = buildUpiUrl('upi://pay');

    try {
      const canPrimary = await Linking.canOpenURL(primaryUrl).catch(() => false);
      if (canPrimary) {
        await Linking.openURL(primaryUrl);
        setUpiLaunchNote(
          `Opened ${app.label}. After completing payment in your UPI app, tap "Confirm Payment Completed" below.`
        );
        return;
      }

      if (app.scheme !== 'upi://pay') {
        const canGeneric = await Linking.canOpenURL(fallbackUrl).catch(() => false);
        if (canGeneric) {
          await Linking.openURL(fallbackUrl);
          setUpiLaunchNote(
            'Opened device UPI chooser. After completing payment, tap "Confirm Payment Completed" below.'
          );
          return;
        }
      }

      setUpiLaunchNote(
        `${app.label} is not installed on this device/emulator. Use "Confirm Demo Payment" below to complete testing.`
      );
    } catch {
      setUpiLaunchNote(
        'Unable to open external UPI app here. Tap "Confirm Demo Payment" below to verify in test mode.'
      );
    }
  };

  const handleConfirmPayment = async () => {
    if (!order?.orderId) {
      setError('Payment order not ready yet.');
      return;
    }
    setError('');
    setVerifying(true);
    try {
      const paymentId = `pay_mobile_${Date.now()}`;
      const resultAppt = await verifyPayment({
        ...(appointmentId ? { appointmentId } : { bookingPayload }),
        razorpayOrderId: order.orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: 'demo_verified_signature',
      });
      onSuccess?.(resultAppt);
      onClose();
    } catch (err) {
      setError(err?.message || 'Payment verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.subtitle}>
                {doctor?.name} · {payeeName}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Fee Breakdown */}
            <View style={styles.amountCard}>
              <View>
                <Text style={styles.amountLabel}>Consultation Fee</Text>
                <Text style={styles.upiTarget}>Clinic UPI: {upiId}</Text>
              </View>
              <View style={styles.amountBadge}>
                <IndianRupee size={18} color={COLORS.primaryDark} />
                <Text style={styles.amountValue}>
                  {order?.amountInRupees ?? amount ?? 0}
                </Text>
              </View>
            </View>

            {order?.isDemoMode && (
              <View style={styles.demoInfo}>
                <Sparkles size={15} color={COLORS.accent} />
                <Text style={styles.demoInfoText}>
                  Demo Payment Mode active (Order: {order.orderId}). Launch any installed UPI app or confirm instantly below.
                </Text>
              </View>
            )}

            {creatingOrder && (
              <View style={styles.loadingRow}>
                <ActivityIndicator color={COLORS.primary} />
                <Text style={styles.loadingText}>Creating secure Razorpay / UPI order...</Text>
              </View>
            )}

            {!!error && (
              <View style={styles.errorBox}>
                <AlertCircle size={15} color={COLORS.danger} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {!!upiLaunchNote && (
              <View style={styles.noteBox}>
                <Text style={styles.noteText}>{upiLaunchNote}</Text>
              </View>
            )}

            {/* Native UPI Deep Link Apps */}
            <Text style={styles.sectionLabel}>Pay Directly via UPI App</Text>
            <View style={styles.upiGrid}>
              {UPI_APPS.map((app) => (
                <TouchableOpacity
                  key={app.id}
                  style={styles.upiBtn}
                  onPress={() => handleOpenUpiApp(app)}
                  disabled={creatingOrder || !order}
                  activeOpacity={0.85}
                >
                  <View style={[styles.upiDot, { backgroundColor: app.color }]}>
                    <Smartphone size={14} color="#fff" />
                  </View>
                  <Text style={styles.upiBtnText}>{app.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                (creatingOrder || verifying || !order) && { opacity: 0.6 },
              ]}
              onPress={handleConfirmPayment}
              disabled={creatingOrder || verifying || !order}
              activeOpacity={0.85}
            >
              {verifying ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <>
                  <CheckCircle2 size={18} color="#ffffff" />
                  <Text style={styles.confirmBtnText}>
                    {order?.isDemoMode
                      ? 'Confirm UPI / Demo Payment'
                      : 'Confirm Payment Completed'}
                  </Text>
                </>
              )}
            </TouchableOpacity>

            <View style={styles.trustRow}>
              <ShieldCheck size={14} color={COLORS.success} />
              <Text style={styles.trustText}>
                Verified & synced with clinic reception in real time
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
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
    padding: 20,
    maxHeight: '85%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  amountCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#99f6e4',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
  },
  amountLabel: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  upiTarget: { fontSize: 11, color: COLORS.textSecondary, marginTop: 3 },
  amountBadge: { flexDirection: 'row', alignItems: 'center' },
  amountValue: { fontSize: 26, fontWeight: '900', color: COLORS.primaryDark },
  demoInfo: {
    flexDirection: 'row',
    gap: 8,
    backgroundColor: COLORS.accentLight,
    borderRadius: 12,
    padding: 11,
    marginBottom: 14,
  },
  demoInfoText: { flex: 1, fontSize: 12, color: '#0369a1', fontWeight: '600' },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  loadingText: { fontSize: 13, color: COLORS.textSecondary },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: { flex: 1, fontSize: 12, color: COLORS.danger, fontWeight: '600' },
  noteBox: {
    backgroundColor: COLORS.warningSoft,
    borderColor: '#fde68a',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  noteText: { fontSize: 12, color: '#92400e', fontWeight: '600' },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  upiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 18,
  },
  upiBtn: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  upiDot: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  upiBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  confirmBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
  },
  confirmBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 12,
    marginBottom: 6,
  },
  trustText: { fontSize: 11, color: COLORS.textMuted },
});
