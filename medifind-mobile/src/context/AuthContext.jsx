import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { authApi, getAuthToken, setAuthToken } from '../services/api';
import { connectSocket, disconnectSocket } from '../services/socket';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [currentUser, setCurrentUser] = useState(null);
  const [isHydrating, setIsHydrating] = useState(true);
  const [demoDoctors, setDemoDoctors] = useState([]);
  const [demoHospitals, setDemoHospitals] = useState([]);

  const refreshDemoAccounts = useCallback(async () => {
    try {
      const [docsRes, hospRes] = await Promise.allSettled([
        authApi.getDemoDoctors(),
        authApi.getDemoHospitals(),
      ]);
      if (docsRes.status === 'fulfilled' && Array.isArray(docsRes.value?.doctors)) {
        setDemoDoctors(docsRes.value.doctors);
      }
      if (hospRes.status === 'fulfilled' && Array.isArray(hospRes.value?.hospitals)) {
        setDemoHospitals(hospRes.value.hospitals);
      }
    } catch {
      // Non-fatal if backend is offline on boot
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const token = await getAuthToken();
        if (token) {
          connectSocket(token);
          const data = await authApi.me();
          if (active && data?.user) {
            setCurrentUser(data.user);
          }
        }
      } catch {
        await setAuthToken(null);
        disconnectSocket();
        if (active) setCurrentUser(null);
      } finally {
        if (active) setIsHydrating(false);
      }
    })();

    refreshDemoAccounts();
    return () => {
      active = false;
    };
  }, [refreshDemoAccounts]);

  const applySession = useCallback(async (token, user) => {
    await setAuthToken(token);
    connectSocket(token);
    setCurrentUser(user);
    return user;
  }, []);

  const login = useCallback(
    async ({ email, password, role }) => {
      const data = await authApi.login({
        email: String(email || '').trim().toLowerCase(),
        password,
        role,
      });
      await applySession(data.token, data.user);
      return { ok: true, user: data.user };
    },
    [applySession]
  );

  const signup = useCallback(
    async (payload) => {
      const data = await authApi.register({
        ...payload,
        email: String(payload.email || '').trim().toLowerCase(),
      });
      await applySession(data.token, data.user);
      return { ok: true, user: data.user, doctor: data.doctor };
    },
    [applySession]
  );

  const loginDemoPatient = useCallback(async () => {
    return login({
      email: 'alex.morgan@medifind.demo',
      password: 'demo123',
      role: 'patient',
    });
  }, [login]);

  const loginDemoDoctor = useCallback(
    async (email) => {
      let targetEmail = email;
      if (!targetEmail) {
        let list = demoDoctors;
        if (!list || list.length === 0) {
          const res = await authApi.getDemoDoctors().catch(() => ({ doctors: [] }));
          list = res.doctors || [];
          setDemoDoctors(list);
        }
        targetEmail = list[0]?.email;
      }
      if (!targetEmail) {
        throw new Error('No demo doctor account available from server.');
      }
      return login({
        email: targetEmail,
        password: 'demo123',
        role: 'doctor',
      });
    },
    [demoDoctors, login]
  );

  const loginDemoHospital = useCallback(
    async (email) => {
      let targetEmail = email;
      if (!targetEmail) {
        let list = demoHospitals;
        if (!list || list.length === 0) {
          const res = await authApi.getDemoHospitals().catch(() => ({ hospitals: [] }));
          list = res.hospitals || [];
          setDemoHospitals(list);
        }
        targetEmail = list[0]?.email;
      }
      if (!targetEmail) {
        throw new Error('No demo hospital account available from server.');
      }
      return login({
        email: targetEmail,
        password: 'demo123',
        role: 'hospital',
      });
    },
    [demoHospitals, login]
  );

  const logout = useCallback(async () => {
    await setAuthToken(null);
    disconnectSocket();
    setCurrentUser(null);
  }, []);

  const updateUserLocation = useCallback(async ({ address, lat, lng }) => {
    const data = await authApi.updateLocation({
      address,
      coordinates: { lat, lng },
    });
    if (data?.user) {
      setCurrentUser(data.user);
      return data.user;
    }
    return null;
  }, []);

  const refreshMe = useCallback(async () => {
    const data = await authApi.me();
    if (data?.user) {
      setCurrentUser(data.user);
    }
    return data?.user || null;
  }, []);

  return (
    <AuthContext.Provider
      value={{
        currentUser,
        isHydrating,
        demoDoctors,
        demoHospitals,
        refreshDemoAccounts,
        login,
        signup,
        loginDemoPatient,
        loginDemoDoctor,
        loginDemoHospital,
        logout,
        updateUserLocation,
        refreshMe,
        forgotPassword: authApi.forgotPassword,
        verifyOtp: authApi.verifyOtp,
        resetPassword: authApi.resetPassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
