import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useAuth } from './AuthContext';
import { doctorsApi, queueApi } from '../services/api';
import { getSocket } from '../services/socket';
import { parseDateKey, sortUniqueTimeSlots } from '../utils/availability';

const DoctorsContext = createContext(null);

export function DoctorsProvider({ children }) {
  const { currentUser } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(false);

  const refreshDoctors = useCallback(async () => {
    if (!currentUser || currentUser.role === 'hospital') {
      setDoctors([]);
      return;
    }

    setLoadingDoctors(true);
    try {
      if (currentUser.role === 'patient') {
        const res = await doctorsApi.list();
        setDoctors(res.doctors || []);
      } else if (currentUser.role === 'doctor' && currentUser.doctorId) {
        const res = await doctorsApi.getById(currentUser.doctorId);
        setDoctors(res.doctor ? [res.doctor] : []);
      }
    } catch (err) {
      console.error('Failed to load doctors:', err);
    } finally {
      setLoadingDoctors(false);
    }
  }, [currentUser]);

  useEffect(() => {
    refreshDoctors();
  }, [refreshDoctors]);

  // Real-time Socket.io sync for doctor profile, status, availability, and queue pause
  useEffect(() => {
    const socket = getSocket();

    function handleDoctorUpdated({ doctor }) {
      if (!doctor || !currentUser) return;
      if (currentUser.role === 'doctor' && doctor.id !== currentUser.doctorId) {
        return;
      }
      setDoctors((prev) => {
        const exists = prev.some((d) => d.id === doctor.id);
        if (exists) {
          return prev.map((d) => (d.id === doctor.id ? doctor : d));
        }
        return currentUser.role === 'patient' ? [...prev, doctor] : prev;
      });
    }

    socket.on('doctor:updated', handleDoctorUpdated);
    return () => {
      socket.off('doctor:updated', handleDoctorUpdated);
    };
  }, [currentUser]);

  const updateDoctorProfile = useCallback(async (doctorId, updates) => {
    const res = await doctorsApi.updateProfile(doctorId, updates);
    if (res.doctor) {
      setDoctors((prev) =>
        prev.map((doc) => (doc.id === doctorId ? res.doctor : doc))
      );
    }
    return res.doctor;
  }, []);

  const setDoctorManualStatus = useCallback(async (doctorId, manualStatus) => {
    const res = await doctorsApi.updateProfile(doctorId, { manualStatus });
    if (res.doctor) {
      setDoctors((prev) =>
        prev.map((doc) => (doc.id === doctorId ? res.doctor : doc))
      );
    }
    return res.doctor;
  }, []);

  const toggleDoctorQueuePaused = useCallback(async (doctorId) => {
    const res = await queueApi.toggleDoctorPause(doctorId);
    if (res.doctor) {
      setDoctors((prev) =>
        prev.map((doc) => (doc.id === doctorId ? res.doctor : doc))
      );
    }
    return res.doctor;
  }, []);

  const setDoctorDateSlots = useCallback(async (doctorId, dateKey, nextSlots) => {
    const sorted = sortUniqueTimeSlots(nextSlots);
    const res = await doctorsApi.updateAvailability(doctorId, {
      date: dateKey,
      slots: sorted,
    });
    if (res.doctor) {
      setDoctors((prev) =>
        prev.map((doc) => (doc.id === doctorId ? res.doctor : doc))
      );
    }
    return res.doctor;
  }, []);

  const applyDoctorUpdate = useCallback((updatedDoctor) => {
    if (!updatedDoctor?.id) return;
    setDoctors((prev) =>
      prev.map((doc) => (doc.id === updatedDoctor.id ? updatedDoctor : doc))
    );
  }, []);

  const getDoctorRawSlotsForDate = useCallback((doctor, dateKey) => {
    if (
      doctor.dateSlotOverrides &&
      Object.prototype.hasOwnProperty.call(doctor.dateSlotOverrides, dateKey)
    ) {
      return doctor.dateSlotOverrides[dateKey] || [];
    }
    const dayOfWeek = parseDateKey(dateKey).getDay();
    return doctor.weeklySchedule?.[dayOfWeek] || [];
  }, []);

  return (
    <DoctorsContext.Provider
      value={{
        doctors,
        loadingDoctors,
        refreshDoctors,
        applyDoctorUpdate,
        updateDoctorProfile,
        setDoctorManualStatus,
        toggleDoctorQueuePaused,
        setDoctorDateSlots,
        getDoctorRawSlotsForDate,
      }}
    >
      {children}
    </DoctorsContext.Provider>
  );
}

export function useDoctors() {
  const ctx = useContext(DoctorsContext);
  if (!ctx) {
    throw new Error('useDoctors must be used inside a DoctorsProvider');
  }
  return ctx;
}
