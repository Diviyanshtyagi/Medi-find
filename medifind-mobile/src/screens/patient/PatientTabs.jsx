import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Search, CalendarCheck2 } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import { useAppointments } from '../../context/AppointmentsContext';
import FindDoctorsScreen from './FindDoctorsScreen';
import AppointmentsScreen from './AppointmentsScreen';

const Tab = createBottomTabNavigator();

export default function PatientTabs() {
  const { activeTrackers } = useAppointments();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textMuted,
        tabBarStyle: {
          borderTopColor: COLORS.border,
          backgroundColor: COLORS.card,
          height: 62,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700' },
      }}
    >
      <Tab.Screen
        name="FindDoctors"
        component={FindDoctorsScreen}
        options={{
          title: 'Find Doctors',
          tabBarIcon: ({ color, size }) => <Search size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="MyAppointments"
        component={AppointmentsScreen}
        options={{
          title: 'Appointments',
          tabBarBadge: activeTrackers.length > 0 ? activeTrackers.length : undefined,
          tabBarIcon: ({ color, size }) => (
            <CalendarCheck2 size={size - 2} color={color} />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
