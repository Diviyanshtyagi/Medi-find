import { Platform } from 'react-native';

/**
 * Resolves the MediFind backend base URL:
 * 1. EXPO_PUBLIC_API_URL from medifind-mobile/.env (recommended for physical devices / Render)
 * 2. Platform-aware dev fallback: Android emulator 10.0.2.2:5000, iOS/Web localhost:5000
 */
const DEFAULT_DEV_URL =
  Platform.OS === 'android' ? 'http://10.0.2.2:5000' : 'http://localhost:5000';

const rawEnvUrl = process.env.EXPO_PUBLIC_API_URL?.trim();

export const API_BASE_URL = (rawEnvUrl || DEFAULT_DEV_URL).replace(/\/+$/, '');

export const GOOGLE_MAPS_API_KEY =
  process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || '';
