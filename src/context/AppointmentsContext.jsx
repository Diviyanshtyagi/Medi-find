import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { useDoctors } from './DoctorsContext';
import { appointmentsApi, queueApi, paymentsApi, reviewsApi, isServerlessMode } from '../services/api';
import { getSocket } from '../services/socket';

const AppointmentsContext = createContext(null);

export function AppointmentsProvider({ children }) {
  const { currentUser } = useAuth();
  const { applyDoctorUpdate } = useDoctors();
  const [appointments, setAppointments] = useState([]);
  const [clinicQueues, setClinicQueues] = useState([]);

  const refreshClinicQueues = useCallback(async () => {
    if (currentUser?.role !== 'patient') return;
    try {
      const res = await queueApi.getMyTrackers();
      setClinicQueues(res.doctors || []);
    } catch (err) {
      console.error('Failed to refresh live clinic queues:', err);
    }
  }, [currentUser?.role]);

  const refreshAppointments = useCallback(async () => {
    if (!currentUser || currentUser.role === 'hospital') {
      setAppointments([]);
      setClinicQueues([]);
      return;
    }

    try {
      const res = await appointmentsApi.list();
      setAppointments(res.appointments || []);
      if (currentUser.role === 'patient') {
        await refreshClinicQueues();
      }
    } catch (err) {
      console.error('Failed to load appointments:', err);
    }
  }, [currentUser, refreshClinicQueues]);

  useEffect(() => {
    refreshAppointments();
  }, [refreshAppointments]);

  // Real-time Socket.io synchronization
  useEffect(() => {
    if (!currentUser) return;

    const socket = getSocket();

    function handleAppointmentUpdated({ appointment }) {
      if (!appointment) return;

      const belongsToUser =
        (currentUser.role === 'patient' && appointment.patientId === currentUser.id) ||
        (currentUser.role === 'doctor' && appointment.doctorId === currentUser.doctorId);

      if (belongsToUser) {
        setAppointments((prev) => {
          const exists = prev.some((a) => a.id === appointment.id);
          return exists
            ? prev.map((a) => (a.id === appointment.id ? appointment : a))
            : [...prev, appointment];
        });
      }

      if (currentUser.role === 'patient') {
        refreshClinicQueues();
      }
    }

    function handleQueueUpdated() {
      refreshAppointments();
    }

    function handleTokenCalled() {
      refreshAppointments();
    }

    socket.on('appointment:updated', handleAppointmentUpdated);
    socket.on('queue:updated', handleQueueUpdated);
    socket.on('token:called', handleTokenCalled);

    const pollId = isServerlessMode()
      ? setInterval(() => {
          refreshAppointments();
        }, 12000)
      : null;

    return () => {
      if (pollId) clearInterval(pollId);
      socket.off('appointment:updated', handleAppointmentUpdated);
      socket.off('queue:updated', handleQueueUpdated);
      socket.off('token:called', handleTokenCalled);
    };
  }, [currentUser, refreshAppointments, refreshClinicQueues]);

  const addAppointment = useCallback(
    async (newAppt) => {
      const res = await appointmentsApi.create({
        doctorId: newAppt.doctorId,
        date: newAppt.date,
        startTime: newAppt.time || newAppt.startTime,
        duration: newAppt.duration,
        patientName: newAppt.patientName,
        patientPhone: newAppt.phone || newAppt.patientPhone,
        symptomNote: newAppt.symptomNote,
      });

      const created = res.appointment;
      if (created) {
        setAppointments((prev) => {
          const exists = prev.some((a) => a.id === created.id);
          return exists ? prev : [...prev, created];
        });
      }
      if (currentUser?.role === 'patient') {
        refreshClinicQueues();
      }
      return created;
    },
    [currentUser?.role, refreshClinicQueues]
  );

  const addWalkInPatient = useCallback(
    async ({ doctor, patientName, phone, symptomNote, duration = 30 }) => {
      const res = await queueApi.joinWalkIn({
        doctorId: doctor.id,
        patientName,
        patientPhone: phone,
        symptomNote,
        duration,
      });
      await refreshAppointments();
      return res.tokenNumber || res.appointment?.tokenNumber || '';
    },
    [refreshAppointments]
  );

  const completeAppointment = useCallback(async (appointmentId) => {
    const res = await appointmentsApi.updateStatus(appointmentId, 'completed');
    if (res.appointment) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? res.appointment : a))
      );
    }
    return res.appointment;
  }, []);

  const cancelAppointment = useCallback(async (appointmentId) => {
    const res = await appointmentsApi.updateStatus(appointmentId, 'cancelled');
    if (res.appointment) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? res.appointment : a))
      );
    }
    return res.appointment;
  }, []);

  const checkInAppointment = useCallback(
    async (appointmentId) => {
      const res = await queueApi.updateQueueStatus(appointmentId, 'check-in');
      if (res.appointment) {
        setAppointments((prev) =>
          prev.map((a) => (a.id === appointmentId ? res.appointment : a))
        );
      }
      if (currentUser?.role === 'patient') {
        refreshClinicQueues();
      }
      return res.appointment;
    },
    [currentUser?.role, refreshClinicQueues]
  );

  const callPatientNow = useCallback(
    async (_doctorId, targetAppointmentId) => {
      await queueApi.updateQueueStatus(targetAppointmentId, 'call-now');
      await refreshAppointments();
    },
    [refreshAppointments]
  );

  const completeAndCallNext = useCallback(
    async (_doctorId, currentAppointmentId) => {
      await queueApi.updateQueueStatus(currentAppointmentId, 'complete-and-next');
      await refreshAppointments();
    },
    [refreshAppointments]
  );

  const skipMoveDown = useCallback(
    async (_doctorId, appointmentId) => {
      await queueApi.updateQueueStatus(appointmentId, 'skip');
      await refreshAppointments();
    },
    [refreshAppointments]
  );

  const markNoShow = useCallback(
    async (appointmentId) => {
      await queueApi.updateQueueStatus(appointmentId, 'no-show');
      await refreshAppointments();
    },
    [refreshAppointments]
  );

  const savePrescription = useCallback(async (appointmentId, prescriptionData) => {
    const res = await appointmentsApi.savePrescription(appointmentId, prescriptionData);
    if (res.appointment) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? res.appointment : a))
      );
    }
    return res.appointment;
  }, []);

  const createPaymentOrder = useCallback((payload) => {
    return paymentsApi.createOrder(payload);
  }, []);

  const verifyPayment = useCallback(
    async (payload) => {
      const res = await paymentsApi.verify(payload);
      if (res.appointment) {
        setAppointments((prev) => {
          const exists = prev.some((a) => a.id === res.appointment.id);
          return exists
            ? prev.map((a) => (a.id === res.appointment.id ? res.appointment : a))
            : [...prev, res.appointment];
        });
      }
      if (currentUser?.role === 'patient') {
        refreshClinicQueues();
      }
      return res.appointment;
    },
    [currentUser?.role, refreshClinicQueues]
  );

  const refundAppointmentPayment = useCallback(
    async (appointmentId) => {
      const res = await paymentsApi.refund(appointmentId);
      if (res.appointment) {
        setAppointments((prev) =>
          prev.map((a) => (a.id === appointmentId ? res.appointment : a))
        );
      }
      if (currentUser?.role === 'patient') {
        refreshClinicQueues();
      }
      return res.appointment;
    },
    [currentUser?.role, refreshClinicQueues]
  );

  const markAppointmentAsPaid = useCallback(async (appointmentId) => {
    const res = await paymentsApi.markPaid(appointmentId);
    if (res.appointment) {
      setAppointments((prev) =>
        prev.map((a) => (a.id === appointmentId ? res.appointment : a))
      );
    }
    return res.appointment;
  }, []);

  const submitAppointmentReview = useCallback(
    async (appointmentId, { rating, comment }) => {
      const res = await reviewsApi.submit({ appointmentId, rating, comment });
      if (res.appointment) {
        setAppointments((prev) =>
          prev.map((a) => (a.id === appointmentId ? res.appointment : a))
        );
      }
      if (res.doctor) {
        applyDoctorUpdate(res.doctor);
      }
      return res;
    },
    [applyDoctorUpdate]
  );

  return (
    <AppointmentsContext.Provider
      value={{
        appointments,
        clinicQueues,
        addAppointment,
        addWalkInPatient,
        completeAppointment,
        cancelAppointment,
        checkInAppointment,
        callPatientNow,
        completeAndCallNext,
        skipMoveDown,
        markNoShow,
        savePrescription,
        createPaymentOrder,
        verifyPayment,
        refundAppointmentPayment,
        markAppointmentAsPaid,
        submitAppointmentReview,
        refreshAppointments,
        refreshClinicQueues,
      }}
    >
      {children}
    </AppointmentsContext.Provider>
  );
}

export function useAppointments() {
  const ctx = useContext(AppointmentsContext);
  if (!ctx) {
    throw new Error('useAppointments must be used inside an AppointmentsProvider');
  }
  return ctx;
}
