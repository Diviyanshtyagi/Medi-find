import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_BASE_URL } from '../config/api';

const TOKEN_STORAGE_KEY = '@medifind_jwt_token';

let inMemoryToken = null;

export async function setAuthToken(token) {
  inMemoryToken = token || null;
  if (token) {
    await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token).catch(() => {});
  } else {
    await AsyncStorage.removeItem(TOKEN_STORAGE_KEY).catch(() => {});
  }
}

export async function getAuthToken() {
  if (inMemoryToken) return inMemoryToken;
  try {
    const stored = await AsyncStorage.getItem(TOKEN_STORAGE_KEY);
    inMemoryToken = stored || null;
    return inMemoryToken;
  } catch {
    return null;
  }
}

export const apiClient = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use(async (config) => {
  const token = await getAuthToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response.data,
  (error) => {
    const serverMessage =
      error?.response?.data?.error ||
      error?.response?.data?.message ||
      error?.message ||
      'Network request failed';
    const customErr = new Error(serverMessage);
    customErr.status = error?.response?.status;
    customErr.data = error?.response?.data;
    return Promise.reject(customErr);
  }
);

export const authApi = {
  getDemoDoctors: () => apiClient.get('/auth/demo-doctors'),
  getDemoHospitals: () => apiClient.get('/auth/demo-hospitals'),
  register: (payload) => apiClient.post('/auth/register', payload),
  login: (payload) => apiClient.post('/auth/login', payload),
  me: () => apiClient.get('/auth/me'),
  updateLocation: (payload) => apiClient.put('/auth/location', payload),
  forgotPassword: (email) => apiClient.post('/auth/forgot-password', { email }),
  verifyOtp: (email, otp) => apiClient.post('/auth/verify-otp', { email, otp }),
  resetPassword: (email, otp, newPassword) =>
    apiClient.post('/auth/reset-password', { email, otp, newPassword }),
};

export const doctorsApi = {
  list: (params = {}) => apiClient.get('/doctors', { params }),
  get: (id) => apiClient.get(`/doctors/${id}`),
  update: (id, updates) => apiClient.put(`/doctors/${id}`, updates),
  updateAvailability: (id, payload) =>
    apiClient.put(`/doctors/${id}/availability`, payload),
};

export const appointmentsApi = {
  create: (payload) => apiClient.post('/appointments', payload),
  list: (params = {}) => apiClient.get('/appointments', { params }),
  updateStatus: (id, status) =>
    apiClient.patch(`/appointments/${id}/status`, { status }),
  savePrescription: (id, prescription) =>
    apiClient.put(`/appointments/${id}/prescription`, prescription),
};

export const queueApi = {
  getMyTrackers: () => apiClient.get('/queue/my-trackers'),
  getDoctorSummary: (doctorId) =>
    apiClient.get(`/queue/doctor-summary/${doctorId}`),
  joinWalkIn: (payload) => apiClient.post('/queue/walk-in', payload),
  updateQueueStatus: (appointmentId, action) =>
    apiClient.patch(`/queue/${appointmentId}/queue-status`, { action }),
  togglePause: (doctorId) => apiClient.patch(`/queue/doctor/${doctorId}/pause`),
};

export const receptionApi = {
  getQueue: () => apiClient.get('/reception/queue'),
};

export const paymentsApi = {
  createOrder: (payload) => apiClient.post('/payments/create-order', payload),
  verify: (payload) => apiClient.post('/payments/verify', payload),
  markPaid: (appointmentId) =>
    apiClient.patch(`/payments/mark-paid/${appointmentId}`),
  refund: (appointmentId) => apiClient.post(`/payments/refund/${appointmentId}`),
  getDoctorReceipts: (params = {}) =>
    apiClient.get('/payments/doctor-receipts', { params }),
};

export const reviewsApi = {
  getForDoctor: (doctorId) => apiClient.get(`/reviews/doctor/${doctorId}`),
  submit: (payload) => apiClient.post('/reviews', payload),
};
