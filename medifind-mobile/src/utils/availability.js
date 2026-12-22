const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 0, 0, 0, 0);
}

export function addDays(date, days) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + days);
  return copy;
}

export const ALL_DURATION_OPTIONS = [15, 30, 45, 60];

export function minutesToTime24(totalMinutes) {
  const clamped = ((totalMinutes % 1440) + 1440) % 1440;
  const h = String(Math.floor(clamped / 60)).padStart(2, '0');
  const m = String(clamped % 60).padStart(2, '0');
  return `${h}:${m}`;
}

export function calculateEndTime24(startTime24, durationMinutes = 30) {
  return minutesToTime24(timeToMinutes(startTime24) + durationMinutes);
}

export function formatTimeRange12h(startTime24, durationMinutes = 30) {
  const end24 = calculateEndTime24(startTime24, durationMinutes);
  return `${formatTime12h(startTime24)} – ${formatTime12h(end24)}`;
}

export function getDoctorSupportedDurations(doctor) {
  if (Array.isArray(doctor?.supportedDurations) && doctor.supportedDurations.length > 0) {
    return [...doctor.supportedDurations].sort((a, b) => a - b);
  }
  return ALL_DURATION_OPTIONS;
}

export function calculateDurationFee(baseFee30, durationMinutes = 30) {
  if (durationMinutes === 30) return Math.round(baseFee30);
  return Math.max(50, Math.round(baseFee30 * (durationMinutes / 30)));
}

export function timeToMinutes(time24) {
  const [h, m] = time24.split(':').map(Number);
  return h * 60 + m;
}

