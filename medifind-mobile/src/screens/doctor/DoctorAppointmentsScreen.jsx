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
  CheckCircle2,
  FilePlus2,
  IndianRupee,
  XCircle,
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAppointments } from '../../context/AppointmentsContext';
import { filterAndSortAppointments } from '../../utils/appointmentFilters';
import WritePrescriptionModal from './WritePrescriptionModal';

const STATUS_FILTERS = ['all', 'upcoming', 'completed', 'prescribed', 'cancelled'];
const DATE_PRESETS = [
  { id: 'all', label: 'All Dates' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
  { id: 'yesterday', label: 'Yesterday' },
];

export default function DoctorAppointmentsScreen() {
  const {
    appointments,
    loading,
    refreshAppointments,
    markCompleted,
    cancelAppointment,
    markAppointmentPaid,
  } = useAppointments();

  const [statusFilter, setStatusFilter] = useState('all');
  const [datePreset, setDatePreset] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [rxAppt, setRxAppt] = useState(null);

  const filtered = useMemo(
    () =>
      filterAndSortAppointments(appointments, {
        statusFilter,
        datePreset,
        searchQuery,
        searchMode: 'patient',
        sortBy: 'date_desc',
      }),
    [appointments, statusFilter, datePreset, searchQuery]
  );

  const handleMarkPaid = async (appt) => {
    try {
      await markAppointmentPaid(appt.id);
      Alert.alert('Marked as Paid', `${appt.patientName}'s receipt is now in your Receipts tab.`);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to mark payment as collected.');
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Patient Appointments</Text>

        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholder="Search patient name..."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {DATE_PRESETS.map((dp) => {
            const active = datePreset === dp.id;
            return (
              <TouchableOpacity
                key={dp.id}
                onPress={() => setDatePreset(dp.id)}
                style={[styles.chip, active && styles.chipAccent]}
              >
                <Text style={[styles.chipText, active && { color: '#fff' }]}>{dp.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          {STATUS_FILTERS.map((st) => {
            const active = statusFilter === st;
            return (
              <TouchableOpacity
                key={st}
                onPress={() => setStatusFilter(st)}
                style={[styles.chip, active && styles.chipPrimary]}
              >
                <Text style={[styles.chipText, active && { color: '#fff' }]}>
                  {st.charAt(0).toUpperCase() + st.slice(1)}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filtered}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={refreshAppointments}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Calendar size={34} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No Appointments Found</Text>
          </View>
        }
        renderItem={({ item: appt }) => {
          const isPaid = appt.payment?.status === 'paid';
          const fee = appt.payment?.amount ?? appt.fee ?? 0;

          return (
            <View style={styles.card}>
              <View style={styles.topRow}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{appt.patientName}</Text>
                  <Text style={styles.metaText}>
                    {appt.date} · {appt.startTime || appt.time} ({appt.duration || 30}m)
                    {appt.patientPhone ? ` · ${appt.patientPhone}` : ''}
                  </Text>
                </View>
                {!!appt.tokenNumber && (
                  <View style={styles.tokenBadge}>
                    <Text style={styles.tokenText}>{appt.tokenNumber}</Text>
                  </View>
                )}
              </View>

              <View style={styles.pillRow}>
                <View style={styles.statusBadge}>
                  <Text style={styles.statusText}>{appt.status}</Text>
                </View>
                <View
                  style={[
                    styles.payBadge,
                    { backgroundColor: isPaid ? '#dcfce7' : '#fef3c7' },
                  ]}
                >
                  <IndianRupee size={11} color={COLORS.text} />
                  <Text style={styles.payText}>
                    {fee} · {isPaid ? 'Paid' : 'Pending'}
                  </Text>
                </View>
              </View>

              {!!appt.symptomNote && (
                <Text style={styles.noteText} numberOfLines={2}>
                  Notes: {appt.symptomNote}
                </Text>
              )}

              <View style={styles.actions}>
                <TouchableOpacity
                  style={styles.rxBtn}
                  onPress={() => setRxAppt(appt)}
                >
                  <FilePlus2 size={14} color={COLORS.primary} />
                  <Text style={styles.rxText}>
                    {appt.prescription ? 'Edit Rx' : 'Prescribe'}
                  </Text>
                </TouchableOpacity>

                {appt.status !== 'cancelled' && !isPaid && (
                  <TouchableOpacity
                    style={styles.paidBtn}
                    onPress={() => handleMarkPaid(appt)}
                  >
                    <IndianRupee size={13} color="#fff" />
                    <Text style={styles.paidBtnText}>Mark Paid</Text>
                  </TouchableOpacity>
                )}

                {appt.status === 'upcoming' && (
                  <>
                    <TouchableOpacity
                      style={styles.doneBtn}
                      onPress={() => markCompleted(appt.id)}
                    >
                      <CheckCircle2 size={14} color="#fff" />
                      <Text style={styles.doneText}>Complete</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={styles.cancelBtn}
                      onPress={() => cancelAppointment(appt.id)}
                    >
                      <XCircle size={14} color={COLORS.danger} />
                    </TouchableOpacity>
                  </>
                )}
              </View>
            </View>
          );
        }}
      />

      <WritePrescriptionModal
        visible={Boolean(rxAppt)}
        onClose={() => setRxAppt(null)}
        appointment={rxAppt}
      />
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
  title: { fontSize: 19, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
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
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginRight: 7,
  },
  chipPrimary: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipAccent: { backgroundColor: COLORS.darkCard, borderColor: COLORS.darkCard },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  list: { padding: 16, paddingBottom: 30 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  patientName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  metaText: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  tokenBadge: {
    backgroundColor: COLORS.darkCard,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  tokenText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  pillRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  statusBadge: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  statusText: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.text,
    textTransform: 'capitalize',
  },
  payBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  payText: { fontSize: 11, fontWeight: '700', color: COLORS.text },
  noteText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 8 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  rxBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
  },
  rxText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  paidBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  paidBtnText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  doneBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  doneText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  cancelBtn: {
    padding: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#fecaca',
    backgroundColor: COLORS.dangerSoft,
  },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 8 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
});
