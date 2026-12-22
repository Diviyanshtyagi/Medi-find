import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import {
  Radio,
  Navigation,
  Clock,
  PauseCircle,
  CheckCircle2,
  X,
  Volume2,
  MapPin,
} from 'lucide-react-native';
import { COLORS } from '../theme/colors';
import { useAuth } from '../context/AuthContext';
import { useAppointments } from '../context/AppointmentsContext';
import { maskPatientName } from '../utils/queue';
import { formatDistanceKm, openDirectionsToClinic } from '../utils/distance';
import { speakPatientQueueAlert } from '../utils/voiceAlert';
import VoiceLanguageBar from './VoiceLanguageBar';

export default function LiveQueueModal({ visible, onClose }) {
  const { currentUser } = useAuth();
  const {
    activeTrackers,
    voiceLanguage,
    voiceMuted,
    changeVoiceLanguage,
    toggleVoiceMuted,
    runQueueAction,
  } = useAppointments();

  const [busyId, setBusyId] = useState(null);

  const handleCheckIn = async (appointmentId) => {
    setBusyId(appointmentId);
    try {
      await runQueueAction(appointmentId, 'check-in');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.liveBadge}>
                <Radio size={18} color={COLORS.danger} />
              </View>
              <View>
                <Text style={styles.title}>Live Queue Tracker</Text>
                <Text style={styles.subtitle}>Real-time clinic position & voice alerts</Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Voice Alert Controls */}
          <View style={styles.voiceBox}>
            <VoiceLanguageBar
              language={voiceLanguage}
              onChangeLanguage={changeVoiceLanguage}
              muted={voiceMuted}
              onToggleMute={toggleVoiceMuted}
            />
            <TouchableOpacity
              style={styles.testVoiceBtn}
              onPress={() =>
                speakPatientQueueAlert({
                  type: 'test',
                  tokenNumber: activeTrackers[0]?.myToken,
                  language: voiceLanguage,
                  interrupt: true,
                })
              }
            >
              <Volume2 size={14} color={COLORS.primaryDark} />
              <Text style={styles.testVoiceText}>Test Voice</Text>
            </TouchableOpacity>
          </View>

          <ScrollView showsVerticalScrollIndicator={false}>
            {activeTrackers.length === 0 ? (
              <View style={styles.emptyBox}>
                <Clock size={36} color={COLORS.textMuted} />
                <Text style={styles.emptyTitle}>No Active Queue Tokens Today</Text>
                <Text style={styles.emptyBody}>
                  Book a consultation for today or join a doctor's Walk-In Queue to track your live token & receive Time-to-Leave alerts.
                </Text>
              </View>
            ) : (
              activeTrackers.map((tracker) => {
                const appt = tracker.myAppointment;
                const patientCoords = currentUser?.location?.coordinates;
                const clinicCoords = tracker.doctor?.coordinates;

                return (
                  <View key={appt.id} style={styles.trackerCard}>
                    <View style={styles.docRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.docName}>{tracker.doctorName}</Text>
                        <Text style={styles.clinicSub}>
                          {tracker.clinicName} · {tracker.doctor?.specialty}
                        </Text>
                      </View>
                      {tracker.queuePaused && (
                        <View style={styles.pausedPill}>
                          <PauseCircle size={13} color={COLORS.warning} />
                          <Text style={styles.pausedText}>Paused</Text>
                        </View>
                      )}
                    </View>

                    {/* Spotlight Metrics */}
                    <View style={styles.metricsRow}>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Now Serving</Text>
                        <Text style={styles.metricVal}>
                          {tracker.nowServing?.tokenNumber || tracker.upNext?.tokenNumber || '—'}
                        </Text>
                      </View>
                      <View style={[styles.metricBox, styles.metricHighlight]}>
                        <Text style={[styles.metricLabel, { color: COLORS.primaryDark }]}>
                          Your Token
                        </Text>
                        <Text style={[styles.metricVal, { color: COLORS.primaryDark }]}>
                          {tracker.myToken}
                        </Text>
                      </View>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Patients Ahead</Text>
                        <Text style={styles.metricVal}>{tracker.patientsAhead}</Text>
                      </View>
                      <View style={styles.metricBox}>
                        <Text style={styles.metricLabel}>Est. Wait</Text>
                        <Text style={styles.metricVal}>~{tracker.estWaitMinutes}m</Text>
                      </View>
                    </View>

                    {/* Smart Travel ETA & Time to Leave Banner */}
                    {tracker.travelMinutes != null && (
                      <View
                        style={[
                          styles.travelBanner,
                          tracker.shouldLeaveNow ? styles.leaveNowBanner : styles.travelInfoBanner,
                        ]}
                      >
                        <View style={{ flex: 1 }}>
                          <Text
                            style={[
                              styles.travelTitle,
                              tracker.shouldLeaveNow && { color: '#9a3412' },
                            ]}
                          >
                            {tracker.shouldLeaveNow
                              ? 'Time to Leave Now!'
                              : `Estimated Travel: ~${tracker.travelMinutes} min (${formatDistanceKm(
                                  tracker.distanceKm
                                )})`}
                          </Text>
                          <Text style={styles.travelSub}>
                            {tracker.shouldLeaveNow
                              ? `Token due in ~${tracker.estWaitMinutes} min · Drive time ~${tracker.travelMinutes} min`
                              : 'You will hear a Hindi/English voice alert when it is time to head out.'}
                          </Text>
                        </View>

                        <View style={styles.travelActions}>
                          <TouchableOpacity
                            style={styles.navBtn}
                            onPress={() =>
                              openDirectionsToClinic(
                                clinicCoords,
                                tracker.clinicName,
                                patientCoords
                              )
                            }
                          >
                            <Navigation size={14} color="#fff" />
                            <Text style={styles.navBtnText}>Navigate</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            style={styles.speakLeaveBtn}
                            onPress={() =>
                              speakPatientQueueAlert({
                                type: 'leave_now',
                                tokenNumber: tracker.myToken,
                                doctorName: tracker.doctorName,
                                clinicName: tracker.clinicName,
                                travelMinutes: tracker.travelMinutes,
                                etaMinutes: tracker.estWaitMinutes,
                                language: voiceLanguage,
                                interrupt: true,
                              })
                            }
                          >
                            <Volume2 size={14} color={COLORS.accent} />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}

                    {/* Check In CTA */}
                    {tracker.myStatus === 'waiting' && (
                      <TouchableOpacity
                        style={styles.checkInBtn}
                        onPress={() => handleCheckIn(appt.id)}
                        disabled={busyId === appt.id}
                      >
                        {busyId === appt.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <>
                            <CheckCircle2 size={16} color="#fff" />
                            <Text style={styles.checkInText}>
                              I've Arrived — Check In at Clinic
                            </Text>
                          </>
                        )}
                      </TouchableOpacity>
                    )}

                    {/* Privacy-Safe Live Queue List */}
                    <Text style={styles.queueListLabel}>
                      Live Waiting List ({tracker.totalWaiting} in queue)
                    </Text>
                    {tracker.queueList.map((entry) => {
                      const isMe = entry.id === appt.id;
                      return (
                        <View
                          key={entry.id}
                          style={[styles.queueRow, isMe && styles.queueRowMe]}
                        >
                          <View style={styles.tokenBadge}>
                            <Text style={styles.tokenBadgeText}>
                              {entry.tokenNumber || '—'}
                            </Text>
                          </View>
                          <Text style={styles.queueName} numberOfLines={1}>
                            {isMe
                              ? `${entry.patientName} (You)`
                              : maskPatientName(entry.patientName)}
                          </Text>
                          <View style={styles.statusChip}>
                            <Text style={styles.statusChipText}>
                              {entry.queueStatus || 'waiting'}
                            </Text>
                          </View>
                        </View>
                      );
                    })}

                    {tracker.travelMinutes == null && (
                      <View style={styles.noGpsRow}>
                        <MapPin size={13} color={COLORS.textMuted} />
                        <Text style={styles.noGpsText}>
                          Set your GPS location on the Home tab to enable smart Time-to-Leave alerts.
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })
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
    padding: 18,
    maxHeight: '90%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  liveBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: COLORS.dangerSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 12, color: COLORS.textMuted },
  closeBtn: { padding: 8, borderRadius: 10, backgroundColor: COLORS.borderLight },
  voiceBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    marginBottom: 14,
  },
  testVoiceBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
  },
  testVoiceText: { fontSize: 11, fontWeight: '700', color: COLORS.primaryDark },
  emptyBox: { alignItems: 'center', paddingVertical: 36, paddingHorizontal: 18, gap: 10 },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  emptyBody: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', lineHeight: 19 },
  trackerCard: {
    backgroundColor: COLORS.bg,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: 14,
    marginBottom: 14,
  },
  docRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  docName: { fontSize: 16, fontWeight: '800', color: COLORS.text },
  clinicSub: { fontSize: 12, color: COLORS.textMuted, marginTop: 2 },
  pausedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warningSoft,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  pausedText: { fontSize: 11, fontWeight: '700', color: COLORS.warning },
  metricsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  metricBox: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingVertical: 10,
    alignItems: 'center',
  },
  metricHighlight: {
    backgroundColor: COLORS.primarySoft,
    borderColor: '#99f6e4',
  },
  metricLabel: { fontSize: 10, fontWeight: '600', color: COLORS.textMuted },
  metricVal: { fontSize: 17, fontWeight: '900', color: COLORS.text, marginTop: 2 },
  travelBanner: {
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    marginBottom: 12,
    gap: 10,
  },
  leaveNowBanner: {
    backgroundColor: '#ffedd5',
    borderColor: '#fdba74',
  },
  travelInfoBanner: {
    backgroundColor: COLORS.accentLight,
    borderColor: '#bae6fd',
  },
  travelTitle: { fontSize: 13, fontWeight: '800', color: '#0369a1' },
  travelSub: { fontSize: 11, color: COLORS.textSecondary, marginTop: 2 },
  travelActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  navBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: COLORS.accent,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  navBtnText: { color: '#fff', fontSize: 12, fontWeight: '700' },
  speakLeaveBtn: {
    padding: 8,
    borderRadius: 10,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#bae6fd',
  },
  checkInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: 12,
    marginBottom: 12,
  },
  checkInText: { color: '#fff', fontSize: 13, fontWeight: '800' },
  queueListLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  queueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.card,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    marginBottom: 6,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  queueRowMe: {
    backgroundColor: COLORS.primarySoft,
    borderColor: '#5eead4',
  },
  tokenBadge: {
    backgroundColor: COLORS.darkCard,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  tokenBadgeText: { color: '#fff', fontSize: 11, fontWeight: '800' },
  queueName: { flex: 1, fontSize: 12, fontWeight: '600', color: COLORS.text },
  statusChip: {
    backgroundColor: COLORS.borderLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  statusChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'capitalize',
  },
  noGpsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  noGpsText: { flex: 1, fontSize: 11, color: COLORS.textMuted },
});
