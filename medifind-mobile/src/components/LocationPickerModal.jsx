import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { MapPin, Navigation, Search, X, Check } from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { getCurrentLocation, searchAddress } from '../utils/location';

const QUICK_CITY_PRESETS = [
  { address: 'Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167 },
  { address: 'Bandra West, Mumbai', lat: 19.0596, lng: 72.8295 },
  { address: 'Indiranagar, Bengaluru', lat: 12.9784, lng: 77.6408 },
  { address: 'Sydney CBD, NSW', lat: -33.8688, lng: 151.2093 },
];

export default function LocationPickerModal({
  visible,
  onClose,
  currentLocation,
  onSelectLocation,
}) {
  const [query, setQuery] = useState(currentLocation?.address || '');
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleDetectGps = async () => {
    setError('');
    setDetectingGps(true);
    try {
      const loc = await getCurrentLocation();
      setSaving(true);
      await onSelectLocation(loc);
      onClose();
    } catch (err) {
      setError(err?.message || 'Unable to detect GPS location.');
    } finally {
      setDetectingGps(false);
      setSaving(false);
    }
  };

  const handleSearch = async () => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setError('Enter at least 2 characters to search an address or neighborhood.');
      return;
    }
    setError('');
    setSearching(true);
    try {
      const hits = await searchAddress(trimmed);
      setResults(hits);
      if (hits.length === 0) {
        setError('No matching addresses found. Try a broader city or area name.');
      }
    } catch {
      setError('Address search failed. Please check internet connection.');
    } finally {
      setSearching(false);
    }
  };

  const handlePick = async (loc) => {
    setError('');
    setSaving(true);
    try {
      await onSelectLocation(loc);
      onClose();
    } catch (err) {
      setError(err?.message || 'Failed to update location.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBadge}>
                <MapPin size={18} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.title}>Set Your Location</Text>
                <Text style={styles.subtitle}>Find nearby clinics & travel time ETAs</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <TouchableOpacity
              onPress={handleDetectGps}
              disabled={detectingGps || saving}
              style={styles.gpsBtn}
              activeOpacity={0.85}
            >
              {detectingGps ? (
                <ActivityIndicator size="small" color="#ffffff" />
              ) : (
                <Navigation size={18} color="#ffffff" />
              )}
              <Text style={styles.gpsBtnText}>
                {detectingGps ? 'Detecting GPS Location...' : 'Use Current GPS Location'}
              </Text>
            </TouchableOpacity>

            <Text style={styles.sectionLabel}>Search Address / Area</Text>
            <View style={styles.searchRow}>
              <TextInput
                style={styles.input}
                value={query}
                onChangeText={setQuery}
                placeholder="e.g. Koramangala, Bengaluru"
                placeholderTextColor={COLORS.textMuted}
                returnKeyType="search"
                onSubmitEditing={handleSearch}
              />
              <TouchableOpacity
                onPress={handleSearch}
                disabled={searching}
                style={styles.searchBtn}
              >
                {searching ? (
                  <ActivityIndicator size="small" color="#ffffff" />
                ) : (
                  <Search size={18} color="#ffffff" />
                )}
              </TouchableOpacity>
            </View>

            {!!error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            {results.length > 0 && (
              <View style={styles.listSection}>
                <Text style={styles.sectionLabel}>Matching Places</Text>
                {results.map((item, idx) => (
                  <TouchableOpacity
                    key={`${item.lat}-${item.lng}-${idx}`}
                    style={styles.resultRow}
                    onPress={() => handlePick(item)}
                    disabled={saving}
                  >
                    <MapPin size={16} color={COLORS.primary} style={{ marginTop: 2 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={styles.resultAddr}>{item.address}</Text>
                      <Text style={styles.resultCoords}>
                        {item.lat.toFixed(4)}, {item.lng.toFixed(4)}
                      </Text>
                    </View>
                    <Check size={16} color={COLORS.primary} />
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <View style={styles.listSection}>
              <Text style={styles.sectionLabel}>Quick Demo Locations</Text>
              {QUICK_CITY_PRESETS.map((preset) => (
                <TouchableOpacity
                  key={preset.address}
                  style={styles.presetRow}
                  onPress={() => handlePick(preset)}
                  disabled={saving}
                >
                  <MapPin size={15} color={COLORS.accent} />
                  <Text style={styles.presetText}>{preset.address}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  closeBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: COLORS.borderLight,
  },
  gpsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 14,
    marginBottom: 18,
  },
  gpsBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 14,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  searchRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 14,
    color: COLORS.text,
    backgroundColor: COLORS.bg,
  },
  searchBtn: {
    width: 48,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorBox: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: '#fecaca',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: 12,
    fontWeight: '600',
  },
  listSection: {
    marginTop: 8,
    marginBottom: 12,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
    backgroundColor: COLORS.bg,
  },
  resultAddr: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
  resultCoords: {
    fontSize: 11,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  presetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.bg,
    marginBottom: 6,
  },
  presetText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.text,
  },
});
