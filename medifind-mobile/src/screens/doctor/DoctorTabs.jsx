import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { ListOrdered, Calendar, Receipt, UserCog } from 'lucide-react-native';
import { COLORS } from '../../theme/colors';
import DoctorQueueScreen from './DoctorQueueScreen';
import DoctorAppointmentsScreen from './DoctorAppointmentsScreen';
import DoctorReceiptsScreen from './DoctorReceiptsScreen';
import DoctorProfileScreen from './DoctorProfileScreen';

const Tab = createBottomTabNavigator();

export default function DoctorTabs() {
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
        name="DoctorQueue"
        component={DoctorQueueScreen}
        options={{
          title: 'Live Queue',
          tabBarIcon: ({ color, size }) => <ListOrdered size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="DoctorAppointments"
        component={DoctorAppointmentsScreen}
        options={{
          title: 'Appointments',
          tabBarIcon: ({ color, size }) => <Calendar size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="DoctorReceipts"
        component={DoctorReceiptsScreen}
        options={{
          title: 'Receipts',
          tabBarIcon: ({ color, size }) => <Receipt size={size - 2} color={color} />,
        }}
      />
      <Tab.Screen
        name="DoctorProfile"
        component={DoctorProfileScreen}
        options={{
          title: 'Profile & Slots',
          tabBarIcon: ({ color, size }) => <UserCog size={size - 2} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}
