import React from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { FileText, Pill, X, Calendar, UserCheck } from 'lucide-react-native';
import { COLORS } from '../theme/colors';

export default function PrescriptionModal({ visible, onClose, appointment }) {
  const rx = appointment?.prescription;
  if (!appointment || !rx) return null;

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <FileText size={20} color={COLORS.primary} />
              </View>
              <View>
                <Text style={styles.title}>Digital Prescription</Text>
                <Text style={styles.subtitle}>
                  {appointment.doctorName} · {appointment.clinicName || appointment.clinic}
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.patientBanner}>
              <UserCheck size={16} color={COLORS.primaryDark} />
              <Text style={styles.patientBannerText}>
                Patient: {appointment.patientName} · {appointment.date}
              </Text>
            </View>

            <View style={styles.block}>
              <Text style={styles.label}>Diagnosis / Assessment</Text>
              <Text style={styles.diagnosisText}>
                {rx.diagnosis || 'General clinical evaluation'}
              </Text>
            </View>

            <Text style={[styles.label, { marginTop: 4 }]}>
              Prescribed Medicines ({rx.medicines?.length || 0})
            </Text>

            {(rx.medicines || []).map((med, idx) => {
              const t = med.timing || {};
              const schedule = [
                t.morning ? 'Morning' : null,
                t.afternoon ? 'Afternoon' : null,
                t.night ? 'Night' : null,
              ].filter(Boolean);

              return (
                <View key={med.id || idx} style={styles.medCard}>
                  <View style={styles.medTop}>
                    <View style={styles.medNameRow}>
                      <Pill size={15} color={COLORS.primary} />
                      <Text style={styles.medName}>{med.name}</Text>
                    </View>
                    {!!med.dosage && <Text style={styles.dosageBadge}>{med.dosage}</Text>}
                  </View>

                  <View style={styles.chipRow}>
                    {schedule.map((slot) => (
                      <View key={slot} style={styles.timingChip}>
                        <Text style={styles.timingText}>{slot}</Text>
                      </View>
                    ))}
                    {!!med.meal && (
                      <View style={styles.mealChip}>
                        <Text style={styles.mealText}>{med.meal}</Text>
                      </View>
                    )}
                    {!!med.duration && (
                      <View style={styles.durChip}>
                        <Text style={styles.durText}>{med.duration}</Text>
                      </View>
                    )}
                  </View>
                </View>
              );
            })}

            {!!rx.notes && (
              <View style={styles.block}>
                <Text style={styles.label}>Doctor's Advice / Notes</Text>
                <Text style={styles.notesText}>{rx.notes}</Text>
              </View>
            )}

            {!!rx.followUpDate && (
              <View style={styles.followUpBox}>
                <Calendar size={15} color={COLORS.accent} />
                <Text style={styles.followUpText}>
                  Recommended Follow-Up: {rx.followUpDate}
                </Text>
              </View>
            )}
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
    maxHeight: '88%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  iconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  patientBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.primarySoft,
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  patientBannerText: { fontSize: 12, fontWeight: '700', color: COLORS.primaryDark },
  block: {
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 12,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textMuted,
    textTransform: 'uppercase',
    marginBottom: 6,
  },
  diagnosisText: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  medCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 12,
    marginBottom: 10,
  },
  medTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  medNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  medName: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  dosageBadge: {
    backgroundColor: COLORS.accentLight,
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  timingChip: {
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  timingText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  mealChip: {
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  mealText: { fontSize: 11, fontWeight: '600', color: '#92400e' },
  durChip: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  durText: { fontSize: 11, fontWeight: '600', color: COLORS.textSecondary },
  notesText: { fontSize: 13, color: COLORS.textSecondary, lineHeight: 19 },
  followUpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.accentLight,
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  followUpText: { fontSize: 13, fontWeight: '700', color: '#0369a1' },
});
