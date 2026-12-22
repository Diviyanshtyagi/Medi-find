import {
  toDateKey,
  timeToMinutes,
  minutesToTime24,
  getDoctorAvailabilitySummary,
} from './availability.js';

export function formatTokenNumber(num) {
  return `T-${String(num).padStart(2, '0')}`;
}

export function parseTokenNumeric(tokenNumber) {
  if (!tokenNumber || typeof tokenNumber !== 'string') return 0;
  const match = tokenNumber.match(/(\d+)/);
  return match ? Number(match[1]) : 0;
}

/**
 * Computes the next sequential daily token (e.g. T-01, T-02) for a doctor on dateKey.
 */
export function getNextDailyToken(doctorId, dateKey, appointments) {
  let maxNum = 0;
  for (const appt of appointments) {
    if (appt.doctorId === doctorId && appt.date === dateKey && appt.tokenNumber) {
      const n = parseTokenNumeric(appt.tokenNumber);
      if (n > maxNum) maxNum = n;
    }
  }
  return formatTokenNumber(maxNum + 1);
}

/**
 * Ensures any active appointments on todayKey have a sequential tokenNumber,
 * queueStatus, and queueOrder (ordered by appointment time).
 */
export function normalizeTodayQueueTokens(appointments, now = new Date()) {
  const todayKey = toDateKey(now);
  let changed = false;

  // Group today's appointments by doctorId
  const byDoctor = new Map();
  for (const appt of appointments) {
    if (appt.date === todayKey) {
      const list = byDoctor.get(appt.doctorId) || [];
      list.push(appt);
      byDoctor.set(appt.doctorId, list);
    }
  }

  const updates = new Map();

  for (const [, docAppts] of byDoctor.entries()) {
    let maxNum = docAppts.reduce(
      (max, a) => Math.max(max, parseTokenNumeric(a.tokenNumber)),
      0
    );

    const sorted = [...docAppts].sort((a, b) =>
      `${a.time} ${a.createdAt || ''}`.localeCompare(`${b.time} ${b.createdAt || ''}`)
    );

    for (const appt of sorted) {
      const patch = {};
      if (!appt.tokenNumber) {
        maxNum += 1;
        patch.tokenNumber = formatTokenNumber(maxNum);
      }
      if (!appt.queueStatus) {
        if (appt.status === 'completed') {
          patch.queueStatus = 'completed';
        } else if (appt.status === 'cancelled') {
          patch.queueStatus = 'no-show';
        } else {
          patch.queueStatus = 'waiting';
        }
      }
      if (typeof appt.queueOrder !== 'number') {
        const tokenN = parseTokenNumeric(patch.tokenNumber || appt.tokenNumber) || maxNum;
        patch.queueOrder = tokenN * 100;
      }
      if (Object.keys(patch).length > 0) {
        updates.set(appt.id, patch);
        changed = true;
      }
    }
  }

  if (!changed) return appointments;
  return appointments.map((appt) =>
    updates.has(appt.id) ? { ...appt, ...updates.get(appt.id) } : appt
  );
}

const ACTIVE_WAITING_STATUSES = new Set(['waiting', 'checked-in', 'skipped']);

/**
 * Returns structured today's queue for a given doctor:
 * - nowServing: appointment with queueStatus === 'in-consultation'
 * - waitingList: active waiting/checked-in/skipped appointments in queue order
 * - finishedList: completed or no-show/cancelled appointments today
 */
