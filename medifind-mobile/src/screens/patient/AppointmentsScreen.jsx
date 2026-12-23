import React, { useState, useMemo } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  ScrollView,
  StyleSheet,
  RefreshControl,
  Alert,
  Modal,
  ActivityIndicator,
} from 'react-native';
import {
  Search,
  Calendar,
  MapPin,
  Navigation,
  FileText,
  Receipt,
  CreditCard,
  CheckCircle2,
  XCircle,
  IndianRupee,
  Star,
  X,
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useDoctors } from '../../context/DoctorsContext';
import { useAppointments } from '../../context/AppointmentsContext';
import { reviewsApi } from '../../services/api';
import { filterAndSortAppointments } from '../../utils/appointmentFilters';
import { openDirectionsToClinic } from '../../utils/distance';
import PrescriptionModal from '../../components/PrescriptionModal';
import ReceiptModal from '../../components/ReceiptModal';
import PaymentCheckoutModal from '../../components/PaymentCheckoutModal';

const STATUS_TABS = [
  { id: 'all', label: 'All' },
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'completed', label: 'Completed' },
  { id: 'prescribed', label: 'Prescriptions' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function AppointmentsScreen() {
  const { currentUser } = useAuth();
  const { doctors, refreshDoctors } = useDoctors();
  const {
    appointments,
    loading,
    refreshAppointments,
    runQueueAction,
    cancelAppointment,
  } = useAppointments();

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [rxAppt, setRxAppt] = useState(null);
  const [receiptAppt, setReceiptAppt] = useState(null);
  const [payAppt, setPayAppt] = useState(null);
  const [rateAppt, setRateAppt] = useState(null);
  const [stars, setStars] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const openRateModal = (appt) => {
    setRateAppt(appt);
    setStars(appt.review?.rating || 5);
    setReviewComment(appt.review?.comment || '');
  };

  const handleSubmitRating = async () => {
    if (!rateAppt) return;
    setSubmittingReview(true);
    try {
      await reviewsApi.submit({
        appointmentId: rateAppt.id,
        rating: stars,
        comment: reviewComment.trim(),
      });
      await Promise.all([refreshAppointments(), refreshDoctors()]);
      setRateAppt(null);
      Alert.alert('Thank You!', 'Your doctor rating has been submitted.');
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to submit rating.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const filtered = useMemo(
    () =>
      filterAndSortAppointments(appointments, {
        statusFilter,
        searchQuery,
        searchMode: 'doctor',
        sortBy: 'date_desc',
      }),
    [appointments, statusFilter, searchQuery]
  );

  const handleCancel = (appt) => {
    Alert.alert(
      'Cancel Appointment?',
      `Cancel consultation with ${appt.doctorName} on ${appt.date}? Any online payment will be refunded.`,
      [
        { text: 'Keep', style: 'cancel' },
        {
          text: 'Cancel Visit',
          style: 'destructive',
          onPress: async () => {
            try {
              await cancelAppointment(appt.id);
            } catch (err) {
              Alert.alert('Error', err?.message || 'Unable to cancel.');
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>My Appointments & Prescriptions</Text>
        <Text style={styles.subtitle}>
          Manage bookings, live tokens, prescriptions & receipts
        </Text>

        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Filter by doctor name or specialty..."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setStatusFilter(tab.id)}
                style={[styles.tabChip, active && styles.tabChipActive]}
              >
                <Text style={[styles.tabText, active && { color: '#fff' }]}>
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refreshAppointments}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Calendar size={36} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No Appointments Here</Text>
            <Text style={styles.emptySub}>
              Book a consultation or join a walk-in queue from the Find Doctors tab.
            </Text>
          </View>
        }
        renderItem={({ item: appt }) => {
          const doctor = doctors.find((d) => d.id === appt.doctorId);
          const isPaid = appt.payment?.status === 'paid';
          const isRefunded = appt.payment?.status === 'refunded';
          const fee = appt.payment?.amount ?? appt.fee ?? 0;

          return (
            <View style={styles.card}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docName}>{appt.doctorName}</Text>
                  <Text style={styles.specSub}>
                    {appt.specialty} · {appt.clinicName || appt.clinic}
                  </Text>
                </View>
                {!!appt.tokenNumber && (
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenText}>{appt.tokenNumber}</Text>
                  </View>
                )}
              </View>

              <View style={styles.metaLine}>
                <View style={styles.badge}>
                  <Calendar size={12} color={COLORS.primaryDark} />
                  <Text style={styles.badgeText}>
                    {appt.date} · {appt.startTime || appt.time} ({appt.duration || 30}m)
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    appt.status === 'completed'
                      ? styles.bgGreen
                      : appt.status === 'cancelled'
                        ? styles.bgRed
                        : styles.bgSky,
                  ]}
                >
                  <Text style={styles.statusPillText}>{appt.status}</Text>
                </View>

                <View style={[styles.statusPill, isPaid ? styles.bgGreen : styles.bgAmber]}>
                  <IndianRupee size={10} color={COLORS.text} />
                  <Text style={styles.statusPillText}>
                    {fee} · {isPaid ? 'Paid' : isRefunded ? 'Refunded' : 'Pending'}
                  </Text>
                </View>
              </View>

              {!!appt.symptomNote && (
                <Text style={styles.noteText} numberOfLines={2}>
                  Symptoms: {appt.symptomNote}
                </Text>
              )}

              {/* Actions */}
              <View style={styles.actionsWrap}>
                {appt.status === 'upcoming' && appt.queueStatus === 'waiting' && (
                  <TouchableOpacity
                    style={styles.actionPrimary}
                    onPress={() => runQueueAction(appt.id, 'check-in')}
                  >
                    <CheckCircle2 size={14} color="#fff" />
                    <Text style={styles.actionPrimaryText}>Check In</Text>
                  </TouchableOpacity>
                )}

                {appt.status !== 'cancelled' && !isPaid && (
                  <TouchableOpacity
                    style={styles.actionAccent}
                    onPress={() => setPayAppt({ appt, doctor })}
                  >
                    <CreditCard size={14} color="#fff" />
                    <Text style={styles.actionPrimaryText}>Pay UPI</Text>
                  </TouchableOpacity>
                )}

                {appt.prescription && (
                  <TouchableOpacity
                    style={styles.actionOutline}
                    onPress={() => setRxAppt(appt)}
                  >
                    <FileText size={14} color={COLORS.primary} />
                    <Text style={styles.actionOutlineText}>Prescription</Text>
                  </TouchableOpacity>
                )}

                {appt.status === 'completed' && (
                  <TouchableOpacity
                    style={appt.review?.rating ? styles.actionRated : styles.actionRate}
                    onPress={() => openRateModal(appt)}
                  >
                    <Star
                      size={14}
                      color={appt.review?.rating ? '#b45309' : '#fff'}
                      fill={appt.review?.rating ? '#f59e0b' : '#fff'}
                    />
                    <Text
                      style={
                        appt.review?.rating
                          ? [styles.actionOutlineText, { color: '#b45309' }]
                          : styles.actionPrimaryText
                      }
                    >
                      {appt.review?.rating ? `Rated ${appt.review.rating}/5` : 'Rate Doctor'}
                    </Text>
                  </TouchableOpacity>
                )}

                {isPaid && (
                  <TouchableOpacity
                    style={styles.actionOutline}
                    onPress={() => setReceiptAppt(appt)}
                  >
                    <Receipt size={14} color={COLORS.accent} />
                    <Text style={[styles.actionOutlineText, { color: COLORS.accent }]}>
                      Receipt
                    </Text>
                  </TouchableOpacity>
                )}

                {doctor?.coordinates && (
                  <TouchableOpacity
                    style={styles.actionOutline}
                    onPress={() =>
                      openDirectionsToClinic(
                        doctor.coordinates,
                        appt.clinicName || appt.clinic,
                        currentUser?.location?.coordinates
                      )
                    }
                  >
                    <Navigation size={14} color={COLORS.textSecondary} />
                    <Text style={[styles.actionOutlineText, { color: COLORS.textSecondary }]}>
                      Directions
                    </Text>
                  </TouchableOpacity>
                )}

                {appt.status === 'upcoming' && (
                  <TouchableOpacity
                    style={[styles.actionOutline, { borderColor: '#fecaca' }]}
                    onPress={() => handleCancel(appt)}
                  >
                    <XCircle size={14} color={COLORS.danger} />
                    <Text style={[styles.actionOutlineText, { color: COLORS.danger }]}>
                      Cancel
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          );
        }}
      />

      <PrescriptionModal
        visible={Boolean(rxAppt)}
        onClose={() => setRxAppt(null)}
        appointment={rxAppt}
      />

      <ReceiptModal
        visible={Boolean(receiptAppt)}
        onClose={() => setReceiptAppt(null)}
        appointment={receiptAppt}
      />

      {payAppt && (
        <PaymentCheckoutModal
          visible={Boolean(payAppt)}
          onClose={() => setPayAppt(null)}
          doctor={
            payAppt.doctor || {
              id: payAppt.appt.doctorId,
              name: payAppt.appt.doctorName,
              clinicName: payAppt.appt.clinicName,
            }
          }
          amount={payAppt.appt.payment?.amount ?? payAppt.appt.fee}
          appointmentId={payAppt.appt.id}
          title="Pay Consultation Fee"
          onSuccess={() => Alert.alert('Payment Verified', 'Receipt is now available.')}
        />
      )}

      <Modal
        visible={Boolean(rateAppt)}
        animationType="fade"
        transparent
        onRequestClose={() => setRateAppt(null)}
      >
        <View style={styles.rateOverlay}>
          <View style={styles.rateCard}>
            <View style={styles.rateHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.rateTitle}>Rate Consultation</Text>
                <Text style={styles.rateSub}>{rateAppt?.doctorName}</Text>
              </View>
              <TouchableOpacity onPress={() => setRateAppt(null)}>
                <X size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>

            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((s) => (
                <TouchableOpacity key={s} onPress={() => setStars(s)} style={{ padding: 4 }}>
                  <Star
                    size={32}
                    color={s <= stars ? '#f59e0b' : COLORS.border}
                    fill={s <= stars ? '#f59e0b' : 'transparent'}
                  />
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={styles.rateInput}
              value={reviewComment}
              onChangeText={setReviewComment}
              placeholder="Write a review (optional)"
              multiline
            />

            <TouchableOpacity
              style={styles.rateSubmitBtn}
              onPress={handleSubmitRating}
              disabled={submittingReview}
            >
              {submittingReview ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.rateSubmitText}>Submit Rating ({stars}/5)</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  header: {
    backgroundColor: COLORS.card,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  title: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2, marginBottom: 10 },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text },
  tabChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 8,
  },
  tabChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  tabText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  listContent: { padding: 16, paddingBottom: 30 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 12,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  docName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  specSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  tokenBadge: {
    backgroundColor: COLORS.darkCard,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  tokenText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  metaLine: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  bgGreen: { backgroundColor: '#dcfce7' },
  bgRed: { backgroundColor: '#fee2e2' },
  bgSky: { backgroundColor: '#e0f2fe' },
  bgAmber: { backgroundColor: '#fef3c7' },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  noteText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  actionsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  actionPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionAccent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionPrimaryText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  actionOutline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  actionOutlineText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  emptyBox: { alignItems: 'center', paddingVertical: 50, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
  actionRate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#f59e0b',
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  actionRated: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#fef3c7',
    borderWidth: 1,
    borderColor: '#fde68a',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  rateOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  rateCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 18 },
  rateHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  rateTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  rateSub: { fontSize: 12, color: COLORS.textMuted },
  starRow: { flexDirection: 'row', justifyContent: 'center', gap: 6, marginBottom: 14 },
  rateInput: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    padding: 12,
    minHeight: 74,
    textAlignVertical: 'top',
    backgroundColor: COLORS.bg,
    marginBottom: 14,
    fontSize: 13,
    color: COLORS.text,
  },
  rateSubmitBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
  },
  rateSubmitText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
