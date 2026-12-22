import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let isConfigured = false;

export function configureNotificationHandler() {
  if (isConfigured) return;
  isConfigured = true;
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch {
    // Graceful no-op on unsupported environments
  }
}

export async function requestNotificationPermissions() {
  configureNotificationHandler();
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('medifind-alerts', {
        name: 'MediFind Queue & Travel Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 200, 250],
        lightColor: '#0d9488',
        sound: 'default',
      });
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    if (existingStatus === 'granted') return true;

    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted';
  } catch {
    return false;
  }
}

export async function sendLocalAlert({ title, body, data = {} }) {
  configureNotificationHandler();
  try {
    await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
        ...(Platform.OS === 'android' ? { channelId: 'medifind-alerts' } : {}),
      },
      trigger: null,
    });
  } catch {
    // Fail softly on web or restricted simulators
  }
}
