import React, { useState, useEffect } from 'react';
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
import { FilePlus2, Plus, Trash2, X } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAppointments } from '../../context/AppointmentsContext';

const emptyMed = () => ({
  id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  name: '',
  dosage: '500mg',
  timing: { morning: true, afternoon: false, night: true },
  meal: 'After Meal',
  duration: '5 days',
});

export default function WritePrescriptionModal({ visible, onClose, appointment }) {
  const { savePrescription } = useAppointments();

  const [diagnosis, setDiagnosis] = useState('');
  const [medicines, setMedicines] = useState([emptyMed()]);
  const [notes, setNotes] = useState('');
  const [followUpDate, setFollowUpDate] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible && appointment) {
      const existing = appointment.prescription;
      setDiagnosis(existing?.diagnosis || '');
      setMedicines(
        existing?.medicines?.length
          ? existing.medicines.map((m) => ({
              ...emptyMed(),
              ...m,
              timing: {
                morning: Boolean(m.timing?.morning),
                afternoon: Boolean(m.timing?.afternoon),
                night: Boolean(m.timing?.night),
              },
            }))
          : [emptyMed()]
      );
      setNotes(existing?.notes || '');
      setFollowUpDate(existing?.followUpDate || '');
    }
  }, [visible, appointment]);

  if (!appointment) return null;

  const updateMed = (idx, patch) => {
    setMedicines((prev) => prev.map((m, i) => (i === idx ? { ...m, ...patch } : m)));
  };

  const toggleTiming = (idx, key) => {
    setMedicines((prev) =>
      prev.map((m, i) =>
        i === idx
          ? { ...m, timing: { ...m.timing, [key]: !m.timing[key] } }
          : m
      )
    );
  };

  const handleSave = async () => {
    const cleanMeds = medicines.filter((m) => m.name.trim());
    if (!diagnosis.trim() && cleanMeds.length === 0) {
      Alert.alert('Missing Details', 'Enter a diagnosis or at least one medicine.');
      return;
    }

    setSaving(true);
    try {
      await savePrescription(appointment.id, {
        diagnosis: diagnosis.trim(),
        medicines: cleanMeds,
        notes: notes.trim(),
        followUpDate: followUpDate.trim(),
      });
      Alert.alert('Prescription Saved', 'Synced directly with the patient portal.');
      onClose();
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to save prescription.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <FilePlus2 size={18} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.title}>Write Prescription</Text>
                <Text style={styles.subtitle}>
                  Patient: {appointment.patientName} · {appointment.date}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            <Text style={styles.label}>Diagnosis</Text>
            <TextInput
              style={styles.input}
              value={diagnosis}
              onChangeText={setDiagnosis}
              placeholder="e.g. Acute Viral Upper Respiratory Infection"
            />

            <View style={styles.medHeader}>
              <Text style={styles.label}>Medicines</Text>
              <TouchableOpacity
                style={styles.addMedBtn}
                onPress={() => setMedicines((prev) => [...prev, emptyMed()])}
              >
                <Plus size={14} color={COLORS.primary} />
                <Text style={styles.addMedText}>Add Medicine</Text>
              </TouchableOpacity>
            </View>

            {medicines.map((med, idx) => (
              <View key={med.id} style={styles.medCard}>
                <View style={styles.medTopRow}>
                  <Text style={styles.medIdx}>Medicine #{idx + 1}</Text>
                  {medicines.length > 1 && (
                    <TouchableOpacity
                      onPress={() =>
                        setMedicines((prev) => prev.filter((_, i) => i !== idx))
                      }
                    >
                      <Trash2 size={15} color={COLORS.danger} />
                    </TouchableOpacity>
                  )}
                </View>

                <View style={styles.twoCol}>
                  <TextInput
                    style={[styles.input, { flex: 1.5, marginBottom: 8 }]}
                    value={med.name}
                    onChangeText={(v) => updateMed(idx, { name: v })}
                    placeholder="Medicine name"
                  />
                  <TextInput
                    style={[styles.input, { flex: 1, marginBottom: 8 }]}
                    value={med.dosage}
                    onChangeText={(v) => updateMed(idx, { dosage: v })}
                    placeholder="500mg"
                  />
                </View>

                <View style={styles.chipRow}>
                  {['morning', 'afternoon', 'night'].map((slot) => {
                    const on = med.timing?.[slot];
                    return (
                      <TouchableOpacity
                        key={slot}
                        onPress={() => toggleTiming(idx, slot)}
                        style={[styles.chip, on && styles.chipOn]}
                      >
                        <Text style={[styles.chipText, on && { color: '#fff' }]}>
                          {slot}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                  <TouchableOpacity
                    onPress={() =>
                      updateMed(idx, {
                        meal: med.meal === 'Before Meal' ? 'After Meal' : 'Before Meal',
                      })
                    }
                    style={styles.mealChip}
                  >
                    <Text style={styles.mealText}>{med.meal}</Text>
                  </TouchableOpacity>
                </View>

                <TextInput
                  style={[styles.input, { marginTop: 8, marginBottom: 0 }]}
                  value={med.duration}
                  onChangeText={(v) => updateMed(idx, { duration: v })}
                  placeholder="Duration (e.g. 5 days)"
                />
              </View>
            ))}

            <Text style={styles.label}>Advice / Instructions</Text>
            <TextInput
              style={[styles.input, { minHeight: 64, textAlignVertical: 'top' }]}
              value={notes}
              onChangeText={setNotes}
              placeholder="Hydration, rest, dietary guidance..."
              multiline
            />

            <Text style={styles.label}>Follow-Up Date (Optional, YYYY-MM-DD)</Text>
            <TextInput
              style={styles.input}
              value={followUpDate}
              onChangeText={setFollowUpDate}
              placeholder="2026-12-15"
            />

            <TouchableOpacity
              style={styles.saveBtn}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveBtnText}>Save & Send Prescription</Text>
              )}
            </TouchableOpacity>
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
    padding: 18,
    maxHeight: '92%',
  },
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
  subtitle: { fontSize: 12, color: COLORS.textMuted },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  label: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: COLORS.text,
    backgroundColor: COLORS.bg,
    marginBottom: 12,
  },
  medHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  addMedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  addMedText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  medCard: {
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 14,
    padding: 12,
    marginBottom: 12,
  },
  medTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  medIdx: { fontSize: 12, fontWeight: '800', color: COLORS.textSecondary },
  twoCol: { flexDirection: 'row', gap: 8 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipOn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  chipText: { fontSize: 11, fontWeight: '700', color: COLORS.textSecondary, textTransform: 'capitalize' },
  mealChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: COLORS.warningSoft,
  },
  mealText: { fontSize: 11, fontWeight: '700', color: '#92400e' },
  saveBtn: {
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  saveBtnText: { color: '#fff', fontSize: 15, fontWeight: '800' },
});
