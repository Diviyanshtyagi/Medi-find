import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Animated,
} from 'react-native';
import {
  MapPin,
  Search,
  Bell,
  LogOut,
  Star,
  CalendarPlus,
  Users,
  Navigation,
  ChevronDown,
  IndianRupee,
  Clock,
} from 'lucide-react-native';
import { COLORS, STATUS_COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useDoctors } from '../../context/DoctorsContext';
import { useAppointments } from '../../context/AppointmentsContext';
import {
  SPECIALTIES,
  QUICK_SYMPTOM_CHIPS,
  resolveSymptomQuery,
} from '../../data/symptomMap';
import { getDoctorAvailabilitySummary } from '../../utils/availability';
import { calculateDistanceKm, formatDistanceKm, openDirectionsToClinic } from '../../utils/distance';
import LocationPickerModal from '../../components/LocationPickerModal';
import LiveQueueModal from '../../components/LiveQueueModal';
import BookingModal from './BookingModal';
import WalkInModal from './WalkInModal';

export default function FindDoctorsScreen() {
  const { currentUser, logout, updateUserLocation } = useAuth();
  const { doctors, loading, refreshDoctors } = useDoctors();
  const {
    appointments,
    activeTrackers,
    leaveAlertBanner,
    refreshAppointments,
  } = useAppointments();

  const [query, setQuery] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All');
  const [availableTodayOnly, setAvailableTodayOnly] = useState(false);

  const [showLocationModal, setShowLocationModal] = useState(false);
  const [showLiveQueueModal, setShowLiveQueueModal] = useState(false);
  const [bookingDoctor, setBookingDoctor] = useState(null);
  const [walkInDoctor, setWalkInDoctor] = useState(null);

  // Pulsing red dot on Live Queue Bell
  const pulseAnim = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (activeTrackers.length === 0) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1.45, duration: 700, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 700, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [activeTrackers.length, pulseAnim]);

  const patientCoords = currentUser?.location?.coordinates;

  const enrichedDoctors = useMemo(() => {
    const resolved = resolveSymptomQuery(query);
    const q = query.trim().toLowerCase();

    return doctors
      .map((doc) => {
        const availability = getDoctorAvailabilitySummary(doc, appointments);
        const distanceKm =
          patientCoords?.lat != null && doc.coordinates?.lat != null
            ? calculateDistanceKm(patientCoords, doc.coordinates)
            : null;
        return { doc, availability, distanceKm };
      })
      .filter(({ doc, availability }) => {
        if (selectedSpecialty !== 'All' && doc.specialty !== selectedSpecialty) {
          return false;
        }
        if (availableTodayOnly && availability.statusKey !== 'available_now') {
          return false;
        }
        if (!q) return true;

        const nameMatch = doc.name?.toLowerCase().includes(q);
        const specMatch = doc.specialty?.toLowerCase().includes(q);
        const clinicMatch = (doc.clinicName || doc.clinic || '').toLowerCase().includes(q);
        const symMatch = (doc.treatedSymptoms || []).some((s) =>
          s.toLowerCase().includes(q)
        );
        const resolvedSpecs = (resolved?.specialties || []).includes(doc.specialty);
        return nameMatch || specMatch || clinicMatch || symMatch || resolvedSpecs;
      })
      .sort((a, b) => {
        if (a.distanceKm != null && b.distanceKm != null) {
          return a.distanceKm - b.distanceKm;
        }
        return (b.doc.rating || 5) - (a.doc.rating || 5);
      });
  }, [doctors, appointments, query, selectedSpecialty, availableTodayOnly, patientCoords]);

  const handleRefresh = async () => {
    await Promise.all([refreshDoctors(), refreshAppointments()]);
  };

  const shortLocation =
    currentUser?.location?.address?.split(',')?.slice(0, 2)?.join(', ') ||
    'Set GPS Location';

  return (
    <SafeAreaView style={styles.safe}>
      {/* Top Bar */}
      <View style={styles.topBar}>
        <TouchableOpacity
          style={styles.locationPill}
          onPress={() => setShowLocationModal(true)}
          activeOpacity={0.85}
        >
          <MapPin size={15} color={COLORS.primary} />
          <Text style={styles.locationText} numberOfLines={1}>
            {shortLocation}
          </Text>
          <ChevronDown size={14} color={COLORS.textMuted} />
        </TouchableOpacity>

        <View style={styles.topActions}>
          <TouchableOpacity
            style={styles.bellBtn}
            onPress={() => setShowLiveQueueModal(true)}
          >
            <Bell size={19} color={activeTrackers.length > 0 ? COLORS.primary : COLORS.text} />
            {activeTrackers.length > 0 && (
              <Animated.View
                style={[styles.pulseDot, { transform: [{ scale: pulseAnim }] }]}
              />
            )}
          </TouchableOpacity>

          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <LogOut size={18} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Time-to-Leave Smart Alert Banner */}
      {leaveAlertBanner && (
        <View style={styles.leaveBanner}>
          <View style={{ flex: 1 }}>
            <Text style={styles.leaveTitle}>
              Time to Leave for {leaveAlertBanner.clinicName}!
            </Text>
            <Text style={styles.leaveSub}>
              Token {leaveAlertBanner.tokenNumber} in ~{leaveAlertBanner.estWaitMinutes} min · Drive ~
              {leaveAlertBanner.travelMinutes} min
            </Text>
          </View>
          <TouchableOpacity
            style={styles.leaveNavBtn}
            onPress={() =>
              openDirectionsToClinic(
                leaveAlertBanner.coordinates,
                leaveAlertBanner.clinicName,
                patientCoords
              )
            }
          >
            <Navigation size={14} color="#fff" />
            <Text style={styles.leaveNavText}>Start</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Search & Filters */}
      <View style={styles.searchSection}>
        <View style={styles.searchBar}>
          <Search size={17} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            value={query}
            onChangeText={setQuery}
            placeholder="Search symptoms (fever, rash), doctor, clinic..."
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        {/* Quick Symptom Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 10 }}>
          {QUICK_SYMPTOM_CHIPS.map((sym) => {
            const active = query.toLowerCase() === sym.toLowerCase();
            return (
              <TouchableOpacity
                key={sym}
                onPress={() => setQuery(active ? '' : sym)}
                style={[styles.symChip, active && styles.symChipActive]}
              >
                <Text style={[styles.symText, active && { color: '#fff' }]}>{sym}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Specialty + Available Now Chips */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
          <TouchableOpacity
            onPress={() => setAvailableTodayOnly((v) => !v)}
            style={[styles.specChip, availableTodayOnly && styles.availChipActive]}
          >
            <Text style={[styles.specText, availableTodayOnly && { color: '#fff' }]}>
              Available Now
            </Text>
          </TouchableOpacity>

          {['All', ...SPECIALTIES].map((sp) => {
            const active = selectedSpecialty === sp;
            return (
              <TouchableOpacity
                key={sp}
                onPress={() => setSelectedSpecialty(sp)}
                style={[styles.specChip, active && styles.specChipActive]}
              >
                <Text style={[styles.specText, active && { color: '#fff' }]}>{sp}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Doctors List */}
      <FlatList
        data={enrichedDoctors}
        keyExtractor={(item) => item.doc.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={handleRefresh}
            tintColor={COLORS.primary}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No matching doctors found</Text>
            <Text style={styles.emptySub}>
              Try clearing your symptom search or specialty filter.
            </Text>
          </View>
        }
        renderItem={({ item: { doc, availability, distanceKm } }) => {
          const badge = STATUS_COLORS[availability.statusKey] || STATUS_COLORS.off_duty;
          const fee = doc.fee ?? doc.consultationFee ?? 500;
          const distLabel = formatDistanceKm(distanceKm);

          return (
            <View style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.avatar}>
                  <Text style={styles.avatarText}>{doc.initials || 'MD'}</Text>
                </View>

                <View style={{ flex: 1 }}>
                  <View style={styles.nameRow}>
                    <Text style={styles.docName} numberOfLines={1}>
                      {doc.name}
                    </Text>
                    <View style={styles.ratingBadge}>
                      <Star size={12} color="#f59e0b" fill="#f59e0b" />
                      <Text style={styles.ratingText}>
                        {Number(doc.rating || 5).toFixed(1)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.specialtyText}>
                    {doc.specialty} · {doc.experience || 5} yrs exp
                  </Text>
                  <Text style={styles.clinicText} numberOfLines={1}>
                    {doc.clinicName || doc.clinic}
                  </Text>
                </View>
              </View>

              {/* Status + Distance + Fee */}
              <View style={styles.metaRow}>
                <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                  <View style={[styles.statusDot, { backgroundColor: badge.dot }]} />
                  <Text style={[styles.statusText, { color: badge.text }]}>
                    {availability.shortLabel || badge.label}
                  </Text>
                </View>

                {distLabel && (
                  <View style={styles.distBadge}>
                    <MapPin size={12} color={COLORS.accent} />
                    <Text style={styles.distText}>{distLabel}</Text>
                  </View>
                )}

                <View style={styles.feeBadge}>
                  <IndianRupee size={12} color={COLORS.text} />
                  <Text style={styles.feeText}>{fee}</Text>
                </View>
              </View>

              {!!availability.nextSlotLabel && (
                <View style={styles.slotHintRow}>
                  <Clock size={13} color={COLORS.primary} />
                  <Text style={styles.slotHintText}>
                    Next open: {availability.nextSlotLabel}
                  </Text>
                </View>
              )}

              {/* Actions */}
              <View style={styles.cardActions}>
                <TouchableOpacity
                  style={styles.bookBtn}
                  onPress={() => setBookingDoctor(doc)}
                  activeOpacity={0.85}
                >
                  <CalendarPlus size={15} color="#fff" />
                  <Text style={styles.bookBtnText}>Book Appointment</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.walkInBtn}
                  onPress={() => setWalkInDoctor(doc)}
                  activeOpacity={0.85}
                >
                  <Users size={15} color={COLORS.accent} />
                  <Text style={styles.walkInBtnText}>Walk-In Queue</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      <LocationPickerModal
        visible={showLocationModal}
        onClose={() => setShowLocationModal(false)}
        currentLocation={currentUser?.location}
        onSelectLocation={updateUserLocation}
      />

      <LiveQueueModal
        visible={showLiveQueueModal}
        onClose={() => setShowLiveQueueModal(false)}
      />

      <BookingModal
        visible={Boolean(bookingDoctor)}
        onClose={() => setBookingDoctor(null)}
        doctor={bookingDoctor}
      />

      <WalkInModal
        visible={Boolean(walkInDoctor)}
        onClose={() => setWalkInDoctor(null)}
        doctor={walkInDoctor}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 10,
  },
  locationPill: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#99f6e4',
  },
  locationText: { flex: 1, fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseDot: {
    position: 'absolute',
    top: 7,
    right: 7,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.danger,
  },
  logoutBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  leaveBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#ffedd5',
    borderBottomWidth: 1,
    borderBottomColor: '#fdba74',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  leaveTitle: { fontSize: 13, fontWeight: '800', color: '#9a3412' },
  leaveSub: { fontSize: 11, color: '#7c2d12' },
  leaveNavBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#ea580c',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  leaveNavText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  searchSection: {
    backgroundColor: COLORS.card,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  searchInput: { flex: 1, fontSize: 13, color: COLORS.text },
  symChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: COLORS.primarySoft,
    marginRight: 7,
  },
  symChipActive: { backgroundColor: COLORS.primary },
  symText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  specChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.card,
    marginRight: 7,
  },
  specChipActive: { backgroundColor: COLORS.darkCard, borderColor: COLORS.darkCard },
  availChipActive: { backgroundColor: COLORS.success, borderColor: COLORS.success },
  specText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  listContent: { padding: 16, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardTop: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 16,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 16, fontWeight: '800' },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  docName: { fontSize: 16, fontWeight: '800', color: COLORS.text, flex: 1 },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#fef3c7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  ratingText: { fontSize: 11, fontWeight: '800', color: '#92400e' },
  specialtyText: { fontSize: 12, fontWeight: '600', color: COLORS.primaryDark, marginTop: 2 },
  clinicText: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 10 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 10,
  },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusText: { fontSize: 11, fontWeight: '700' },
  distBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 10,
  },
  distText: { fontSize: 11, fontWeight: '700', color: COLORS.accent },
  feeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  feeText: { fontSize: 12, fontWeight: '800', color: COLORS.text },
  slotHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  slotHintText: { fontSize: 12, color: COLORS.primaryDark, fontWeight: '600' },
  cardActions: { flexDirection: 'row', gap: 10 },
  bookBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: 12,
  },
  bookBtnText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  walkInBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.accentLight,
    borderWidth: 1,
    borderColor: '#bae6fd',
    paddingVertical: 11,
    borderRadius: 12,
  },
  walkInBtnText: { color: COLORS.accent, fontSize: 13, fontWeight: '800' },
  emptyBox: { alignItems: 'center', paddingVertical: 48, gap: 6 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emptySub: { fontSize: 13, color: COLORS.textMuted },
});
