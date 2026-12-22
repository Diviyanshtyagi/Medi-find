import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { Building2, Volume2, PauseCircle, LogOut, Clock, Users } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAuth } from '../../context/AuthContext';
import { useAppointments } from '../../context/AppointmentsContext';
import { receptionApi } from '../../services/api';
import { getSocket } from '../../services/socket';
import { speakClinicAnnouncement } from '../../utils/voiceAlert';
import VoiceLanguageBar from '../../components/VoiceLanguageBar';

export default function HospitalReceptionScreen() {
  const { currentUser, logout } = useAuth();
  const { voiceLanguage, voiceMuted, changeVoiceLanguage, toggleVoiceMuted } =
    useAppointments();

  const [doctors, setDoctors] = useState([]);
  const [clinicName, setClinicName] = useState(currentUser?.clinicName || 'Clinic Reception');
  const [hospitalAddress, setHospitalAddress] = useState(currentUser?.hospitalAddress || '');
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());
  const [loading, setLoading] = useState(false);

  const lastCalledRef = useRef({});

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const fetchBoard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await receptionApi.getQueue();
      if (res?.clinicName) setClinicName(res.clinicName);
      if (res?.hospitalAddress) setHospitalAddress(res.hospitalAddress);
      const list = Array.isArray(res?.doctors) ? res.doctors : [];
      setDoctors(list);

      // Auto-announce when a doctor advances to a new token
      for (const card of list) {
        const currentToken = card.nowServing?.tokenNumber;
        if (currentToken && lastCalledRef.current[card.doctorId] !== currentToken) {
          const isInitialLoad = !(card.doctorId in lastCalledRef.current);
          lastCalledRef.current[card.doctorId] = currentToken;
          if (!isInitialLoad) {
            speakClinicAnnouncement({
              tokenNumber: currentToken,
              doctorName: card.doctorName,
              language: voiceLanguage,
            });
          }
        }
      }
    } catch (err) {
      console.warn('Reception fetch error:', err?.message);
    } finally {
      setLoading(false);
    }
  }, [voiceLanguage]);

  useEffect(() => {
    fetchBoard();
  }, [fetchBoard]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return undefined;

    const handleQueueUpdate = () => fetchBoard();
    const handleTokenCalled = (payload) => {
      fetchBoard();
      if (payload?.tokenNumber) {
        speakClinicAnnouncement({
          tokenNumber: payload.tokenNumber,
          doctorName: payload.doctorName || '',
          language: voiceLanguage,
          interrupt: true,
        });
      }
    };

    socket.on('queue:updated', handleQueueUpdate);
    socket.on('appointment:updated', handleQueueUpdate);
    socket.on('doctor:updated', handleQueueUpdate);
    socket.on('token:called', handleTokenCalled);

    return () => {
      socket.off('queue:updated', handleQueueUpdate);
      socket.off('appointment:updated', handleQueueUpdate);
      socket.off('doctor:updated', handleQueueUpdate);
      socket.off('token:called', handleTokenCalled);
    };
  }, [fetchBoard, voiceLanguage]);

  const handleTestVoice = () => {
    const sample = doctors.find((d) => d.nowServing) || doctors[0];
    speakClinicAnnouncement({
      tokenNumber: sample?.nowServing?.tokenNumber || 'T-06',
      doctorName: sample?.doctorName || 'Sharma',
      language: voiceLanguage,
      interrupt: true,
    });
  };

  return (
    <SafeAreaView style={styles.safe}>
      {/* Reception Header */}
      <View style={styles.header}>
        <View style={styles.clinicLeft}>
          <View style={styles.clinicBadge}>
            <Building2 size={20} color="#5eead4" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.clinicName} numberOfLines={1}>
              {clinicName}
            </Text>
            <Text style={styles.clinicSub} numberOfLines={1}>
              {hospitalAddress || 'Locked Reception Live Queue Board'}
            </Text>
          </View>
        </View>

        <View style={styles.headerRight}>
          <View style={styles.clockBox}>
            <Clock size={12} color="#5eead4" />
            <Text style={styles.clockText}>{clock}</Text>
          </View>
          <TouchableOpacity style={styles.logoutBtn} onPress={logout}>
            <LogOut size={16} color="#f87171" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Voice Controls */}
      <View style={styles.voiceBar}>
        <VoiceLanguageBar
          language={voiceLanguage}
          onChangeLanguage={changeVoiceLanguage}
          muted={voiceMuted}
          onToggleMute={toggleVoiceMuted}
          dark
        />
        <TouchableOpacity style={styles.testBtn} onPress={handleTestVoice}>
          <Volume2 size={14} color="#0f172a" />
          <Text style={styles.testBtnText}>Test Voice</Text>
        </TouchableOpacity>
      </View>

      {/* Doctor Token Cards */}
      <ScrollView
        contentContainerStyle={styles.board}
        refreshControl={
          <RefreshControl refreshing={loading} onRefresh={fetchBoard} tintColor="#5eead4" />
        }
      >
        {doctors.length === 0 ? (
          <View style={styles.emptyCard}>
            <Users size={38} color="#64748b" />
            <Text style={styles.emptyTitle}>No Active Clinic Queues Today</Text>
            <Text style={styles.emptySub}>
              Only doctors assigned to {clinicName} appear on this reception screen.
            </Text>
          </View>
        ) : (
          doctors.map((card) => (
            <View key={card.doctorId} style={styles.docCard}>
              <View style={styles.docTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.docName}>{card.doctorName}</Text>
                  <Text style={styles.docSpec}>{card.specialty}</Text>
                </View>

                <View
                  style={[
                    styles.statusTag,
                    card.queuePaused
                      ? styles.tagPaused
                      : card.nowServing
                        ? styles.tagServing
                        : styles.tagReady,
                  ]}
                >
                  <Text style={styles.statusTagText}>
                    {card.queuePaused
                      ? 'PAUSED'
                      : card.nowServing
                        ? 'SERVING'
                        : 'AVAILABLE'}
                  </Text>
                </View>
              </View>

              {card.queuePaused && (
                <View style={styles.pauseBanner}>
                  <PauseCircle size={15} color="#fbbf24" />
                  <Text style={styles.pauseBannerText}>
                    Temporarily Paused / Short Break
                  </Text>
                </View>
              )}

              <View style={styles.tokenSplit}>
                <View style={styles.nowBox}>
                  <Text style={styles.nowLabel}>NOW SERVING</Text>
                  <Text style={styles.nowToken}>
                    {card.nowServing?.tokenNumber || '—'}
                  </Text>
                  <Text style={styles.nowPatient} numberOfLines={1}>
                    {card.nowServing?.maskedName || 'Ready for next patient'}
                  </Text>
                </View>

                <View style={styles.nextBox}>
                  <Text style={styles.nextLabel}>
                    UP NEXT ({card.waitingCount || 0} waiting)
                  </Text>
                  {(card.upNext || []).length === 0 ? (
                    <Text style={styles.noneNext}>No waiting tokens</Text>
                  ) : (
                    card.upNext.map((entry) => (
                      <View key={entry.id} style={styles.nextRow}>
                        <Text style={styles.nextToken}>{entry.tokenNumber}</Text>
                        <Text style={styles.nextName} numberOfLines={1}>
                          {entry.maskedName}
                        </Text>
                      </View>
                    ))
                  )}
                </View>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0f172a' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: '#1e293b',
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
    gap: 10,
  },
  clinicLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  clinicBadge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: '#0f766e',
    alignItems: 'center',
    justifyContent: 'center',
  },
  clinicName: { fontSize: 17, fontWeight: '900', color: '#ffffff' },
  clinicSub: { fontSize: 11, color: '#94a3b8' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  clockBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#0f172a',
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#334155',
  },
  clockText: { color: '#5eead4', fontSize: 11, fontWeight: '800' },
  logoutBtn: {
    padding: 9,
    borderRadius: 10,
    backgroundColor: '#0f172a',
    borderWidth: 1,
    borderColor: '#334155',
  },
  voiceBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#0f172a',
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  testBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#5eead4',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 10,
  },
  testBtnText: { fontSize: 11, fontWeight: '800', color: '#0f172a' },
  board: { padding: 16, paddingBottom: 32 },
  emptyCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 32,
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#ffffff' },
  emptySub: { fontSize: 12, color: '#94a3b8', textAlign: 'center' },
  docCard: {
    backgroundColor: '#1e293b',
    borderRadius: 20,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#334155',
  },
  docTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  docName: { fontSize: 18, fontWeight: '800', color: '#ffffff' },
  docSpec: { fontSize: 12, color: '#5eead4', fontWeight: '600' },
  statusTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  tagServing: { backgroundColor: COLORS.primary },
  tagPaused: { backgroundColor: COLORS.warning },
  tagReady: { backgroundColor: COLORS.accent },
  statusTagText: { color: '#fff', fontSize: 10, fontWeight: '900', letterSpacing: 0.6 },
  pauseBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderRadius: 10,
    padding: 8,
    marginBottom: 10,
  },
  pauseBannerText: { color: '#fbbf24', fontSize: 12, fontWeight: '700' },
  tokenSplit: { flexDirection: 'row', gap: 10 },
  nowBox: {
    flex: 1,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#0d9488',
    alignItems: 'center',
  },
  nowLabel: { fontSize: 10, fontWeight: '800', color: '#5eead4', letterSpacing: 0.8 },
  nowToken: { fontSize: 34, fontWeight: '900', color: '#ffffff', marginVertical: 4 },
  nowPatient: { fontSize: 12, color: '#cbd5e1', fontWeight: '600' },
  nextBox: {
    flex: 1.15,
    backgroundColor: '#0f172a',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#334155',
  },
  nextLabel: {
    fontSize: 10,
    fontWeight: '800',
    color: '#94a3b8',
    letterSpacing: 0.5,
    marginBottom: 8,
  },
  noneNext: { fontSize: 12, color: '#64748b', marginTop: 8 },
  nextRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 5,
    borderBottomWidth: 1,
    borderBottomColor: '#1e293b',
  },
  nextToken: { fontSize: 13, fontWeight: '900', color: '#5eead4' },
  nextName: { fontSize: 12, color: '#e2e8f0', flex: 1 },
});