export function getDoctorTodayQueue(doctorId, appointments, now = new Date()) {
  const todayKey = toDateKey(now);
  const todayAppts = appointments
    .filter((appt) => appt.doctorId === doctorId && appt.date === todayKey)
    .map((appt) => {
      const status = appt.status || 'upcoming';
      let qStatus = appt.queueStatus;
      if (!qStatus) {
        qStatus =
          status === 'completed'
            ? 'completed'
            : status === 'cancelled'
              ? 'no-show'
              : 'waiting';
      }
      return {
        ...appt,
        status,
        queueStatus: qStatus,
        queueOrder:
          typeof appt.queueOrder === 'number'
            ? appt.queueOrder
            : parseTokenNumeric(appt.tokenNumber) * 100 || timeToMinutes(appt.time),
      };
    });

  const nowServing =
    todayAppts.find((a) => a.queueStatus === 'in-consultation') || null;

  const waitingList = todayAppts
    .filter((a) => ACTIVE_WAITING_STATUSES.has(a.queueStatus) && a.status !== 'cancelled')
    .sort(
      (a, b) =>
        a.queueOrder - b.queueOrder ||
        a.time.localeCompare(b.time) ||
        parseTokenNumeric(a.tokenNumber) - parseTokenNumeric(b.tokenNumber)
    );

  const finishedList = todayAppts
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
 * Computes a patient's live queue position, now serving token, ahead count,
 * and estimated wait time for a specific today appointment.
 * Supports optional server clinicQueueSnapshot from /api/reception/queue.
 */
export function getPatientQueueTracker(
  patientAppointment,
  allAppointments,
  doctor,
  now = new Date(),
  clinicQueueSnapshot = null
) {
  if (!patientAppointment) return null;

  const queueStatus = patientAppointment.queueStatus || 'waiting';
  const isTurn = queueStatus === 'in-consultation';
  const isFinished =
    queueStatus === 'completed' ||
    queueStatus === 'no-show' ||
    patientAppointment.status === 'cancelled';

  if (isFinished) return null;

  let nowServing = null;
  let waitingList = [];

  if (clinicQueueSnapshot) {
    nowServing = clinicQueueSnapshot.nowServing || null;
    waitingList = clinicQueueSnapshot.waitingList || [];
  } else {
    const localQueue = getDoctorTodayQueue(
      patientAppointment.doctorId,
      allAppointments,
      now
    );
    nowServing = localQueue.nowServing;
    waitingList = localQueue.waitingList;
  }

  let aheadList = [];
  if (!isTurn) {
    if (nowServing) {
      aheadList.push(nowServing);
    }
    const idxInWaiting = waitingList.findIndex((a) => a.id === patientAppointment.id);
    if (idxInWaiting > 0) {
      aheadList = aheadList.concat(waitingList.slice(0, idxInWaiting));
    }
  }

  const patientsAheadCount = aheadList.length;
  const estimatedWaitMinutes = aheadList.reduce(
    (sum, appt) => sum + (Number(appt.duration) || 30),
    0
  );

  const isNext =
    !isTurn &&
    (patientsAheadCount === 1 || (patientsAheadCount === 0 && !nowServing));

  const upNextId = waitingList[0]?.id || null;
  const combined = [...(nowServing ? [nowServing] : []), ...waitingList].sort(
    (a, b) =>
      parseTokenNumeric(a.tokenNumber) - parseTokenNumeric(b.tokenNumber) ||
      (a.queueOrder || 0) - (b.queueOrder || 0)
  );

  const waitingEntries = combined.map((entry) => {
    const isCurrentUser =
      entry.id === patientAppointment.id ||
      (Boolean(patientAppointment.patientId) &&
        entry.patientId === patientAppointment.patientId);

    let liveStatus = 'waiting';
    if (entry.queueStatus === 'in-consultation') {
      liveStatus = 'in-room';
    } else if (entry.id === upNextId) {
      liveStatus = 'up-next';
    } else if (entry.queueStatus === 'checked-in') {
      liveStatus = 'checked-in';
    } else if (entry.queueStatus === 'skipped') {
      liveStatus = 'skipped';
    }

    return {
      id: entry.id,
      tokenNumber: entry.tokenNumber || 'T-01',
      patientLabel: isCurrentUser
        ? 'You'
        : entry.maskedName || maskPatientName(entry.patientName),
      isCurrentUser,
      liveStatus,
      duration: Number(entry.duration) || 30,
      time: entry.time || entry.startTime,
    };
  });

  return {
    appointment: patientAppointment,
    doctor,
    yourToken: patientAppointment.tokenNumber || 'T-01',
    nowServingToken: nowServing?.tokenNumber || null,
    queueStatus,
    patientsAheadCount,
    estimatedWaitMinutes,
    isTurn,
    isNext,
    isQueuePaused: Boolean(clinicQueueSnapshot?.queuePaused ?? doctor?.queuePaused),
    waitingEntries,
  };
}

/**
 * Masks patient name for privacy in the public/patient waiting list (e.g. "Maya Lin" -> "M*** L***").
 */
export function maskPatientName(fullName) {
  if (!fullName || typeof fullName !== 'string') return 'Patient';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'Patient';
  return parts.map((p) => `${p[0].toUpperCase()}***`).join(' ');
}

/**
 * Builds the privacy-friendly Live Waiting List for a doctor's active queue today,
 * ordered by token number.
 */
export function getPatientLiveWaitingList(
  doctorId,
  patientAppointmentId,
  currentUserId,
  allAppointments,
  now = new Date()
) {
  const { nowServing, waitingList } = getDoctorTodayQueue(
    doctorId,
    allAppointments,
    now
  );

  const upNextId = waitingList[0]?.id || null;
  const combined = [...(nowServing ? [nowServing] : []), ...waitingList].sort(
    (a, b) =>
      parseTokenNumeric(a.tokenNumber) - parseTokenNumeric(b.tokenNumber) ||
      a.queueOrder - b.queueOrder
  );

  return combined.map((entry) => {
    const isCurrentUser =
      entry.id === patientAppointmentId ||
      (Boolean(currentUserId) && entry.patientId === currentUserId);

    let liveStatus = 'waiting';
    if (entry.queueStatus === 'in-consultation') {
      liveStatus = 'in-room';
    } else if (entry.id === upNextId) {
      liveStatus = 'up-next';
    } else if (entry.queueStatus === 'checked-in') {
      liveStatus = 'checked-in';
    } else if (entry.queueStatus === 'skipped') {
      liveStatus = 'skipped';
    }

    return {
      id: entry.id,
      tokenNumber: entry.tokenNumber || 'T-01',
      patientLabel: isCurrentUser ? 'You' : maskPatientName(entry.patientName),
      isCurrentUser,
      liveStatus,
      duration: Number(entry.duration) || 30,
      time: entry.time,
    };
  });
}

/**
 * Returns all active today queue trackers for a signed-in patient.
 */
export function getActivePatientTrackers(
  currentUser,
  appointments,
  doctors,
  now = new Date(),
  clinicQueues = []
) {
  if (!currentUser || currentUser.role !== 'patient') return [];
  const todayKey = toDateKey(now);
  const doctorById = new Map(doctors.map((d) => [d.id, d]));
  const queueByDoctorId = new Map(
    (clinicQueues || []).map((q) => [q.doctorId, q])
  );

  return appointments
    .filter(
      (appt) =>
        appt.patientId === currentUser.id &&
        appt.date === todayKey &&
        (appt.status || 'upcoming') === 'upcoming'
    )
    .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
    .map((appt) =>
      getPatientQueueTracker(
        appt,
        appointments,
        doctorById.get(appt.doctorId),
        now,
        queueByDoctorId.get(appt.doctorId) || null
      )
    )
    .filter(Boolean);
}

/**
 * Returns current local HH:MM string rounded to nearest minute for walk-in entries.
 */
export function getCurrentTime24(now = new Date()) {
  return minutesToTime24(now.getHours() * 60 + now.getMinutes());
}

/**
 * Formats a patient name into privacy-friendly initials (e.g. "Maya Lin" -> "M. L.").
 */
export function formatMaskedInitials(fullName) {
  if (!fullName || typeof fullName !== 'string') return '';
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '';
  return parts.map((p) => `${p[0].toUpperCase()}.`).join(' ');
}

/**
 * Builds the live Reception TV Board list of active or queue-holding doctors,
 * optionally filtered by clinic/hospital name.
 */
export function getReceptionBoardDoctors(
  doctors,
  appointments,
  clinicFilter = 'all',
  now = new Date()
) {
  const todayKey = toDateKey(now);

  const cards = doctors
    .filter((doc) => clinicFilter === 'all' || doc.clinic === clinicFilter)
    .map((doctor) => {
      const queue = getDoctorTodayQueue(doctor.id, appointments, now);
      const availability = getDoctorAvailabilitySummary(
        doctor,
        appointments,
        todayKey,
        now
      );

      const hasQueueToday =
        Boolean(queue.nowServing) ||
        queue.waitingList.length > 0 ||
        queue.finishedList.length > 0;

      const isActiveDoctor =
        doctor.manualStatus === 'available_now' ||
        doctor.manualStatus === 'next_available' ||
        (doctor.manualStatus !== 'off_duty' && availability.isAvailableToday);

      if (!hasQueueToday && !isActiveDoctor) {
        return null;
      }

      const estimatedWaitMinutes =
        (queue.nowServing ? Number(queue.nowServing.duration) || 30 : 0) +
        queue.waitingList.reduce(
          (sum, appt) => sum + (Number(appt.duration) || 30),
          0
        );

      let boardStatus = 'available';
      if (doctor.queuePaused) {
        boardStatus = 'paused';
      } else if (queue.nowServing) {
        boardStatus = 'serving';
      }

      return {
        doctor,
        queue,
        availability,
        boardStatus,
        waitingCount: queue.waitingList.length,
        estimatedWaitMinutes,
        upNextTokens: queue.waitingList.slice(0, 3),
        hasActiveQueue: Boolean(queue.nowServing) || queue.waitingList.length > 0,
      };
    })
    .filter(Boolean);

  // Prioritize doctors with active patients (serving or waiting) first, then keep stable name order
  return cards.sort((a, b) => {
    if (a.hasActiveQueue !== b.hasActiveQueue) {
      return a.hasActiveQueue ? -1 : 1;
    }
    if (Boolean(a.queue.nowServing) !== Boolean(b.queue.nowServing)) {
      return a.queue.nowServing ? -1 : 1;
    }
    return a.doctor.name.localeCompare(b.doctor.name);
  });
}
