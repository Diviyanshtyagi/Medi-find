import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { doctorsApi, queueApi } from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from './AuthContext';

const DoctorsContext = createContext(null);

export function DoctorsProvider({ children }) {
  const { currentUser } = useAuth();
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(false);

  const fetchDoctors = useCallback(async () => {
    if (!currentUser) {
      setDoctors([]);
      return [];
    }
    if (currentUser.role === 'hospital') {
      setDoctors([]);
      return [];
    }

    setLoading(true);
    try {
      if (currentUser.role === 'doctor' && currentUser.doctorId) {
        const res = await doctorsApi.get(currentUser.doctorId);
        const list = res?.doctor ? [res.doctor] : [];
        setDoctors(list);
        return list;
      }

      if (currentUser.role === 'patient') {
        const res = await doctorsApi.list();
        const list = Array.isArray(res?.doctors) ? res.doctors : [];
        setDoctors(list);
        return list;
      }
      return [];
    } catch (err) {
      console.warn('fetchDoctors failed:', err?.message);
      return [];
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  useEffect(() => {
    if (!currentUser) return undefined;
    const socket = getSocket();
    if (!socket) return undefined;

    const handleDoctorUpdated = ({ doctor }) => {
      if (!doctor) return;
      setDoctors((prev) => {
        const idx = prev.findIndex((d) => d.id === doctor.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = doctor;
          return next;
        }
        return currentUser.role === 'patient' ? [...prev, doctor] : prev;
      });
    };

    socket.on('doctor:updated', handleDoctorUpdated);
    return () => {
      socket.off('doctor:updated', handleDoctorUpdated);
    };
  }, [currentUser]);

  const updateDoctorProfile = useCallback(async (doctorId, updates) => {
    const res = await doctorsApi.update(doctorId, updates);
    if (res?.doctor) {
      setDoctors((prev) => {
        const idx = prev.findIndex((d) => d.id === res.doctor.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = res.doctor;
          return next;
        }
        return [res.doctor];
      });
      return res.doctor;
    }
    return null;
  }, []);

  const updateDoctorAvailability = useCallback(async (doctorId, dateKey, slots) => {
    const res = await doctorsApi.updateAvailability(doctorId, { date: dateKey, slots });
    if (res?.doctor) {
      setDoctors((prev) => prev.map((d) => (d.id === res.doctor.id ? res.doctor : d)));
      return res.doctor;
    }
    return null;
  }, []);

  const toggleDoctorQueuePause = useCallback(async (doctorId) => {
    const res = await queueApi.togglePause(doctorId);
    if (res?.doctor) {
      setDoctors((prev) => prev.map((d) => (d.id === res.doctor.id ? res.doctor : d)));
      return res.doctor;
    }
    return null;
  }, []);

  const currentDoctor =
    currentUser?.role === 'doctor'
      ? doctors.find((d) => d.id === currentUser.doctorId) || doctors[0] || null
      : null;

  return (
    <DoctorsContext.Provider
      value={{
        doctors,
        currentDoctor,
        loading,
        refreshDoctors: fetchDoctors,
        updateDoctorProfile,
        updateDoctorAvailability,
        toggleDoctorQueuePause,
      }}
    >
      {children}
    </DoctorsContext.Provider>
  );
}

export function useDoctors() {
  const ctx = useContext(DoctorsContext);
  if (!ctx) throw new Error('useDoctors must be used inside DoctorsProvider');
  return ctx;
}
