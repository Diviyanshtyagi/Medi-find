import React, { useState, useEffect, useCallback } from 'react';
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
} from 'react-native';
import { Receipt, Search, IndianRupee, CheckCircle2 } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { paymentsApi } from '../../services/api';
import ReceiptModal from '../../components/ReceiptModal';

const DATE_FILTERS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'past', label: 'Past Dates' },
  { id: 'all', label: 'All Time' },
  { id: 'custom', label: 'Custom Date' },
];

const METHOD_FILTERS = [
  { id: 'all', label: 'All Methods' },
  { id: 'online', label: 'UPI / Online' },
  { id: 'pay-at-clinic', label: 'At Clinic' },
];

export default function DoctorReceiptsScreen() {
  const [dateFilter, setDateFilter] = useState('all');
  const [customDate, setCustomDate] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [search, setSearch] = useState('');

  const [receipts, setReceipts] = useState([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalAmount: 0,
    onlineAmount: 0,
    clinicAmount: 0,
  });
  const [loading, setLoading] = useState(false);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  const loadReceipts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await paymentsApi.getDoctorReceipts({
        dateFilter,
        date: dateFilter === 'custom' ? customDate.trim() : undefined,
        search: search.trim() || undefined,
        method: methodFilter,
      });
      setReceipts(Array.isArray(res?.receipts) ? res.receipts : []);
      if (res?.summary) {
        setSummary(res.summary);
      }
    } catch (err) {
      console.warn('loadReceipts error:', err?.message);
    } finally {
      setLoading(false);
    }
  }, [dateFilter, customDate, search, methodFilter]);

  useEffect(() => {
    loadReceipts();
  }, [loadReceipts]);

  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.header}>
        <Text style={styles.title}>Completed Payment Receipts</Text>

        {/* Summary Cards */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, { backgroundColor: COLORS.primarySoft, borderColor: '#99f6e4' }]}>
            <Text style={styles.kpiLabel}>Total Collected</Text>
            <Text style={styles.kpiVal}>₹{summary.totalAmount || 0}</Text>
            <Text style={styles.kpiSub}>{summary.totalCount || 0} receipts</Text>
          </View>
          <View style={styles.kpiCard}>
            <Text style={styles.kpiLabel}>UPI / Online</Text>
            <Text style={[styles.kpiVal, { color: COLORS.accent }]}>
              ₹{summary.onlineAmount || 0}
            </Text>
            <Text style={styles.kpiSub}>Clinic Desk: ₹{summary.clinicAmount || 0}</Text>
          </View>
        </View>

        <View style={styles.searchBar}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search patient, payment ID, UTR..."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {DATE_FILTERS.map((df) => {
            const active = dateFilter === df.id;
            return (
              <TouchableOpacity
                key={df.id}
                onPress={() => setDateFilter(df.id)}
                style={[styles.chip, active && styles.chipPrimary]}
              >
                <Text style={[styles.chipText, active && { color: '#fff' }]}>{df.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {dateFilter === 'custom' && (
          <TextInput
            style={styles.customDateInput}
            value={customDate}
            onChangeText={setCustomDate}
            placeholder="YYYY-MM-DD (e.g. 2026-12-05)"
            placeholderTextColor={COLORS.textMuted}
          />
        )}

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          {METHOD_FILTERS.map((mf) => {
            const active = methodFilter === mf.id;
            return (
              <TouchableOpacity
                key={mf.id}
                onPress={() => setMethodFilter(mf.id)}
                style={[styles.chip, active && styles.chipDark]}
              >
                <Text style={[styles.chipText, active && { color: '#fff' }]}>{mf.label}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={receipts}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={loadReceipts} tintColor={COLORS.primary} />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Receipt size={34} color={COLORS.textMuted} />
            <Text style={styles.emptyTitle}>No Paid Receipts Yet</Text>
            <Text style={styles.emptySub}>
              Paid online bookings and clinic-settled appointments appear here.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const amount = item.payment?.amount ?? item.fee ?? 0;
          const isOnline = item.payment?.method === 'online';
          return (
            <TouchableOpacity
              style={styles.card}
              onPress={() => setSelectedReceipt(item)}
              activeOpacity={0.85}
            >
              <View style={styles.cardTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{item.patientName}</Text>
                  <Text style={styles.dateMeta}>
                    {item.date} · {item.startTime || item.time}
                  </Text>
                </View>
                <View style={styles.amtBox}>
                  <IndianRupee size={15} color={COLORS.success} />
                  <Text style={styles.amtVal}>{amount}</Text>
                </View>
              </View>

              <View style={styles.cardBottom}>
                <View style={styles.paidPill}>
                  <CheckCircle2 size={12} color={COLORS.success} />
                  <Text style={styles.paidText}>
                    {isOnline ? 'Paid via UPI/Online' : 'Paid at Clinic'}
                  </Text>
                </View>
                {!!item.payment?.razorpayPaymentId && (
                  <Text style={styles.idText} numberOfLines={1}>
                    {item.payment.razorpayPaymentId}
                  </Text>
                )}
              </View>
            </TouchableOpacity>
          );
        }}
      />

      <ReceiptModal
        visible={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        appointment={selectedReceipt}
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
  kpiGrid: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
  },
  kpiLabel: { fontSize: 11, fontWeight: '700', color: COLORS.textMuted },
  kpiVal: { fontSize: 22, fontWeight: '900', color: COLORS.primaryDark, marginVertical: 2 },
  kpiSub: { fontSize: 11, color: COLORS.textSecondary },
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
  chipDark: { backgroundColor: COLORS.darkCard, borderColor: COLORS.darkCard },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  customDateInput: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: COLORS.bg,
    fontSize: 13,
    color: COLORS.text,
  },
  list: { padding: 16, paddingBottom: 30 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  patientName: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  dateMeta: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  amtBox: { flexDirection: 'row', alignItems: 'center' },
  amtVal: { fontSize: 18, fontWeight: '900', color: COLORS.success },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  paidPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#dcfce7',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  paidText: { fontSize: 11, fontWeight: '700', color: '#15803d' },
  idText: { fontSize: 11, color: COLORS.textMuted, maxWidth: '45%' },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 8, paddingHorizontal: 24 },
  emptyTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center' },
});
