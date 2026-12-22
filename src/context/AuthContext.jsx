import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  authApi,
  getAuthToken,
  setAuthToken,
  clearAuthToken,
} from '../services/api';
import { reconnectSocketWithAuth } from '../services/socket';

const AuthContext = createContext(null);

function buildDoctorEmail(name) {
  const clean = name
    .replace(/^dr\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  return `${clean}@medifind.demo`;
}

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(() => Boolean(getAuthToken()));

  // Restore session from JWT token on initial load
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setAuthLoading(false);
      return;
    }

    let cancelled = false;
    authApi
      .me()
      .then((res) => {
        if (!cancelled) {
          setCurrentUser(res.user || null);
          reconnectSocketWithAuth();
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearAuthToken();
          setCurrentUser(null);
          reconnectSocketWithAuth();
        }
      })
      .finally(() => {
        if (!cancelled) setAuthLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signInPatient = useCallback(async ({ email, password }) => {
    try {
      const res = await authApi.login({
        email: email.trim(),
        password,
        role: 'patient',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return { ok: false, error: err.message || 'Invalid patient email or password.' };
    }
  }, []);

  const signUpPatient = useCallback(async ({ name, email, phone, password, location }) => {
    try {
      const res = await authApi.register({
        name: name.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
        location,
        role: 'patient',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return { ok: false, error: err.message || 'Patient registration failed.' };
    }
  }, []);

  const signInDemoPatient = useCallback(async () => {
    try {
      const res = await authApi.login({
        email: 'alex.morgan@medifind.demo',
        password: 'demo123',
        role: 'patient',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return { ok: false, error: err.message || 'Demo patient sign in failed.' };
    }
  }, []);

  const signInDoctor = useCallback(async ({ email, password }) => {
    try {
      const res = await authApi.login({
        email: email.trim(),
        password,
        role: 'doctor',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return {
        ok: false,
        error:
          err.message ||
          'Invalid doctor credentials. Use your registered email/password or pick a Demo Doctor below.',
      };
    }
  }, []);

  const signUpDoctor = useCallback(async (payload) => {
    try {
      const res = await authApi.register({
        ...payload,
        role: 'doctor',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user, doctor: res.doctor };
    } catch (err) {
      return { ok: false, error: err.message || 'Doctor registration failed.' };
    }
  }, []);

  const signInDemoDoctor = useCallback(async (doctorEmailOrName) => {
    try {
      const email = String(doctorEmailOrName || '').includes('@')
        ? doctorEmailOrName
        : buildDoctorEmail(doctorEmailOrName || 'Dr. Elena Rostova');
      const res = await authApi.login({
        email,
        password: 'demo123',
        role: 'doctor',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return { ok: false, error: err.message || 'Demo doctor sign in failed.' };
    }
  }, []);

  const signInHospital = useCallback(async ({ email, password }) => {
    try {
      const res = await authApi.login({
        email: email.trim(),
        password,
        role: 'hospital',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return {
        ok: false,
        error:
          err.message ||
          'Invalid hospital credentials. Use your registered email/password or click Demo Hospital.',
      };
    }
  }, []);

  const signUpHospital = useCallback(
    async ({ name, clinicName, hospitalAddress, location, email, password, phone }) => {
      try {
        const res = await authApi.register({
          name: name?.trim() || `${clinicName.trim()} Reception`,
          clinicName: clinicName.trim(),
          hospitalAddress: hospitalAddress?.trim() || '',
          location,
          email: email.trim(),
          password,
          phone: phone?.trim() || '',
          role: 'hospital',
        });
        setAuthToken(res.token);
        setCurrentUser(res.user);
        reconnectSocketWithAuth();
        return { ok: true, user: res.user };
      } catch (err) {
        return { ok: false, error: err.message || 'Hospital registration failed.' };
      }
    },
    []
  );

  const signInDemoHospital = useCallback(async (hospitalEmail) => {
    try {
      const res = await authApi.login({
        email: hospitalEmail || 'hospital.harborview@medifind.demo',
        password: 'demo123',
        role: 'hospital',
      });
      setAuthToken(res.token);
      setCurrentUser(res.user);
      reconnectSocketWithAuth();
      return { ok: true, user: res.user };
    } catch (err) {
      return { ok: false, error: err.message || 'Demo hospital sign in failed.' };
    }
  }, []);

  const updateCurrentUser = useCallback((updates) => {
    setCurrentUser((prev) => (prev ? { ...prev, ...updates } : prev));
  }, []);

  const updateUserLocation = useCallback(async ({ address = '', coordinates = null, shortLabel = '' }) => {
    const payload = {
      address: String(address || '').trim(),
      coordinates:
        coordinates?.lat != null && coordinates?.lng != null
          ? { lat: Number(coordinates.lat), lng: Number(coordinates.lng) }
          : { lat: null, lng: null },
    };

    const res = await authApi.updateLocation(payload);
    if (res.user) {
      setCurrentUser(res.user);
      if (res.user.role === 'patient') {
        try {
          localStorage.setItem(
            `medifind_active_location_${res.user.id}`,
            JSON.stringify({
              address: res.user.location?.address || payload.address,
              shortLabel: shortLabel || '',
              coordinates: res.user.location?.coordinates || payload.coordinates,
            })
          );
        } catch {
          // Ignore storage errors
        }
      }
    }
    return res.user;
  }, []);

  const signOut = useCallback(() => {
    clearAuthToken();
    setCurrentUser(null);
    reconnectSocketWithAuth();
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        authLoading,
        signInPatient,
        signUpPatient,
        signInDemoPatient,
        signInDoctor,
        signUpDoctor,
        signInDemoDoctor,
        signInHospital,
        signUpHospital,
        signInDemoHospital,
        updateCurrentUser,
        updateUserLocation,
        signOut,
        buildDoctorEmail,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