export function formatTime12h(time24) {
  const [h, m] = time24.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatDayLabel(dateKey, now = new Date()) {
  const todayKey = toDateKey(now);
  const tomorrowKey = toDateKey(addDays(now, 1));
  if (dateKey === todayKey) return 'Today';
  if (dateKey === tomorrowKey) return 'Tomorrow';
  const d = parseDateKey(dateKey);
  return `${WEEKDAY_SHORT[d.getDay()]}, ${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatShortDay(dateKey, now = new Date()) {
  const todayKey = toDateKey(now);
  const tomorrowKey = toDateKey(addDays(now, 1));
  if (dateKey === todayKey) return 'Today';
  if (dateKey === tomorrowKey) return 'Tomorrow';
  const d = parseDateKey(dateKey);
  return `${WEEKDAY_SHORT[d.getDay()]}`;
}

export function getNextSevenDays(now = new Date()) {
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(now, i);
    const dateKey = toDateKey(d);
    days.push({
      dateKey,
      weekdayShort: WEEKDAY_SHORT[d.getDay()],
      dayNum: d.getDate(),
      monthShort: MONTH_SHORT[d.getMonth()],
      label: formatDayLabel(dateKey, now),
      shortLabel: i === 0 ? 'Today' : i === 1 ? 'Tmrw' : WEEKDAY_SHORT[d.getDay()],
    });
  }
  return days;
}

export function generateTimeRangeSlots(start24, end24, intervalMins = 30) {
  const startM = timeToMinutes(start24);
  const endM = timeToMinutes(end24);
  if (Number.isNaN(startM) || Number.isNaN(endM) || endM < startM || intervalMins <= 0) {
    return [];
  }
  const result = [];
  for (let m = startM; m <= endM; m += intervalMins) {
    const h = String(Math.floor(m / 60)).padStart(2, '0');
    const min = String(m % 60).padStart(2, '0');
    result.push(`${h}:${min}`);
  }
  return result;
}

export function sortUniqueTimeSlots(slots) {
  return Array.from(new Set(slots)).sort((a, b) => timeToMinutes(a) - timeToMinutes(b));
}

/**
 * Builds contiguous clinic window intervals [startMin, endMin) from raw slot strings.
 */
function buildClinicWindows(rawSlots) {
  if (!rawSlots || rawSlots.length === 0) return [];
  const sortedMins = Array.from(new Set(rawSlots.map(timeToMinutes))).sort((a, b) => a - b);

  let step = 30;
  for (let i = 1; i < sortedMins.length; i++) {
    const gap = sortedMins[i] - sortedMins[i - 1];
    if (gap > 0 && gap <= 60) {
      step = Math.min(step, gap);
    }
  }
  if (sortedMins.length >= 2 && sortedMins.every((m, idx) => idx === 0 || m - sortedMins[idx - 1] === 60)) {
    step = 60;
  }

  const windows = [];
  let blockStart = sortedMins[0];
  let blockEnd = sortedMins[0] + step;

  for (let i = 1; i < sortedMins.length; i++) {
    const m = sortedMins[i];
    if (m <= blockEnd) {
      blockEnd = Math.max(blockEnd, m + step);
    } else {
      windows.push({ start: blockStart, end: blockEnd });
      blockStart = m;
      blockEnd = m + step;
    }
  }
  windows.push({ start: blockStart, end: blockEnd });
  return windows;
}

/**
 * Returns booked intervals [startMin, endMin) for a doctor on a given dateKey.
 */
export function getBookedIntervalsForDate(doctor, dateKey, bookedAppointments = [], now = new Date()) {
  const todayKey = toDateKey(now);
  const isToday = dateKey === todayKey;
  const intervals = [];

  if (isToday) {
    for (const time24 of doctor.preBookedToday || []) {
      const start = timeToMinutes(time24);
      intervals.push({ start, end: start + 30, source: 'clinic' });
    }
  }

  for (const appt of bookedAppointments) {
    if (
      appt.doctorId === doctor.id &&
      appt.date === dateKey &&
      appt.status !== 'cancelled' &&
      !appt.isWalkIn
    ) {
      const start = timeToMinutes(appt.time);
      const duration = Number(appt.duration) || 30;
      intervals.push({ start, end: start + duration, source: 'user', time: appt.time });
    }
  }

  return intervals;
}

/**
 * Returns all schedule slots for a doctor on a given dateKey with booking, past,
 * and duration-compatibility metadata.
 */
export function getDoctorSlotsForDate(
  doctor,
  dateKey,
  bookedAppointments = [],
  now = new Date(),
  requestedDuration = null
) {
  const dateObj = parseDateKey(dateKey);
  const dayOfWeek = dateObj.getDay();
  const hasOverride =
    doctor.dateSlotOverrides &&
    Object.prototype.hasOwnProperty.call(doctor.dateSlotOverrides, dateKey);
  const rawSlots = hasOverride
    ? doctor.dateSlotOverrides[dateKey] || []
    : doctor.weeklySchedule?.[dayOfWeek] || [];
  const todayKey = toDateKey(now);
  const isToday = dateKey === todayKey;
  const isBeforeToday = dateKey < todayKey;
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const bookedIntervals = getBookedIntervalsForDate(doctor, dateKey, bookedAppointments, now);
  const clinicWindows = buildClinicWindows(rawSlots);

  return rawSlots.map((time24) => {
    const slotMins = timeToMinutes(time24);
    const isPast = isBeforeToday || (isToday && slotMins < currentMinutes - 10);

    // Slot is occupied if its start falls inside any booked [start, end) interval
    const occupyingBooking = bookedIntervals.find(
      (b) => slotMins >= b.start && slotMins < b.end
    );
    const isBooked = Boolean(occupyingBooking);
    const isUserBooked = occupyingBooking?.source === 'user';

    // Check if requestedDuration fits without colliding or exceeding clinic window
    let conflictReason = '';
    if (!isPast && !isBooked && requestedDuration) {
      const candidateEnd = slotMins + requestedDuration;
      const collision = bookedIntervals.find(
        (b) => slotMins < b.end && candidateEnd > b.start
      );
      if (collision) {
        conflictReason = `Overlaps with ${formatTime12h(minutesToTime24(collision.start))} booking`;
      } else {
        const enclosingWindow = clinicWindows.find(
          (w) => slotMins >= w.start && slotMins < w.end
        );
        if (enclosingWindow && candidateEnd > enclosingWindow.end) {
          conflictReason = `Exceeds clinic hours (ends ${formatTime12h(minutesToTime24(enclosingWindow.end))})`;
        }
      }
    }

    const fitsDuration = !conflictReason;

    return {
      time: time24,
      displayTime: formatTime12h(time24),
      isPast,
      isBooked,
      isUserBooked,
      conflictReason,
      fitsDuration,
      isAvailable: !isPast && !isBooked && fitsDuration,
    };
  });
}

/**
 * Computes a doctor's live availability status, badge label, next 3 open slots,
 * and earliest availability offset for sorting/filtering.
 */
export function getDoctorAvailabilitySummary(
  doctor,
  bookedAppointments = [],
  selectedDateKey = '',
  now = new Date()
) {
  const todayKey = toDateKey(now);
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  // If a specific date is selected, evaluate availability strictly on that date
  if (selectedDateKey) {
    const isToday = selectedDateKey === todayKey;
    if (isToday && doctor.manualStatus === 'off_duty') {
      return {
        status: 'off_duty',
        badgeText: 'Booked / Off Duty',
        isAvailableNow: false,
        isAvailableToday: false,
        isAvailableOnSelectedDate: false,
        nextThreeSlots: [],
        earliestMinutesFromNow: Number.MAX_SAFE_INTEGER,
      };
    }

    const slots = getDoctorSlotsForDate(doctor, selectedDateKey, bookedAppointments, now);
    const openSlots = slots.filter((s) => s.isAvailable);

    if (openSlots.length === 0) {
      if (isToday && doctor.manualStatus === 'available_now') {
        return {
          status: 'available_now',
          badgeText: 'Available Now',
          isAvailableNow: true,
          isAvailableToday: true,
          isAvailableOnSelectedDate: true,
          nextThreeSlots: [],
          earliestMinutesFromNow: currentMinutes,
        };
      }
      return {
        status: 'off_duty',
        badgeText: 'Booked / Off Duty',
        isAvailableNow: false,
        isAvailableToday: false,
        isAvailableOnSelectedDate: false,
        nextThreeSlots: [],
        earliestMinutesFromNow: Number.MAX_SAFE_INTEGER,
      };
    }

    const firstSlot = openSlots[0];
    const firstMins = timeToMinutes(firstSlot.time);
    const isNow =
      isToday &&
      (doctor.manualStatus === 'available_now' ||
        (doctor.manualStatus !== 'next_available' &&
          firstMins >= currentMinutes - 10 &&
          firstMins <= currentMinutes + 45));

    const dayDiff = Math.max(
      0,
      Math.round((parseDateKey(selectedDateKey) - parseDateKey(todayKey)) / 86400000)
    );

    const nextThreeSlots = openSlots.slice(0, 3).map((s) => ({
      dateKey: selectedDateKey,
      dayLabel: formatShortDay(selectedDateKey, now),
      fullDayLabel: formatDayLabel(selectedDateKey, now),
      time: s.time,
      displayTime: s.displayTime,
    }));

    const dayText = formatDayLabel(selectedDateKey, now);
    return {
      status: isNow ? 'available_now' : 'next_available',
      badgeText: isNow ? 'Available Now' : `Next Available: ${dayText}, ${firstSlot.displayTime}`,
      isAvailableNow: isNow,
      isAvailableToday: isToday,
      isAvailableOnSelectedDate: true,
      nextThreeSlots,
      earliestMinutesFromNow: dayDiff * 1440 + firstMins,
    };
  }

  // Standard 7-day rolling scan
  const collectedOpen = [];
  let isAvailableNow = false;
  let isAvailableToday = false;
  let earliestMinutesFromNow = Number.MAX_SAFE_INTEGER;

  for (let offset = 0; offset < 7; offset++) {
    const dateObj = addDays(now, offset);
    const dateKey = toDateKey(dateObj);
    const slots = getDoctorSlotsForDate(doctor, dateKey, bookedAppointments, now);
    const openSlots = slots.filter((s) => s.isAvailable);

    if (openSlots.length > 0) {
      if (offset === 0) {
        isAvailableToday = true;
        const firstMins = timeToMinutes(openSlots[0].time);
        if (firstMins >= currentMinutes - 10 && firstMins <= currentMinutes + 45) {
          isAvailableNow = true;
        }
      }

      for (const slot of openSlots) {
        if (collectedOpen.length === 0) {
          earliestMinutesFromNow = offset * 1440 + timeToMinutes(slot.time);
        }
        if (collectedOpen.length < 3) {
          collectedOpen.push({
            dateKey,
            dayLabel: formatShortDay(dateKey, now),
            fullDayLabel: formatDayLabel(dateKey, now),
            time: slot.time,
            displayTime: slot.displayTime,
          });
        }
      }
    }

    if (collectedOpen.length >= 3 && offset >= 0) {
      break;
    }
  }

  if (doctor.manualStatus === 'off_duty') {
    return {
      status: 'off_duty',
      badgeText: 'Booked / Off Duty',
      isAvailableNow: false,
      isAvailableToday: false,
      isAvailableOnSelectedDate: false,
      nextThreeSlots: [],
      earliestMinutesFromNow: Number.MAX_SAFE_INTEGER,
    };
  }

  if (collectedOpen.length === 0) {
    if (doctor.manualStatus === 'available_now') {
      return {
        status: 'available_now',
        badgeText: 'Available Now',
        isAvailableNow: true,
        isAvailableToday: true,
        isAvailableOnSelectedDate: true,
        nextThreeSlots: [],
        earliestMinutesFromNow: currentMinutes,
      };
    }
    if (doctor.manualStatus === 'next_available') {
      return {
        status: 'next_available',
        badgeText: 'Available Later',
        isAvailableNow: false,
        isAvailableToday: true,
        isAvailableOnSelectedDate: false,
        nextThreeSlots: [],
        earliestMinutesFromNow: Number.MAX_SAFE_INTEGER - 1,
      };
    }
    return {
      status: 'off_duty',
      badgeText: 'Booked / Off Duty',
      isAvailableNow: false,
      isAvailableToday: false,
      isAvailableOnSelectedDate: false,
      nextThreeSlots: [],
      earliestMinutesFromNow: Number.MAX_SAFE_INTEGER,
    };
  }

  const first = collectedOpen[0];
  let resolvedStatus = isAvailableNow ? 'available_now' : 'next_available';
  let resolvedIsNow = isAvailableNow;
  let resolvedIsToday = isAvailableToday;
  let resolvedEarliest = earliestMinutesFromNow;
  let resolvedBadge = isAvailableNow
    ? 'Available Now'
    : `Next Available: ${first.dayLabel}, ${first.displayTime}`;

  if (doctor.manualStatus === 'available_now') {
    resolvedStatus = 'available_now';
    resolvedIsNow = true;
    resolvedIsToday = true;
    resolvedEarliest = Math.min(earliestMinutesFromNow, currentMinutes);
    resolvedBadge = 'Available Now';
  } else if (doctor.manualStatus === 'next_available') {
    resolvedStatus = 'next_available';
    resolvedIsNow = false;
    resolvedBadge = `Next Available: ${first.dayLabel}, ${first.displayTime}`;
  }

  return {
    status: resolvedStatus,
    badgeText: resolvedBadge,
    isAvailableNow: resolvedIsNow,
    isAvailableToday: resolvedIsToday,
    isAvailableOnSelectedDate: true,
    nextThreeSlots: collectedOpen,
    earliestMinutesFromNow: resolvedEarliest,
  };
}
