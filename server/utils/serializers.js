export function dbStatusToManualStatus(dbStatus) {
  if (dbStatus === 'available') return 'available_now';
  if (dbStatus === 'later') return 'next_available';
  if (dbStatus === 'off-duty') return 'off_duty';
  return null;
}

export function manualStatusToDbStatus(inputStatus) {
  if (inputStatus === 'available_now' || inputStatus === 'available') return 'available';
  if (inputStatus === 'next_available' || inputStatus === 'later') return 'later';
  if (inputStatus === 'off_duty' || inputStatus === 'off-duty') return 'off-duty';
  return null;
}

export function serializeUser(user, doctorDoc = null) {
  const userLat = user.location?.coordinates?.lat;
  const userLng = user.location?.coordinates?.lng;
  const hasUserCoords = userLat !== null && userLat !== undefined && userLng !== null && userLng !== undefined;

  const resolvedAddress =
    user.location?.address ||
    (user.role === 'hospital' ? user.hospitalAddress : '') ||
    doctorDoc?.address ||
    '';

  const resolvedCoords = hasUserCoords
    ? { lat: Number(userLat), lng: Number(userLng) }
    : doctorDoc?.coordinates
      ? { lat: Number(doctorDoc.coordinates.lat), lng: Number(doctorDoc.coordinates.lng) }
      : { lat: null, lng: null };

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    role: user.role,
    doctorId: user.doctorId ? user.doctorId.toString() : null,
    clinicName: user.clinicName || doctorDoc?.clinicName || '',
    hospitalAddress: user.hospitalAddress || resolvedAddress,
    location: {
      address: resolvedAddress,
      coordinates: resolvedCoords,
    },
    photo: doctorDoc?.avatar || '',
  };
}

/**
 * Serializes a Mongoose Doctor doc with both canonical API schema fields and
 * React frontend aliases (clinic, fee, photo, manualStatus, dateSlotOverrides).
 */
export function serializeDoctor(doc) {
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  const id = plain._id.toString();

  const dateSlotOverrides = {};
  if (Array.isArray(plain.availability)) {
    for (const entry of plain.availability) {
      if (entry?.date) {
        dateSlotOverrides[entry.date] = Array.isArray(entry.slots) ? entry.slots : [];
      }
    }
  }

  const manualStatus = dbStatusToManualStatus(plain.status);

  return {
    id,
    slug: plain.slug || id,
    name: plain.name,
    specialty: plain.specialty,
    qualifications: plain.qualifications || 'MD',
    experience: plain.experience ?? 5,
    bio: plain.bio || '',
    avatar: plain.avatar || '',
    photo: plain.avatar || '',
    avatarBg: plain.avatarBg || 'from-teal-500 to-sky-600',
    initials: plain.initials || 'MD',
    clinicName: plain.clinicName,
    clinic: plain.clinicName,
    location: plain.location || plain.clinicName,
    address: plain.address,
    coordinates: plain.coordinates || { lat: -33.8688, lng: 151.2093 },
    consultationFee: plain.consultationFee,
    fee: plain.consultationFee,
    upiId: plain.upiId || 'medifind.clinic@okaxis',
    rating: plain.rating ?? 5.0,
    reviewCount: plain.reviewCount ?? 1,
    treatedSymptoms: plain.treatedSymptoms || [],
    supportedDurations:
      Array.isArray(plain.supportedDurations) && plain.supportedDurations.length > 0
        ? plain.supportedDurations
        : [15, 30, 45, 60],
    status: plain.status ?? null,
    manualStatus,
    queuePaused: Boolean(plain.queuePaused),
    weeklySchedule: plain.weeklySchedule || {},
    availability: plain.availability || [],
    dateSlotOverrides,
    preBookedToday: plain.preBookedToday || [],
    offDutyReason: plain.offDutyReason || '',
  };
}

/**
 * Serializes a Mongoose Appointment doc with both canonical API schema fields
 * and React frontend aliases (time, phone, clinic).
 */
export function serializeAppointment(appt) {
  const plain = typeof appt.toObject === 'function' ? appt.toObject() : appt;
  const id = plain._id.toString();

  return {
    id,
    patientId: plain.patientId?.toString ? plain.patientId.toString() : plain.patientId,
    patientName: plain.patientName,
    patientPhone: plain.patientPhone || '',
    phone: plain.patientPhone || '',
    doctorId: plain.doctorId?.toString ? plain.doctorId.toString() : plain.doctorId,
    doctorName: plain.doctorName,
    specialty: plain.specialty || '',
    clinicName: plain.clinicName,
    clinic: plain.clinicName,
    location: plain.location || plain.clinicName,
    fee: plain.fee ?? 0,
    date: plain.date,
    startTime: plain.startTime,
    time: plain.startTime,
    endTime: plain.endTime,
    duration: Number(plain.duration) || 30,
    symptomNote: plain.symptomNote || '',
    status: plain.status || 'upcoming',
    cancelledBy: plain.cancelledBy || null,
    cancelledAt: plain.cancelledAt || null,
    isWalkIn: Boolean(plain.isWalkIn),
    tokenNumber: plain.tokenNumber || null,
    queueStatus: plain.queueStatus || null,
    queueOrder: typeof plain.queueOrder === 'number' ? plain.queueOrder : 0,
    prescription: plain.prescription || null,
    review: plain.review || null,
    payment: plain.payment
      ? {
          amount: Number(plain.payment.amount ?? plain.fee ?? 0),
          currency: plain.payment.currency || 'INR',
          method: plain.payment.method || 'pay-at-clinic',
          status: plain.payment.status || 'pending',
          razorpayOrderId: plain.payment.razorpayOrderId || '',
          razorpayPaymentId: plain.payment.razorpayPaymentId || '',
          razorpaySignature: plain.payment.razorpaySignature || '',
          utrNumber: plain.payment.utrNumber || '',
          paidAt: plain.payment.paidAt || null,
          refundedAt: plain.payment.refundedAt || null,
        }
      : {
          amount: Number(plain.fee ?? 0),
          currency: 'INR',
          method: 'pay-at-clinic',
          status: 'pending',
          razorpayOrderId: '',
          razorpayPaymentId: '',
          razorpaySignature: '',
          utrNumber: '',
          paidAt: null,
          refundedAt: null,
        },
    createdAt: plain.createdAt,
  };
}
