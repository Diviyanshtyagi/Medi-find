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
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useDoctors } from '../../context/DoctorsContext';
import { useAppointments } from '../../context/AppointmentsContext';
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
  const { doctors } = useDoctors();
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
});
