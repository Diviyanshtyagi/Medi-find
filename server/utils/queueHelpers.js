export function toDateKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function timeToMinutes(time24) {
  const [h, m] = String(time24 || '00:00').split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTime24(totalMinutes) {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function calculateEndTime24(startTime24, durationMinutes = 30) {
  return minutesToTime24(timeToMinutes(startTime24) + Number(durationMinutes || 30));
}

export function formatTokenNumber(num) {
  return `T-${String(num).padStart(2, '0')}`;
}

export function parseTokenNumeric(tokenNumber) {
  if (!tokenNumber || typeof tokenNumber !== 'string') return 0;
  const match = tokenNumber.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

export function getNextDailyTokenFromList(appointments) {
  let maxNum = 0;
  for (const appt of appointments) {
    if (appt.tokenNumber) {
      const n = parseTokenNumeric(appt.tokenNumber);
      if (n > maxNum) maxNum = n;
    }
  }
  return formatTokenNumber(maxNum + 1);
}

export function maskPatientName(fullName) {
  if (!fullName || typeof fullName !== 'string') return 'Patient';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Patient';
  return parts.map((p) => `${p[0].toUpperCase()}***`).join(' ');
}

export function formatMaskedInitials(fullName) {
  if (!fullName || typeof fullName !== 'string') return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
}

const ACTIVE_WAITING_STATUSES = new Set(['waiting', 'checked-in', 'skipped']);

export function buildDoctorTodayQueue(todayAppointments) {
  const normalized = todayAppointments.map((appt) => {
    const plain = typeof appt.toObject === 'function' ? appt.toObject() : appt;
    const id = plain._id ? plain._id.toString() : plain.id;
    const status = plain.status || 'upcoming';
    let qStatus = plain.queueStatus;
    if (!qStatus) {
      qStatus =
        status === 'completed'
          ? 'completed'
          : status === 'cancelled'
            ? 'no-show'
            : 'waiting';
    }
    return {
      ...plain,
      id,
      status,
      queueStatus: qStatus,
      queueOrder:
        typeof plain.queueOrder === 'number' && plain.queueOrder > 0
          ? plain.queueOrder
          : parseTokenNumeric(plain.tokenNumber) * 100 || timeToMinutes(plain.startTime),
    };
  });

  const nowServing =
    normalized.find((a) => a.queueStatus === 'in-consultation') || null;

  const waitingList = normalized
    .filter((a) => ACTIVE_WAITING_STATUSES.has(a.queueStatus) && a.status !== 'cancelled')
    .sort(
      (a, b) =>
        a.queueOrder - b.queueOrder ||
        String(a.startTime).localeCompare(String(b.startTime)) ||
        parseTokenNumeric(a.tokenNumber) - parseTokenNumeric(b.tokenNumber)
    );

  const finishedList = normalized
    .filter(
      (a) =>
        a.queueStatus === 'completed' ||
        a.queueStatus === 'no-show' ||
        a.status === 'cancelled'
    )
    .sort((a, b) => parseTokenNumeric(b.tokenNumber) - parseTokenNumeric(a.tokenNumber));

  return {
    nowServing,
    waitingList,
    finishedList,
    totalActiveCount: (nowServing ? 1 : 0) + waitingList.length,
  };
}

/**
 * Checks whether a doctor has any available slot today based on weeklySchedule,
 * dateSlotOverrides/availability, and non-cancelled appointments.
 */
export function isDoctorAvailableToday(doctorDoc, todayAppointments, now = new Date()) {
  if (doctorDoc.status === 'off-duty') return false;
  if (doctorDoc.status === 'available' || doctorDoc.status === 'later') return true;

  const todayKey = toDateKey(now);
  const overrideEntry = Array.isArray(doctorDoc.availability)
    ? doctorDoc.availability.find((a) => a.date === todayKey)
    : null;
  const rawSlots = overrideEntry
    ? overrideEntry.slots || []
    : doctorDoc.weeklySchedule?.[now.getDay()] || [];

  if (!rawSlots || rawSlots.length === 0) return false;

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  const bookedIntervals = [];
  for (const t of doctorDoc.preBookedToday || []) {
    const start = timeToMinutes(t);
    bookedIntervals.push({ start, end: start + 30 });
  }
  for (const appt of todayAppointments) {
    if (appt.status !== 'cancelled' && !appt.isWalkIn) {
      const start = timeToMinutes(appt.startTime);
      bookedIntervals.push({ start, end: start + (Number(appt.duration) || 30) });
    }
  }

  return rawSlots.some((slotTime) => {
    const slotMins = timeToMinutes(slotTime);
    if (slotMins < currentMinutes - 10) return false;
    return !bookedIntervals.some((b) => slotMins >= b.start && slotMins < b.end);
  });
}

export function getHospitalRoomName(clinicName) {
  const clean = String(clinicName || '').trim().toLowerCase();
  return clean ? `hospital:${clean}` : '';
}

/**
 * Emits Socket.io updates to authenticated patient/doctor rooms AND strictly
 * to the specific hospital room matching clinicName.
 */
export function emitScopedRealtimeEvent(io, clinicName, eventName, payload) {
  if (!io) return;
  io.to('patients').to('doctors').emit(eventName, payload);
  const hospitalRoom = getHospitalRoomName(clinicName);
  if (hospitalRoom) {
    io.to(hospitalRoom).emit(eventName, payload);
  }
}

/**
 * Builds privacy-safe queue snapshot per doctor for scoped Hospital Reception TV and
 * patient-facing queue position tracking (zero phone numbers or medical notes).
 */
export function buildPrivacySafeReceptionSnapshot(doctors, todayAppointments, clinicName = '', now = new Date()) {
  const byDoctor = new Map();
  for (const appt of todayAppointments) {
    const docId = appt.doctorId.toString();
    const list = byDoctor.get(docId) || [];
    list.push(appt);
    byDoctor.set(docId, list);
  }

  const allClinics = Array.from(
    new Set(doctors.map((d) => d.clinicName).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b));

  const normalizedClinic = String(clinicName || '').trim().toLowerCase();
  const filteredDoctors =
    normalizedClinic && normalizedClinic !== 'all'
      ? doctors.filter(
          (d) => (d.clinicName || '').trim().toLowerCase() === normalizedClinic
        )
      : doctors;

  const cards = filteredDoctors
    .map((doc) => {
      const docId = doc._id.toString();
      const docAppts = byDoctor.get(docId) || [];
      const queue = buildDoctorTodayQueue(docAppts);

      const hasQueueToday =
        Boolean(queue.nowServing) ||
        queue.waitingList.length > 0 ||
        queue.finishedList.length > 0;
      const isActive = isDoctorAvailableToday(doc, docAppts, now);

      if (!hasQueueToday && !isActive) return null;

      const estimatedWaitMinutes =
        (queue.nowServing ? Number(queue.nowServing.duration) || 30 : 0) +
        queue.waitingList.reduce((sum, a) => sum + (Number(a.duration) || 30), 0);

      let boardStatus = 'available';
      if (doc.queuePaused) {
        boardStatus = 'paused';
      } else if (queue.nowServing) {
        boardStatus = 'serving';
      }

      const toSafeEntry = (entry) => ({
        id: entry.id,
        patientId: entry.patientId?.toString ? entry.patientId.toString() : entry.patientId,
        tokenNumber: entry.tokenNumber || 'T-01',
        maskedName: maskPatientName(entry.patientName),
        maskedInitials: formatMaskedInitials(entry.patientName),
        queueStatus: entry.queueStatus,
        duration: Number(entry.duration) || 30,
        time: entry.startTime,
        isWalkIn: Boolean(entry.isWalkIn),
      });

      const waitingSafe = queue.waitingList.map(toSafeEntry);

      return {
        doctorId: docId,
        doctorName: doc.name,
        specialty: doc.specialty,
        clinicName: doc.clinicName,
        avatar: doc.avatar || '',
        avatarBg: doc.avatarBg || 'from-teal-500 to-sky-600',
        initials: doc.initials || 'MD',
        queuePaused: Boolean(doc.queuePaused),
        boardStatus,
        nowServing: queue.nowServing ? toSafeEntry(queue.nowServing) : null,
        upNext: waitingSafe.slice(0, 3),
        waitingList: waitingSafe,
        waitingCount: waitingSafe.length,
        estimatedWaitMinutes,
        hasActiveQueue: Boolean(queue.nowServing) || waitingSafe.length > 0,
      };
    })
    .filter(Boolean)
    .sort((a, b) => {
      if (a.hasActiveQueue !== b.hasActiveQueue) {
        return a.hasActiveQueue ? -1 : 1;
      }
      if (Boolean(a.nowServing) !== Boolean(b.nowServing)) {
        return a.nowServing ? -1 : 1;
      }
      return a.doctorName.localeCompare(b.doctorName);
    });

  return {
    clinics: allClinics,
    doctors: cards,
    updatedAt: now.toISOString(),
  };
}
