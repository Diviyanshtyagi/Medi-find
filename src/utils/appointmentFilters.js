import { toDateKey, addDays } from './availability.js';

export const APPOINTMENT_SORT_OPTIONS = [
  { id: 'date_asc', label: 'Date & Time: Nearest / Earliest First' },
  { id: 'date_desc', label: 'Date & Time: Latest First' },
  { id: 'name_asc', label: 'Name: A → Z' },
  { id: 'name_desc', label: 'Name: Z → A' },
  { id: 'duration_asc', label: 'Duration: Shortest First' },
  { id: 'duration_desc', label: 'Duration: Longest First' },
];

export function resolveDateFilterKey(datePreset, customDate, now = new Date()) {
  if (datePreset === 'yesterday') return toDateKey(addDays(now, -1));
  if (datePreset === 'today') return toDateKey(now);
  if (datePreset === 'tomorrow') return toDateKey(addDays(now, 1));
  if (datePreset === 'custom' && customDate) return customDate;
  return '';
}

export function filterAndSortAppointments(
  appointments,
  {
    statusFilter = 'all',
    datePreset = 'all',
    customDate = '',
    searchQuery = '',
    searchMode = 'patient', // 'patient' | 'doctor'
    sortBy = 'date_asc',
  },
  now = new Date()
) {
  const targetDateKey = resolveDateFilterKey(datePreset, customDate, now);
  const q = searchQuery.trim().toLowerCase();

  const filtered = appointments.filter((appt) => {
    const status = appt.status || 'upcoming';
    if (statusFilter === 'prescribed') {
      if (!appt.prescription) return false;
    } else if (statusFilter !== 'all' && status !== statusFilter) {
      return false;
    }

    if (targetDateKey && appt.date !== targetDateKey) {
      return false;
    }

    if (q) {
      if (searchMode === 'doctor') {
        const docMatch = (appt.doctorName || '').toLowerCase().includes(q);
        const specMatch = (appt.specialty || '').toLowerCase().includes(q);
        if (!docMatch && !specMatch) return false;
      } else {
        const patientMatch = (appt.patientName || '').toLowerCase().includes(q);
        if (!patientMatch) return false;
      }
    }

    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const dtA = `${a.date} ${a.time}`;
    const dtB = `${b.date} ${b.time}`;
    const nameA = (searchMode === 'doctor' ? a.doctorName : a.patientName) || '';
    const nameB = (searchMode === 'doctor' ? b.doctorName : b.patientName) || '';
    const durA = Number(a.duration) || 30;
    const durB = Number(b.duration) || 30;

    switch (sortBy) {
      case 'date_desc':
        return dtB.localeCompare(dtA);
      case 'name_asc':
        return nameA.localeCompare(nameB) || dtA.localeCompare(dtB);
      case 'name_desc':
        return nameB.localeCompare(nameA) || dtA.localeCompare(dtB);
      case 'duration_asc':
        return durA - durB || dtA.localeCompare(dtB);
      case 'duration_desc':
        return durB - durA || dtA.localeCompare(dtB);
      case 'date_asc':
      default:
        return dtA.localeCompare(dtB);
    }
  });

  return sorted;
}
