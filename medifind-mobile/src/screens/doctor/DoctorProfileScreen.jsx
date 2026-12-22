import React, { useState, useEffect, useMemo } from 'react';
import {
  SafeAreaView,
  ScrollView,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { Navigation, MapPin, Save, LogOut, Clock } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useDoctors } from '../../context/DoctorsContext';
import { getCurrentLocation } from '../../utils/location';
import {
  getNextSevenDays,
  generateTimeRangeSlots,
  toDateKey,
} from '../../utils/availability';

const MANUAL_STATUSES = [
  { id: 'available_now', label: 'Available Now' },
  { id: 'next_available', label: 'Available Later' },
  { id: 'off_duty', label: 'Off Duty' },
];

const MASTER_SLOTS = generateTimeRangeSlots('09:00', '19:30', 30);

export default function DoctorProfileScreen() {
  const { logout, updateUserLocation } = useAuth();
  const {
    currentDoctor,
    updateDoctorProfile,
    updateDoctorAvailability,
  } = useDoctors();

  const [clinicName, setClinicName] = useState('');
  const [fee, setFee] = useState('500');
  const [upiId, setUpiId] = useState('medifind.clinic@okaxis');
  const [address, setAddress] = useState('');
  const [coords, setCoords] = useState(null);
  const [manualStatus, setManualStatus] = useState('available_now');

  const days = useMemo(() => getNextSevenDays(new Date()), []);
  const [slotDate, setSlotDate] = useState(() => days[0]?.dateKey || toDateKey(new Date()));
  const [selectedSlots, setSelectedSlots] = useState([]);

  const [locating, setLocating] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingSlots, setSavingSlots] = useState(false);

  useEffect(() => {
    if (!currentDoctor) return;
    setClinicName(currentDoctor.clinicName || currentDoctor.clinic || '');
    setFee(String(currentDoctor.fee ?? currentDoctor.consultationFee ?? 500));
    setUpiId(currentDoctor.upiId || 'medifind.clinic@okaxis');
    setAddress(currentDoctor.address || '');
    setCoords(currentDoctor.coordinates || null);
    setManualStatus(currentDoctor.manualStatus || 'available_now');
  }, [currentDoctor]);

  useEffect(() => {
    if (!currentDoctor || !slotDate) return;
    const override = currentDoctor.dateSlotOverrides?.[slotDate];
    if (Array.isArray(override)) {
      setSelectedSlots(override);
      return;
    }
    const [y, m, d] = slotDate.split('-').map(Number);
    const weekday = new Date(y, m - 1, d).getDay();
    setSelectedSlots(currentDoctor.weeklySchedule?.[weekday] || []);
  }, [currentDoctor, slotDate]);

  const handleUseCurrentGps = async () => {
    setLocating(true);
    try {
      const loc = await getCurrentLocation();
      setAddress(loc.address);
      setCoords({ lat: loc.lat, lng: loc.lng });
      await updateUserLocation(loc).catch(() => {});
    } catch (err) {
      Alert.alert('GPS Error', err?.message || 'Unable to read GPS.');
    } finally {
      setLocating(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!currentDoctor) return;
    setSavingProfile(true);
    try {
      await updateDoctorProfile(currentDoctor.id, {
        clinicName: clinicName.trim(),
        consultationFee: Number(fee) || 500,
        upiId: upiId.trim(),
        address: address.trim(),
        coordinates: coords || currentDoctor.coordinates,
        manualStatus,
      });
      Alert.alert('Saved', 'Clinic profile, fee, UPI ID & live status updated.');
    } catch (err) {
      Alert.alert('Save Failed', err?.message || 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleSlot = (slot) => {
    setSelectedSlots((prev) =>
      prev.includes(slot) ? prev.filter((s) => s !== slot) : [...prev, slot].sort()
    );
  };

  const handleSaveSlots = async () => {
    if (!currentDoctor) return;
    setSavingSlots(true);
    try {
      await updateDoctorAvailability(currentDoctor.id, slotDate, selectedSlots);
      Alert.alert('Slots Updated', `Open time slots saved for ${slotDate}.`);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to update slots.');
    } finally {
      setSavingSlots(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <View>
            <Text style={styles.title}>{currentDoctor?.name || 'Doctor Profile'}</Text>
            <Text style={styles.subtitle}>
              {currentDoctor?.specialty} · {currentDoctor?.qualifications}
            </Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <LogOut size={16} color={COLORS.danger} />
            <Text style={styles.logoutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>

        {/* Live Status Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Live Duty Status</Text>
          <View style={styles.statusRow}>
            {MANUAL_STATUSES.map((st) => {
              const active = manualStatus === st.id;
              return (
                <TouchableOpacity
                  key={st.id}
                  onPress={() => setManualStatus(st.id)}
                  style={[styles.statusChip, active && styles.statusChipActive]}
                >
                  <Text style={[styles.statusText, active && { color: '#fff' }]}>
                    {st.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Clinic, Fee, UPI & GPS Pin */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Clinic Details & Payments</Text>

          <Text style={styles.label}>Clinic / Hospital Name</Text>
          <TextInput
            style={styles.input}
            value={clinicName}
            onChangeText={setClinicName}
            placeholder="Clinic Name"
          />

          <View style={styles.twoCol}>
            <View style={{ flex: 1 }}>
              <Text style={styles.label}>Consultation Fee (₹)</Text>
              <TextInput
                style={styles.input}
                value={fee}
                onChangeText={setFee}
                keyboardType="number-pad"
              />
            </View>
            <View style={{ flex: 1.5 }}>
              <Text style={styles.label}>Clinic UPI ID</Text>
              <TextInput
                style={styles.input}
                value={upiId}
                onChangeText={setUpiId}
                placeholder="clinic@okaxis"
                autoCapitalize="none"
              />
            </View>
          </View>

          <View style={styles.addrHeader}>
            <Text style={styles.label}>Clinic Address</Text>
            <TouchableOpacity
              style={styles.gpsBtn}
              onPress={handleUseCurrentGps}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <Navigation size={13} color={COLORS.primary} />
              )}
              <Text style={styles.gpsBtnText}>
                {locating ? 'Locating...' : 'Use Current Location'}
              </Text>
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            value={address}
            onChangeText={setAddress}
            placeholder="Full clinic address"
          />
          {coords?.lat != null && (
            <View style={styles.coordsRow}>
              <MapPin size={12} color={COLORS.primary} />
              <Text style={styles.coordsText}>
                GPS Pin: {Number(coords.lat).toFixed(4)}, {Number(coords.lng).toFixed(4)}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSaveProfile}
            disabled={savingProfile}
          >
            {savingProfile ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <>
                <Save size={16} color="#fff" />
                <Text style={styles.saveBtnText}>Save Clinic Profile</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Daily Time Slots Editor */}
        <View style={styles.card}>
          <View style={styles.slotHeader}>
            <Clock size={16} color={COLORS.accent} />
            <Text style={styles.cardTitle}>Daily Open Time Slots</Text>
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {days.map((d) => {
              const active = d.dateKey === slotDate;
              return (
                <TouchableOpacity
                  key={d.dateKey}
                  onPress={() => setSlotDate(d.dateKey)}
                  style={[styles.dayChip, active && styles.dayChipActive]}
                >
                  <Text style={[styles.dayLbl, active && { color: '#fff' }]}>
                    {d.isToday ? 'Today' : `${d.weekdayShort} ${d.dayNum}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.slotGrid}>
            {MASTER_SLOTS.map((slot) => {
              const on = selectedSlots.includes(slot);
              return (
                <TouchableOpacity
                  key={slot}
                  onPress={() => toggleSlot(slot)}
                  style={[styles.slotChip, on && styles.slotChipOn]}
                >
                  <Text style={[styles.slotChipText, on && { color: '#fff' }]}>{slot}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: COLORS.accent, marginTop: 14 }]}
            onPress={handleSaveSlots}
            disabled={savingSlots}
          >
            {savingSlots ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>Save Slots for {slotDate}</Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 16, paddingBottom: 36 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  title: { fontSize: 19, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  logoutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.dangerSoft,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: 10,
  },
  logoutText: { fontSize: 12, fontWeight: '700', color: COLORS.danger },
  card: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 15, fontWeight: '800', color: COLORS.text, marginBottom: 10 },
  statusRow: { flexDirection: 'row', gap: 8 },
  statusChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
  },
  statusChipActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  statusText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary },
  label: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 12,
  },
  twoCol: { flexDirection: 'row', gap: 10 },
  addrHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 8,
  },
  gpsBtnText: { fontSize: 11, fontWeight: '700', color: COLORS.primary },
  coordsRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: -6, marginBottom: 12 },
  coordsText: { fontSize: 11, color: COLORS.primaryDark, fontWeight: '600' },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: COLORS.primary,
    paddingVertical: 13,
    borderRadius: 12,
  },
  saveBtnText: { color: '#fff', fontSize: 14, fontWeight: '800' },
  slotHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 },
  dayChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
    marginRight: 8,
  },
  dayChipActive: { backgroundColor: COLORS.darkCard, borderColor: COLORS.darkCard },
  dayLbl: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  slotGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  slotChip: {
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  slotChipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  slotChipText: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
});
