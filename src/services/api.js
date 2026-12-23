const rawApiUrl = (import.meta.env.VITE_API_URL || '').trim();
const isNonLocalBrowser =
  typeof window !== 'undefined' &&
  window.location.hostname !== 'localhost' &&
  window.location.hostname !== '127.0.0.1';
const pointsToLocalhost = /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawApiUrl);

const API_BASE_URL = (
  rawApiUrl && !(isNonLocalBrowser && pointsToLocalhost)
    ? rawApiUrl
    : import.meta.env.PROD
      ? ''
      : 'http://localhost:5000'
).replace(/\/+$/, '');

const AUTH_TOKEN_KEY = 'medifind_jwt_token';

export function getApiBaseUrl() {
  return API_BASE_URL;
}

export function isServerlessMode() {
  return API_BASE_URL === '';
}

export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY) || '';
  } catch {
    return '';
  }
}

export function setAuthToken(token) {
  try {
    if (token) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function clearAuthToken() {
  setAuthToken('');
}

export async function apiRequest(path, options = {}) {
  const { method = 'GET', body, headers = {}, auth = true } = options;
  const reqHeaders = {
    ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...headers,
  };

  if (auth) {
    const token = getAuthToken();
    if (token) {
      reqHeaders.Authorization = `Bearer ${token}`;
    }
  }

  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers: reqHeaders,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkErr) {
    const msg =
      API_BASE_URL === ''
        ? 'Network error contacting backend API. Please check your connection.'
        : `Cannot connect to MediFind backend server (${API_BASE_URL}). Please verify it is running.`;
    throw new Error(msg);
  }

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : null;

  if (!res.ok) {
    const err = new Error(data?.error || data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }

  return data;
}

export const authApi = {
  getDemoDoctors: () => apiRequest('/api/auth/demo-doctors', { auth: false }),
  getDemoHospitals: () => apiRequest('/api/auth/demo-hospitals', { auth: false }),
  register: (payload) =>
    apiRequest('/api/auth/register', { method: 'POST', body: payload, auth: false }),
  login: (payload) =>
    apiRequest('/api/auth/login', { method: 'POST', body: payload, auth: false }),
  me: () => apiRequest('/api/auth/me'),
  updateLocation: (payload) =>
    apiRequest('/api/auth/location', { method: 'PUT', body: payload }),
  forgotPassword: (payload) =>
    apiRequest('/api/auth/forgot-password', { method: 'POST', body: payload, auth: false }),
  verifyOtp: (payload) =>
    apiRequest('/api/auth/verify-otp', { method: 'POST', body: payload, auth: false }),
  resetPassword: (payload) =>
    apiRequest('/api/auth/reset-password', { method: 'POST', body: payload, auth: false }),
};

export const doctorsApi = {
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/api/doctors${qs ? `?${qs}` : ''}`);
  },
  getById: (id) => apiRequest(`/api/doctors/${id}`),
  updateProfile: (id, updates) =>
    apiRequest(`/api/doctors/${id}`, { method: 'PUT', body: updates }),
  updateAvailability: (id, payload) =>
    apiRequest(`/api/doctors/${id}/availability`, { method: 'PUT', body: payload }),
};

export const appointmentsApi = {
  create: (payload) =>
    apiRequest('/api/appointments', { method: 'POST', body: payload }),
  list: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/api/appointments${qs ? `?${qs}` : ''}`);
  },
  updateStatus: (id, status) =>
    apiRequest(`/api/appointments/${id}/status`, { method: 'PATCH', body: { status } }),
  savePrescription: (id, prescription) =>
    apiRequest(`/api/appointments/${id}/prescription`, { method: 'PUT', body: prescription }),
};

export const queueApi = {
  getMyTrackers: () => apiRequest('/api/queue/my-trackers'),
  getDoctorSummary: (doctorId) => apiRequest(`/api/queue/doctor-summary/${doctorId}`),
  joinWalkIn: (payload) =>
    apiRequest('/api/queue/walk-in', { method: 'POST', body: payload }),
  updateQueueStatus: (appointmentId, action) =>
    apiRequest(`/api/queue/${appointmentId}/queue-status`, {
      method: 'PATCH',
      body: { action },
    }),
  toggleDoctorPause: (doctorId, queuePaused) =>
    apiRequest(`/api/queue/doctor/${doctorId}/pause`, {
      method: 'PATCH',
      body: typeof queuePaused === 'boolean' ? { queuePaused } : {},
    }),
};

export const receptionApi = {
  getQueue: () => apiRequest('/api/reception/queue'),
};

export const paymentsApi = {
  createOrder: (payload) =>
    apiRequest('/api/payments/create-order', { method: 'POST', body: payload }),
  verify: (payload) =>
    apiRequest('/api/payments/verify', { method: 'POST', body: payload }),
  refund: (appointmentId) =>
    apiRequest(`/api/payments/refund/${appointmentId}`, { method: 'POST' }),
  markPaid: (appointmentId) =>
    apiRequest(`/api/payments/mark-paid/${appointmentId}`, { method: 'PATCH' }),
  getDoctorReceipts: (params = {}) => {
    const qs = new URLSearchParams(
      Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
    ).toString();
    return apiRequest(`/api/payments/doctor-receipts${qs ? `?${qs}` : ''}`);
  },
};

export const reviewsApi = {
  getForDoctor: (doctorId) => apiRequest(`/api/reviews/doctor/${doctorId}`),
  submit: (payload) =>
    apiRequest('/api/reviews', { method: 'POST', body: payload }),
};
