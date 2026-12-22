import { toDateKey, addDays } from './availability.js';

export const APPOINTMENTS_STORAGE_KEY = 'medifind_appointments';
const LEGACY_APPOINTMENTS_KEY = 'medifind_appointments_v1';

function buildSeedAppointments() {
  const now = new Date();
  const todayKey = toDateKey(now);
  const tomorrowKey = toDateKey(addDays(now, 1));

  return [
    {
      id: 'appt-seed-1',
      doctorId: 'dr-elena-rostova',
      doctorName: 'Dr. Elena Rostova',
      specialty: 'General Physician',
      clinic: 'Harborview Urgent & Primary Care',
      location: 'Downtown Medical Plaza, Suite 210',
      fee: 65,
      date: todayKey,
      time: '15:00',
      duration: 30,
      endTime: '15:30',
      patientId: 'patient-seed-maya',
      patientName: 'Maya Lin',
      phone: '(555) 891-3302',
      symptomNote: 'Persistent fever (101°F) and dry cough since yesterday',
      status: 'upcoming',
      createdAt: new Date().toISOString(),
    },
    {
      id: 'appt-seed-2',
      doctorId: 'dr-elena-rostova',
      doctorName: 'Dr. Elena Rostova',
      specialty: 'General Physician',
      clinic: 'Harborview Urgent & Primary Care',
      location: 'Downtown Medical Plaza, Suite 210',
      fee: 98,
      date: tomorrowKey,
      time: '10:00',
      duration: 45,
      endTime: '10:45',
      patientId: 'patient-seed-james',
      patientName: 'James Patel',
      phone: '(555) 442-1980',
      symptomNote: 'Sore throat and body ache follow-up',
      status: 'upcoming',
      createdAt: new Date().toISOString(),
    },
  ];
}

export function loadJson(key, fallbackValue) {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallbackValue;
    return JSON.parse(raw);
  } catch {
    return fallbackValue;
  }
}

export function saveJson(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function loadAppointments() {
  try {
    const raw = localStorage.getItem(APPOINTMENTS_STORAGE_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }

    // Migrate from legacy key if present
    const legacyRaw = localStorage.getItem(LEGACY_APPOINTMENTS_KEY);
    if (legacyRaw !== null) {
      const parsedLegacy = JSON.parse(legacyRaw);
      const list = Array.isArray(parsedLegacy) ? parsedLegacy : [];
      saveJson(APPOINTMENTS_STORAGE_KEY, list);
      return list;
    }

    const seeded = buildSeedAppointments();
    saveJson(APPOINTMENTS_STORAGE_KEY, seeded);
    return seeded;
  } catch {
    return [];
  }
}

export function saveAppointments(appointments) {
  saveJson(APPOINTMENTS_STORAGE_KEY, appointments);
}
