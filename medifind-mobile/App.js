import React, { useEffect, useRef } from 'react';
import { View, ActivityIndicator, StyleSheet, Text } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

import { COLORS } from './src/theme/colors';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { DoctorsProvider } from './src/context/DoctorsContext';
import { AppointmentsProvider } from './src/context/AppointmentsContext';
import { configureNotificationHandler } from './src/utils/notifications';

import AuthScreen from './src/screens/auth/AuthScreen';
import PatientTabs from './src/screens/patient/PatientTabs';
import DoctorTabs from './src/screens/doctor/DoctorTabs';
import HospitalReceptionScreen from './src/screens/hospital/HospitalReceptionScreen';

configureNotificationHandler();

const Stack = createNativeStackNavigator();

function RootNavigator() {
  const { currentUser, isHydrating } = useAuth();
  const navigationRef = useRef(null);

  useEffect(() => {
    let sub = null;
    try {
      sub = Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response?.notification?.request?.content?.data;
        if (data?.type === 'queue' && currentUser?.role === 'patient') {
          navigationRef.current?.navigate('PatientPortal', { screen: 'MyAppointments' });
        }
      });
    } catch {
      // Safe fallback when notifications listener is unsupported
    }
    return () => {
      sub?.remove?.();
    };
  }, [currentUser?.role]);

  if (isHydrating) {
    return (
      <View style={styles.splash}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.splashText}>Loading MediFind...</Text>
      </View>
    );
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <StatusBar style={currentUser?.role === 'hospital' ? 'light' : 'dark'} />
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!currentUser ? (
          <Stack.Screen name="Auth" component={AuthScreen} />
        ) : currentUser.role === 'hospital' ? (
          <Stack.Screen name="HospitalReception" component={HospitalReceptionScreen} />
        ) : currentUser.role === 'doctor' ? (
          <Stack.Screen name="DoctorPortal" component={DoctorTabs} />
        ) : (
          <Stack.Screen name="PatientPortal" component={PatientTabs} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <DoctorsProvider>
          <AppointmentsProvider>
            <RootNavigator />
          </AppointmentsProvider>
        </DoctorsProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splash: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  splashText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
});
