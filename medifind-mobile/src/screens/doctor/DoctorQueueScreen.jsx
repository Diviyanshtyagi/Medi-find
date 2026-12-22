import React, { useState } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Modal,
  TextInput,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  Alert,
} from 'react-native';
import {
  Play,
  Pause,
  UserPlus,
  CheckCircle2,
  FilePlus2,
  SkipForward,
  UserX,
  Megaphone,
  LogOut,
  X,
} from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useDoctors } from '../../context/DoctorsContext';
import { useAppointments } from '../../context/AppointmentsContext';
import WritePrescriptionModal from './WritePrescriptionModal';

export default function DoctorQueueScreen() {
  const { logout } = useAuth();
  const { currentDoctor, toggleDoctorQueuePause, refreshDoctors } = useDoctors();
  const {
    getDoctorQueue,
    runQueueAction,
    joinWalkInQueue,
    loading,
    refreshAppointments,
  } = useAppointments();

  const [busyId, setBusyId] = useState(null);
  const [rxAppt, setRxAppt] = useState(null);
  const [showWalkIn, setShowWalkIn] = useState(false);

  const [walkName, setWalkName] = useState('');
  const [walkPhone, setWalkPhone] = useState('');
  const [walkNote, setWalkNote] = useState('');
  const [addingWalkIn, setAddingWalkIn] = useState(false);

  const queue = currentDoctor ? getDoctorQueue(currentDoctor.id) : null;
  const nowServing = queue?.nowServing || null;
  const waitingList = queue?.waitingList || [];
  const skippedList = queue?.skipped || [];
  const paused = Boolean(currentDoctor?.queuePaused);

  const handleAction = async (appointmentId, action) => {
    setBusyId(appointmentId);
    try {
      await runQueueAction(appointmentId, action);
    } catch (err) {
      Alert.alert('Queue Action Failed', err?.message || 'Unable to update queue.');
    } finally {
      setBusyId(null);
    }
  };

  const handleAddWalkIn = async () => {
    if (!walkName.trim() || !currentDoctor?.id) {
      Alert.alert('Required', 'Please enter patient name.');
      return;
    }
    setAddingWalkIn(true);
    try {
      const res = await joinWalkInQueue({
        doctorId: currentDoctor.id,
        patientName: walkName.trim(),
        patientPhone: walkPhone.trim(),
        symptomNote: walkNote.trim(),
        duration: 15,
      });
      setWalkName('');
      setWalkPhone('');
      setWalkNote('');
      setShowWalkIn(false);
      Alert.alert('Walk-In Added', `Assigned token ${res?.tokenNumber || 'issued'}.`);
    } catch (err) {
      Alert.alert('Error', err?.message || 'Unable to add walk-in.');
    } finally {
      setAddingWalkIn(false);
    }
  };

  const handleRefresh = async () => {
    await Promise.all([refreshDoctors(), refreshAppointments()]);
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{currentDoctor?.name || 'Doctor Queue'}</Text>
          <Text style={styles.subtitle}>
            {currentDoctor?.clinicName} · {waitingList.length} waiting
          </Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
          <LogOut size={18} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </View>

      {/* Queue Controls Bar */}
      <View style={styles.controlsBar}>
        <TouchableOpacity
          style={[styles.ctrlBtn, paused ? styles.resumeBtn : styles.pauseBtn]}
          onPress={() => currentDoctor && toggleDoctorQueuePause(currentDoctor.id)}
        >
          {paused ? (
            <Play size={15} color="#fff" />
          ) : (
            <Pause size={15} color="#92400e" />
          )}
          <Text style={[styles.ctrlBtnText, paused ? { color: '#fff' } : { color: '#92400e' }]}>
            {paused ? 'Resume Queue' : 'Pause Queue'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.walkInBtn}
          onPress={() => setShowWalkIn(true)}
        >
          <UserPlus size={15} color="#fff" />
          <Text style={[styles.ctrlBtnText, { color: '#fff' }]}>+ Add Walk-In</Text>
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={handleRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* Now Serving Spotlight */}
        <View style={styles.spotlightCard}>
          <View style={styles.spotlightTop}>
            <Text style={styles.spotlightLabel}>NOW SERVING</Text>
            {paused && <Text style={styles.pausedTag}>QUEUE PAUSED</Text>}
          </View>

          {nowServing ? (
            <>
              <View style={styles.servingRow}>
                <View style={styles.servingTokenBox}>
                  <Text style={styles.servingToken}>{nowServing.tokenNumber}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.servingName}>{nowServing.patientName}</Text>
                  <Text style={styles.servingMeta}>
                    {nowServing.isWalkIn ? 'Walk-In' : `Slot ${nowServing.startTime || nowServing.time}`}
                    {nowServing.patientPhone ? ` · ${nowServing.patientPhone}` : ''}
                  </Text>
                  {!!nowServing.symptomNote && (
                    <Text style={styles.servingSymptom} numberOfLines={2}>
                      {nowServing.symptomNote}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.servingActions}>
                <TouchableOpacity
                  style={styles.completeNextBtn}
                  onPress={() => handleAction(nowServing.id, 'complete-and-next')}
                  disabled={busyId === nowServing.id}
                >
                  {busyId === nowServing.id ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <>
                      <CheckCircle2 size={16} color="#fff" />
                      <Text style={styles.completeNextText}>Complete & Call Next</Text>
                    </>
                  )}
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.rxBtn}
                  onPress={() => setRxAppt(nowServing)}
                >
                  <FilePlus2 size={16} color={COLORS.primaryDark} />
                  <Text style={styles.rxBtnText}>Prescribe</Text>
                </TouchableOpacity>
              </View>
            </>
          ) : (
            <View style={styles.idleBox}>
              <Text style={styles.idleTitle}>No Patient in Cabin</Text>
              <Text style={styles.idleSub}>
                Tap "Call Now" on any waiting patient below to start their consultation.
              </Text>
            </View>
          )}
        </View>

        {/* Waiting List */}
        <Text style={styles.sectionTitle}>Waiting Queue ({waitingList.length})</Text>
        {waitingList.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>No patients currently waiting in today's queue.</Text>
          </View>
        ) : (
          waitingList.map((entry) => (
            <View key={entry.id} style={styles.queueCard}>
              <View style={styles.queueTop}>
                <View style={styles.tokenChip}>
                  <Text style={styles.tokenChipText}>{entry.tokenNumber || '—'}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.patientName}>{entry.patientName}</Text>
                  <Text style={styles.patientMeta}>
                    {entry.isWalkIn ? 'Walk-In' : `${entry.startTime || entry.time}`} ·{' '}
                    {entry.queueStatus === 'checked-in' ? 'Checked In ✓' : 'Waiting'}
                  </Text>
                  {!!entry.symptomNote && (
                    <Text style={styles.symptomNote} numberOfLines={1}>
                      {entry.symptomNote}
                    </Text>
                  )}
                </View>
              </View>

              <View style={styles.queueActionRow}>
                <TouchableOpacity
                  style={styles.callNowBtn}
                  onPress={() => handleAction(entry.id, 'call-now')}
                  disabled={busyId === entry.id}
                >
                  <Megaphone size={13} color="#fff" />
                  <Text style={styles.callNowText}>Call Now</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.smallOutlineBtn}
                  onPress={() => setRxAppt(entry)}
                >
                  <FilePlus2 size={13} color={COLORS.primary} />
                  <Text style={styles.smallOutlineText}>Rx</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.smallOutlineBtn}
                  onPress={() => handleAction(entry.id, 'skip')}
                  disabled={busyId === entry.id}
                >
                  <SkipForward size={13} color={COLORS.warning} />
                  <Text style={[styles.smallOutlineText, { color: COLORS.warning }]}>Skip</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.smallOutlineBtn}
                  onPress={() => handleAction(entry.id, 'no-show')}
                  disabled={busyId === entry.id}
                >
                  <UserX size={13} color={COLORS.danger} />
                  <Text style={[styles.smallOutlineText, { color: COLORS.danger }]}>No-Show</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}

        {/* Skipped List */}
        {skippedList.length > 0 && (
          <>
            <Text style={[styles.sectionTitle, { marginTop: 12 }]}>
              Skipped ({skippedList.length})
            </Text>
            {skippedList.map((entry) => (
              <View key={entry.id} style={styles.skippedRow}>
                <Text style={styles.skippedName}>
                  {entry.tokenNumber} · {entry.patientName}
                </Text>
                <TouchableOpacity
                  style={styles.recallBtn}
                  onPress={() => handleAction(entry.id, 'call-now')}
                >
                  <Text style={styles.recallText}>Call Now</Text>
                </TouchableOpacity>
              </View>
            ))}
          </>
        )}
      </ScrollView>

      {/* Add Walk-In Modal */}
      <Modal
        visible={showWalkIn}
        animationType="fade"
        transparent
        onRequestClose={() => setShowWalkIn(false)}
      >
        <View style={styles.overlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Register Desk Walk-In</Text>
              <TouchableOpacity onPress={() => setShowWalkIn(false)}>
                <X size={20} color={COLORS.textSecondary} />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.input}
              value={walkName}
              onChangeText={setWalkName}
              placeholder="Patient Full Name *"
            />
            <TextInput
              style={styles.input}
              value={walkPhone}
              onChangeText={setWalkPhone}
              placeholder="Phone Number (optional)"
              keyboardType="phone-pad"
            />
            <TextInput
              style={styles.input}
              value={walkNote}
              onChangeText={setWalkNote}
              placeholder="Reason / Symptoms (optional)"
            />
            <TouchableOpacity
              style={styles.modalSubmit}
              onPress={handleAddWalkIn}
              disabled={addingWalkIn}
            >
              {addingWalkIn ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.modalSubmitText}>Issue Token & Add to Queue</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  title: { fontSize: 18, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  logoutBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.bg,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  controlsBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: COLORS.card,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  ctrlBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
  },
  pauseBtn: { backgroundColor: COLORS.warningSoft, borderWidth: 1, borderColor: '#fde68a' },
  resumeBtn: { backgroundColor: COLORS.success },
  walkInBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: COLORS.accent,
  },
  ctrlBtnText: { fontSize: 13, fontWeight: '800' },
  content: { padding: 16, paddingBottom: 32 },
  spotlightCard: {
    backgroundColor: COLORS.darkCard,
    borderRadius: 20,
    padding: 16,
    marginBottom: 18,
  },
  spotlightTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  spotlightLabel: {
    fontSize: 11,
    fontWeight: '800',
    color: '#5eead4',
    letterSpacing: 1,
  },
  pausedTag: {
    backgroundColor: '#f59e0b',
    color: '#0f172a',
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  servingRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  servingTokenBox: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
  },
  servingToken: { color: '#fff', fontSize: 20, fontWeight: '900' },
  servingName: { color: '#fff', fontSize: 18, fontWeight: '800' },
  servingMeta: { color: '#94a3b8', fontSize: 12, marginTop: 2 },
  servingSymptom: { color: '#cbd5e1', fontSize: 12, marginTop: 4 },
  servingActions: { flexDirection: 'row', gap: 10 },
  completeNextBtn: {
    flex: 1.5,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
  },
  completeNextText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  rxBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: COLORS.primaryLight,
    paddingVertical: 12,
    borderRadius: 12,
  },
  rxBtnText: { color: COLORS.primaryDark, fontSize: 13, fontWeight: '800' },
  idleBox: { paddingVertical: 10 },
  idleTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  idleSub: { color: '#94a3b8', fontSize: 12, marginTop: 4 },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 10,
  },
  emptyCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  emptyText: { fontSize: 13, color: COLORS.textMuted },
  queueCard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 10,
  },
  queueTop: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  tokenChip: {
    backgroundColor: COLORS.primarySoft,
    borderWidth: 1,
    borderColor: '#99f6e4',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  tokenChipText: { fontSize: 14, fontWeight: '900', color: COLORS.primaryDark },
  patientName: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  patientMeta: { fontSize: 12, color: COLORS.textMuted },
  symptomNote: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
  queueActionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  callNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  callNowText: { color: '#fff', fontSize: 12, fontWeight: '800' },
  smallOutlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.bg,
  },
  smallOutlineText: { fontSize: 12, fontWeight: '700', color: COLORS.primary },
  skippedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.card,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    marginBottom: 8,
  },
  skippedName: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  recallBtn: {
    backgroundColor: COLORS.accentLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  recallText: { fontSize: 12, fontWeight: '700', color: COLORS.accent },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { backgroundColor: COLORS.card, borderRadius: 20, padding: 18 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  input: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.bg,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 10,
  },
  modalSubmit: {
    backgroundColor: COLORS.accent,
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  modalSubmitText: { color: '#fff', fontSize: 14, fontWeight: '800' },
});
