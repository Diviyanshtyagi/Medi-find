import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { appointmentsApi, queueApi, paymentsApi } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from './AuthContext';
import { useDoctors } from './DoctorsContext';
import { getActivePatientTrackers, getDoctorTodayQueue } from '../utils/queue';
import { getTravelEstimate } from '../utils/distance';
import {
  getVoicePreferences,
  setVoiceLanguage as persistVoiceLanguage,
  setVoiceMuted as persistVoiceMuted,
  speakPatientQueueAlert,
} from '../utils/voiceAlert';
import { sendLocalAlert, requestNotificationPermissions } from '../utils/notifications';

const AppointmentsContext = createContext(null);

export function AppointmentsProvider({ children }) {
  const { currentUser } = useAuth();
  const { doctors, refreshDoctors } = useDoctors();

  const [appointments, setAppointments] = useState([]);
  const [trackerAppointments, setTrackerAppointments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [voiceLanguage, setVoiceLanguageState] = useState('hi');
  const [voiceMuted, setVoiceMutedState] = useState(false);
  const [leaveAlertBanner, setLeaveAlertBanner] = useState(null);

  // Track which alerts already fired so live socket updates don't repeat them endlessly
  const firedAlertsRef = useRef(new Set());
  const refreshTimerRef = useRef(null);

  useEffect(() => {
    getVoicePreferences().then((prefs) => {
      setVoiceLanguageState(prefs.language);
      setVoiceMutedState(prefs.muted);
    });
  }, []);

  useEffect(() => {
    if (currentUser?.role === 'patient') {
      requestNotificationPermissions();
    }
  }, [currentUser?.role]);

  const changeVoiceLanguage = useCallback(async (lang) => {
    setVoiceLanguageState(lang);
    await persistVoiceLanguage(lang);
  }, []);

  const toggleVoiceMuted = useCallback(async () => {
    setVoiceMutedState((prev) => {
      const next = !prev;
      persistVoiceMuted(next);
      return next;
    });
  }, []);

  const refreshAppointments = useCallback(async () => {
    if (!currentUser || currentUser.role === 'hospital') {
      setAppointments([]);
      setTrackerAppointments([]);
      return [];
    }
    setLoading(true);
    try {
      const res = await appointmentsApi.list();
      const list = Array.isArray(res?.appointments) ? res.appointments : [];
      setAppointments(list);

      if (currentUser.role === 'patient') {
        try {
          const trackersRes = await queueApi.getMyTrackers();
          const clinicQueues = Array.isArray(trackersRes?.doctors)
            ? trackersRes.doctors
            : [];
          const flattened = [];
          for (const docSnapshot of clinicQueues) {
            for (const entry of docSnapshot.queue || []) {
              flattened.push({
                ...entry,
                doctorId: docSnapshot.doctorId,
                doctorName: docSnapshot.doctorName,
                specialty: docSnapshot.specialty,
                clinicName: docSnapshot.clinicName,
                queuePaused: docSnapshot.queuePaused,
                date: new Date().toISOString().slice(0, 10),
              });
            }
          }
          setTrackerAppointments(flattened);
        } catch {
          setTrackerAppointments([]);
        }
      }
      return list;
    } catch (err) {
      console.warn('refreshAppointments error:', err?.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    refreshAppointments();
  }, [refreshAppointments]);

  const scheduleRefresh = useCallback(() => {
    if (refreshTimerRef.current) clearTimeout(refreshTimerRef.current);
    refreshTimerRef.current = setTimeout(() => {
      refreshAppointments();
      if (currentUser?.role === 'patient' || currentUser?.role === 'doctor') {
        refreshDoctors();
      }
    }, 180);
  }, [refreshAppointments, refreshDoctors, currentUser?.role]);

  useEffect(() => {
    if (!currentUser) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    const handleApptUpdated = () => scheduleRefresh();
    const handleQueueUpdated = () => scheduleRefresh();
    const handleTokenCalled = (payload) => {
      scheduleRefresh();
      if (
        currentUser.role === 'patient' &&
        payload?.patientId &&
        payload.patientId === currentUser.id
      ) {
        const key = `called_${payload.appointmentId}_${payload.tokenNumber}`;
        if (!firedAlertsRef.current.has(key)) {
          firedAlertsRef.current.add(key);
          speakPatientQueueAlert({
            type: 'turn',
            tokenNumber: payload.tokenNumber,
            doctorName: payload.doctorName,
            clinicName: payload.clinicName,
            language: voiceLanguage,
            interrupt: true,
          });
          sendLocalAlert({
            title: `Token ${payload.tokenNumber} Called!`,
            body: `Please proceed to ${payload.doctorName}'s room (${payload.clinicName || 'Clinic'}).`,
            data: { type: 'queue', appointmentId: payload.appointmentId },
          });
        }
      }
    };

    socket.on('appointment:updated', handleApptUpdated);
    socket.on('queue:updated', handleQueueUpdated);
    socket.on('token:called', handleTokenCalled);

    return () => {
      socket.off('appointment:updated', handleApptUpdated);
      socket.off('queue:updated', handleQueueUpdated);
      socket.off('token:called', handleTokenCalled);
    };
  }, [currentUser, scheduleRefresh, voiceLanguage]);

  // Combined clinic snapshot so patient tracker knows every token ahead for their active doctors
  const mergedForTracking = useMemo(() => {
    const byId = new Map();
    for (const t of trackerAppointments) {
      byId.set(t.id, t);
    }
    for (const a of appointments) {
      byId.set(a.id, a);
    }
    return Array.from(byId.values());
  }, [trackerAppointments, appointments]);

  const activeTrackers = useMemo(() => {
    if (!currentUser || currentUser.role !== 'patient') return [];
    const base = getActivePatientTrackers(currentUser.id, mergedForTracking, doctors);
    const patientCoords = currentUser?.location?.coordinates;

    return base.map((tracker) => {
      const doctor = doctors.find((d) => d.id === tracker.doctorId) || tracker.doctor;
      const clinicCoords = doctor?.coordinates;
      const estimate =
        patientCoords?.lat != null && clinicCoords?.lat != null
          ? getTravelEstimate(patientCoords, clinicCoords)
          : null;
      const travelMinutes = estimate?.travelMinutes ?? null;
      const distanceKm = estimate?.distanceKm ?? null;
      const shouldLeaveNow =
        travelMinutes != null &&
        tracker.myStatus !== 'in-consultation' &&
        tracker.estWaitMinutes <= travelMinutes + 5;

      return {
        ...tracker,
        doctor,
        distanceKm,
        travelMinutes,
        shouldLeaveNow,
      };
    });
  }, [currentUser, mergedForTracking, doctors]);

  // Automatic voice + local notifications for turn / 1-ahead / paused / Time-to-Leave
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'patient') return;

    let latestBanner = null;

    for (const tracker of activeTrackers) {
      const docName = tracker.doctorName || tracker.doctor?.name || 'Doctor';
      const clinicName = tracker.clinicName || tracker.doctor?.clinicName || 'Clinic';

      if (tracker.myStatus === 'in-consultation') {
        const key = `turn_${tracker.myAppointment.id}`;
        if (!firedAlertsRef.current.has(key)) {
          firedAlertsRef.current.add(key);
          speakPatientQueueAlert({
            type: 'turn',
            tokenNumber: tracker.myToken,
            doctorName: docName,
            clinicName,
            language: voiceLanguage,
            interrupt: true,
          });
          sendLocalAlert({
            title: `Your Turn Now (${tracker.myToken})`,
            body: `Please enter ${docName}'s consultation room.`,
          });
        }
      } else if (tracker.patientsAhead === 1) {
        const key = `next_${tracker.myAppointment.id}`;
        if (!firedAlertsRef.current.has(key)) {
          firedAlertsRef.current.add(key);
          speakPatientQueueAlert({
            type: 'next',
            tokenNumber: tracker.myToken,
            doctorName: docName,
            clinicName,
            language: voiceLanguage,
          });
          sendLocalAlert({
            title: `Up Next: ${tracker.myToken}`,
            body: `Only 1 patient ahead of you for ${docName}.`,
          });
        }
      }

      if (tracker.doctor?.queuePaused) {
        const key = `paused_${tracker.doctorId}`;
        if (!firedAlertsRef.current.has(key)) {
          firedAlertsRef.current.add(key);
          speakPatientQueueAlert({
            type: 'paused',
            tokenNumber: tracker.myToken,
            doctorName: docName,
            clinicName,
            language: voiceLanguage,
          });
        }
      }

      if (tracker.shouldLeaveNow) {
        latestBanner = {
          appointmentId: tracker.myAppointment.id,
          tokenNumber: tracker.myToken,
          doctorName: docName,
          clinicName,
          coordinates: tracker.doctor?.coordinates,
          travelMinutes: tracker.travelMinutes,
          estWaitMinutes: tracker.estWaitMinutes,
        };

        const key = `leave_${tracker.myAppointment.id}`;
        if (!firedAlertsRef.current.has(key)) {
          firedAlertsRef.current.add(key);
          speakPatientQueueAlert({
            type: 'leave_now',
            tokenNumber: tracker.myToken,
            doctorName: docName,
            clinicName,
            travelMinutes: tracker.travelMinutes,
            etaMinutes: tracker.estWaitMinutes,
            language: voiceLanguage,
          });
          sendLocalAlert({
            title: `Time to Leave for ${clinicName}!`,
            body: `Token ${tracker.myToken} in ~${tracker.estWaitMinutes} min · Drive time ~${tracker.travelMinutes} min.`,
          });
        }
      }
    }

    setLeaveAlertBanner(latestBanner);
  }, [activeTrackers, currentUser, voiceLanguage]);

  const getDoctorQueue = useCallback(
    (doctorId) => getDoctorTodayQueue(doctorId, mergedForTracking),
    [mergedForTracking]
  );

  // Patient & Doctor Actions
  const bookAppointment = useCallback(
    async (payload) => {
      const res = await appointmentsApi.create(payload);
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const createPaymentOrder = useCallback(async (payload) => {
    return paymentsApi.createOrder(payload);
  }, []);

  const verifyPayment = useCallback(
    async (payload) => {
      const res = await paymentsApi.verify(payload);
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const joinWalkInQueue = useCallback(
    async (payload) => {
      const res = await queueApi.joinWalkIn(payload);
      await refreshAppointments();
      return res;
    },
    [refreshAppointments]
  );

  const markCompleted = useCallback(
    async (appointmentId) => {
      const res = await appointmentsApi.updateStatus(appointmentId, 'completed');
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const cancelAppointment = useCallback(
    async (appointmentId) => {
      const res = await appointmentsApi.updateStatus(appointmentId, 'cancelled');
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const savePrescription = useCallback(
    async (appointmentId, prescription) => {
      const res = await appointmentsApi.savePrescription(appointmentId, prescription);
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const runQueueAction = useCallback(
    async (appointmentId, action) => {
      const res = await queueApi.updateQueueStatus(appointmentId, action);
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  const markAppointmentPaid = useCallback(
    async (appointmentId) => {
      const res = await paymentsApi.markPaid(appointmentId);
      await refreshAppointments();
      return res?.appointment;
    },
    [refreshAppointments]
  );

  return (
    <AppointmentsContext.Provider
      value={{
        appointments,
        trackerAppointments,
        mergedForTracking,
        activeTrackers,
        leaveAlertBanner,
        dismissLeaveAlertBanner: () => setLeaveAlertBanner(null),
        loading,
        voiceLanguage,
        voiceMuted,
        changeVoiceLanguage,
        toggleVoiceMuted,
        refreshAppointments,
        getDoctorQueue,
        bookAppointment,
        createPaymentOrder,
        verifyPayment,
        joinWalkInQueue,
        markCompleted,
        cancelAppointment,
        savePrescription,
        runQueueAction,
        markAppointmentPaid,
      }}
    >
      {children}
    </AppointmentsContext.Provider>
  );
}

export function useAppointments() {
  const ctx = useContext(AppointmentsContext);
  if (!ctx) throw new Error('useAppointments must be used inside AppointmentsProvider');
  return ctx;
}
