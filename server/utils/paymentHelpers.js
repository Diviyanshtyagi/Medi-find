import crypto from 'crypto';
import Razorpay from 'razorpay';
import Appointment from '../models/Appointment.js';
import { timeToMinutes } from './queueHelpers.js';

export function hasLiveRazorpayKeys() {
  const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  return Boolean(
    keyId &&
      keySecret &&
      keyId !== 'your_razorpay_key_id' &&
      keySecret !== 'your_razorpay_key_secret'
  );
}

export function getRazorpayClient() {
  if (!hasLiveRazorpayKeys()) return null;
  return new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID.trim(),
    key_secret: process.env.RAZORPAY_KEY_SECRET.trim(),
  });
}

export function calculateConsultationAmount(baseFee, durationMinutes = 30) {
  const base = Number(baseFee) || 0;
  const duration = Number(durationMinutes) || 30;
  if (duration === 30) return Math.round(base);
  return Math.max(50, Math.round(base * (duration / 30)));
}

export function verifyRazorpaySignature(orderId, paymentId, signature) {
  const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!keySecret) return false;
  const expected = crypto
    .createHmac('sha256', keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return expected === signature;
}

/**
 * Checks if a scheduled slot overlaps with doctor.preBookedToday or existing bookings.
 */
export async function findSlotOverlapError(doctor, date, startTime, duration, todayKey) {
  const startMin = timeToMinutes(startTime);
  const endMin = startMin + Number(duration || 30);

  if (date === todayKey) {
    for (const preTime of doctor.preBookedToday || []) {
      const bStart = timeToMinutes(preTime);
      const bEnd = bStart + 30;
      if (startMin < bEnd && endMin > bStart) {
        return `Time slot overlaps with clinic pre-booked slot at ${preTime}.`;
      }
    }
  }

  const existingSameDay = await Appointment.find({
    doctorId: doctor._id,
    date,
    status: { $ne: 'cancelled' },
  });

  for (const appt of existingSameDay) {
    if (appt.isWalkIn) continue;
    const bStart = timeToMinutes(appt.startTime);
    const bEnd = bStart + (Number(appt.duration) || 30);
    if (startMin < bEnd && endMin > bStart) {
      return `Time slot overlaps with an existing appointment at ${appt.startTime}.`;
    }
  }

  return '';
}

/**
 * Refunds a paid appointment (calling Razorpay Refunds API when live keys are configured).
 */
export async function processAppointmentRefund(appt) {
  if (!appt?.payment || appt.payment.status !== 'paid') {
    return false;
  }

  const client = getRazorpayClient();
  const paymentId = appt.payment.razorpayPaymentId;

  if (client && paymentId && !paymentId.startsWith('pay_demo_')) {
    await client.payments.refund(paymentId, {
      amount: Math.round((Number(appt.payment.amount) || Number(appt.fee) || 0) * 100),
      notes: {
        appointmentId: appt._id.toString(),
        reason: 'Cancelled before consultation',
      },
    });
  }

  appt.payment.status = 'refunded';
  appt.payment.refundedAt = new Date();
  return true;
}
