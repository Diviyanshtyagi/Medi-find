import crypto from 'crypto';
import express from 'express';
import nodemailer from 'nodemailer';
import User from '../models/User.js';
import Doctor from '../models/Doctor.js';
import { authenticate, signAuthToken } from '../middleware/auth.js';
import { serializeUser, serializeDoctor } from '../utils/serializers.js';
import { emitScopedRealtimeEvent } from '../utils/queueHelpers.js';

const router = express.Router();

const OTP_EXPIRY_MS = 10 * 60 * 1000;

function hashOtp(otp) {
  return crypto.createHash('sha256').update(String(otp).trim()).digest('hex');
}

function hasSmtpCredentials() {
  return Boolean(
    (process.env.EMAIL_USER || '').trim() &&
      (process.env.EMAIL_PASS || '').trim()
  );
}

async function sendResetOtpEmail({ to, name, otp }) {
  const host = (process.env.EMAIL_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.EMAIL_PORT) || 587;
  const user = process.env.EMAIL_USER.trim();
  const pass = process.env.EMAIL_PASS.trim();

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
  });

  await transporter.sendMail({
    from: `"MediFind Support" <${user}>`,
    to,
    subject: 'MediFind Password Reset OTP Code',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
        <h2 style="color: #0d9488; margin-top: 0;">MediFind Password Reset</h2>
        <p style="color: #334155;">Hello ${name || 'there'},</p>
        <p style="color: #334155;">Use the following 6-digit verification code to reset your MediFind password. This code expires in <strong>10 minutes</strong>.</p>
        <div style="margin: 24px 0; padding: 16px; background: #f0fdfa; border: 1px solid #99f6e4; border-radius: 12px; text-align: center;">
          <span style="font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #0f172a;">${otp}</span>
        </div>
        <p style="color: #64748b; font-size: 12px;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}

async function validateUserOtp(email, otp) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const cleanOtp = String(otp || '').trim();

  if (!normalizedEmail || !/^\d{6}$/.test(cleanOtp)) {
    return {
      ok: false,
      status: 400,
      error: 'Please enter a valid email and 6-digit verification code.',
    };
  }

  const user = await User.findOne({ email: normalizedEmail });
  if (!user || !user.resetPasswordOtp || !user.resetPasswordExpires) {
    return {
      ok: false,
      status: 400,
      error: 'No active reset request found for this email. Please request a new code.',
    };
  }

  if (Date.now() > new Date(user.resetPasswordExpires).getTime()) {
    return {
      ok: false,
      status: 400,
      error: 'This verification code has expired. Please request a new code.',
    };
  }

  if (hashOtp(cleanOtp) !== user.resetPasswordOtp) {
    return {
      ok: false,
      status: 400,
      error: 'Invalid verification code. Please check the 6-digit OTP and try again.',
    };
  }

  return { ok: true, user };
}

function normalizeLocationInput(rawLocation, fallbackAddress = '', fallbackCoords = null) {
  const addr = String(rawLocation?.address ?? fallbackAddress ?? '').trim();
  const rawLat = rawLocation?.coordinates?.lat ?? rawLocation?.lat ?? fallbackCoords?.lat;
  const rawLng = rawLocation?.coordinates?.lng ?? rawLocation?.lng ?? fallbackCoords?.lng;

  const latNum = rawLat !== null && rawLat !== undefined && rawLat !== '' ? Number(rawLat) : null;
  const lngNum = rawLng !== null && rawLng !== undefined && rawLng !== '' ? Number(rawLng) : null;

  const validCoords =
    latNum !== null &&
    lngNum !== null &&
    !Number.isNaN(latNum) &&
    !Number.isNaN(lngNum);

  return {
    address: addr,
    coordinates: validCoords
      ? { lat: latNum, lng: lngNum }
      : { lat: null, lng: null },
  };
}

function buildDoctorEmail(name) {
  const clean = name
    .replace(/^dr\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  return `${clean}@medifind.demo`;
}

/**
 * GET /api/auth/demo-doctors
 * Public helper for the Sign-In card's Demo Doctor dropdown (names, specialties, emails only).
 */
router.get('/demo-doctors', async (req, res) => {
  try {
    const doctors = await Doctor.find().sort({ createdAt: 1 });
    const doctorUsers = await User.find({ role: 'doctor' }).select('email doctorId');
    const emailByDocId = new Map(
      doctorUsers
        .filter((u) => u.doctorId)
        .map((u) => [u.doctorId.toString(), u.email])
    );

    const list = doctors.map((d) => ({
      id: d._id.toString(),
      name: d.name,
      specialty: d.specialty,
      email: emailByDocId.get(d._id.toString()) || buildDoctorEmail(d.name),
    }));

    return res.json({ doctors: list });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load demo doctors.' });
  }
});

/**
 * GET /api/auth/demo-hospitals
 * Public helper for the Sign-In card's Demo Hospital selector.
 */
router.get('/demo-hospitals', async (req, res) => {
  try {
    const hospitals = await User.find({ role: 'hospital' })
      .select('name email clinicName hospitalAddress')
      .sort({ createdAt: 1 });

    return res.json({
      hospitals: hospitals.map((h) => ({
        id: h._id.toString(),
        name: h.name,
        clinicName: h.clinicName,
        hospitalAddress: h.hospitalAddress || '',
        email: h.email,
      })),
    });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load demo hospitals.' });
  }
});

/**
 * POST /api/auth/register
 * Registers a Patient, Doctor, or Hospital/Clinic account.
 */
router.post('/register', async (req, res) => {
  try {
    const {
      name,
      email,
      password,
      phone = '',
      role = 'patient',
      specialty,
      qualifications,
      experience,
      clinicName,
      clinic,
      hospitalAddress,
      address,
      consultationFee,
      fee,
      treatedSymptoms,
      coordinates,
      location,
    } = req.body;

    if (!email || !password || password.length < 4) {
      return res.status(400).json({
        error: 'Email and a password of at least 4 characters are required.',
      });
    }

    if (!['patient', 'doctor', 'hospital'].includes(role)) {
      return res.status(400).json({ error: 'Role must be patient, doctor, or hospital.' });
    }

    if (role !== 'hospital' && (!name || !String(name).trim())) {
      return res.status(400).json({ error: 'Full name is required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        error: `An account with this email already exists.`,
      });
    }

    let createdDoctor = null;
    let displayName = String(name || '').trim();
    let resolvedHospitalClinic = '';
    let resolvedHospitalAddress = '';
    const normalizedLocation = normalizeLocationInput(
      location,
      hospitalAddress || address || '',
      coordinates
    );

    if (role === 'hospital') {
      resolvedHospitalClinic = String(clinicName || clinic || '').trim();
      resolvedHospitalAddress =
        normalizedLocation.address || String(hospitalAddress || address || '').trim();
      if (!resolvedHospitalClinic) {
        return res.status(400).json({
          error: 'Hospital / Clinic Name is required for hospital registration.',
        });
      }
      if (!displayName) {
        displayName = `${resolvedHospitalClinic} Reception`;
      }
    } else if (role === 'doctor') {
      const resolvedClinic = (clinicName || clinic || '').trim();
      const resolvedAddress = (normalizedLocation.address || address || '').trim();
      if (!resolvedClinic || !resolvedAddress) {
        return res.status(400).json({
          error: 'Clinic name and clinic address are required for doctor registration.',
        });
      }

      const cleanName = displayName.startsWith('Dr.')
        ? displayName
        : `Dr. ${displayName}`;
      displayName = cleanName;

      const initials =
        cleanName
          .replace(/^Dr\.?\s+/i, '')
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase() || '')
          .join('') || 'MD';

      const parsedSymptoms = Array.isArray(treatedSymptoms)
        ? treatedSymptoms
        : String(treatedSymptoms || '')
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean);

      const jitterLat = (Math.random() - 0.5) * 0.02;
      const jitterLng = (Math.random() - 0.5) * 0.02;
      const resolvedCoords =
        normalizedLocation.coordinates.lat !== null
          ? normalizedLocation.coordinates
          : {
              lat: Number((-33.8688 + jitterLat).toFixed(4)),
              lng: Number((151.2093 + jitterLng).toFixed(4)),
            };

      createdDoctor = await Doctor.create({
        name: cleanName,
        specialty: (specialty || 'General Physician').trim(),
        qualifications: (qualifications || 'MD').trim(),
        experience: Number(experience) || 5,
        bio: `${cleanName} is a ${(specialty || 'General Physician').trim()} practicing at ${resolvedClinic}, welcoming new patients for in-clinic consultations.`,
        clinicName: resolvedClinic,
        location: resolvedClinic,
        address: resolvedAddress,
        coordinates: resolvedCoords,
        consultationFee: Number(consultationFee ?? fee) || 500,
        rating: 5.0,
        reviewCount: 1,
        avatarBg: 'from-teal-500 to-sky-600',
        initials,
        treatedSymptoms:
          parsedSymptoms.length > 0 ? parsedSymptoms : ['General Consultation'],
        status: 'available',
      });
    }

    const userLocationToSave =
      role === 'doctor' && createdDoctor
        ? {
            address: createdDoctor.address,
            coordinates: createdDoctor.coordinates,
          }
        : normalizedLocation;

    const user = await User.create({
      name: displayName,
      email: normalizedEmail,
      password,
      phone: String(phone || '').trim(),
      role,
      doctorId: createdDoctor ? createdDoctor._id : null,
      clinicName:
        role === 'hospital'
          ? resolvedHospitalClinic
          : createdDoctor
            ? createdDoctor.clinicName
            : '',
      hospitalAddress: role === 'hospital' ? resolvedHospitalAddress : '',
      location: userLocationToSave,
    });

    const token = signAuthToken(user);

    if (createdDoctor) {
      const io = req.app.get('io');
      io?.to('patients').to('doctors').emit('doctor:updated', {
        doctor: serializeDoctor(createdDoctor),
      });
      if (createdDoctor.clinicName) {
        io?.to(`hospital:${createdDoctor.clinicName.trim().toLowerCase()}`).emit(
          'doctor:updated',
          { doctor: serializeDoctor(createdDoctor) }
        );
      }
    }

    return res.status(201).json({
      token,
      user: serializeUser(user, createdDoctor),
      doctor: createdDoctor ? serializeDoctor(createdDoctor) : null,
    });
  } catch (err) {
    console.error('Register error:', err);
    return res.status(500).json({ error: 'Registration failed.' });
  }
});

/**
 * POST /api/auth/login
 * Authenticates patient or doctor and returns JWT + user details.
 */
router.post('/login', async (req, res) => {
  try {
    const { email, password, role } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (role && user.role !== role) {
      return res.status(401).json({
        error: `No ${role} account found for this email.`,
      });
    }

    const valid = await user.comparePassword(password);
    if (!valid) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    let doctorDoc = null;
    if (user.role === 'doctor' && user.doctorId) {
      doctorDoc = await Doctor.findById(user.doctorId);
    }

    const token = signAuthToken(user);
    return res.json({
      token,
      user: serializeUser(user, doctorDoc),
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({ error: 'Sign in failed.' });
  }
});

/**
 * GET /api/auth/me
 * Returns the currently authenticated user.
 */
router.get('/me', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }
    let doctorDoc = null;
    if (user.role === 'doctor' && user.doctorId) {
      doctorDoc = await Doctor.findById(user.doctorId);
    }
    return res.json({ user: serializeUser(user, doctorDoc) });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load profile.' });
  }
});

/**
 * PUT /api/auth/location
 * Authenticated (Patient, Doctor, or Hospital): updates saved address and GPS coordinates.
 */
router.put('/location', authenticate, async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const normalized = normalizeLocationInput(req.body?.location || req.body);
    if (!normalized.address && normalized.coordinates.lat === null) {
      return res.status(400).json({
        error: 'Please provide an address or valid coordinates.',
      });
    }

    user.location = normalized;
    if (user.role === 'hospital' && normalized.address) {
      user.hospitalAddress = normalized.address;
    }
    await user.save();

    let doctorDoc = null;
    if (user.role === 'doctor' && user.doctorId) {
      doctorDoc = await Doctor.findById(user.doctorId);
      if (doctorDoc) {
        if (normalized.address) doctorDoc.address = normalized.address;
        if (normalized.coordinates.lat !== null) {
          doctorDoc.coordinates = normalized.coordinates;
        }
        await doctorDoc.save();

        const io = req.app.get('io');
        emitScopedRealtimeEvent(io, doctorDoc.clinicName, 'doctor:updated', {
          doctor: serializeDoctor(doctorDoc),
        });
      }
    }

    return res.json({ user: serializeUser(user, doctorDoc) });
  } catch (err) {
    console.error('PUT /api/auth/location error:', err);
    return res.status(500).json({ error: 'Failed to update location.' });
  }
});

/**
 * POST /api/auth/forgot-password
 * Generates a 6-digit OTP (10-min expiry) for any role ('patient' | 'doctor' | 'hospital').
 * Sends email via nodemailer if SMTP credentials exist; otherwise returns demoOtp in Demo Mode.
 */
router.post('/forgot-password', async (req, res) => {
  try {
    const normalizedEmail = String(req.body?.email || '').trim().toLowerCase();
    if (!normalizedEmail) {
      return res.status(400).json({ error: 'Please enter your registered email address.' });
    }

    const user = await User.findOne({ email: normalizedEmail });
    if (!user) {
      return res.status(404).json({
        error: 'No account found with this email address.',
      });
    }

    const otp = crypto.randomInt(100000, 1000000).toString();
    user.resetPasswordOtp = hashOtp(otp);
    user.resetPasswordExpires = new Date(Date.now() + OTP_EXPIRY_MS);
    await user.save();

    if (hasSmtpCredentials()) {
      await sendResetOtpEmail({
        to: user.email,
        name: user.name,
        otp,
      });
      return res.json({
        message: 'A 6-digit verification code has been sent to your email.',
        isDemoMode: false,
      });
    }

    console.log(
      `[MediFind Demo OTP] Password reset OTP for ${user.email} (${user.role}): ${otp} (expires in 10 mins)`
    );
    return res.json({
      message: 'OTP generated (Demo Mode)',
      demoOtp: otp,
      isDemoMode: true,
    });
  } catch (err) {
    console.error('POST /api/auth/forgot-password error:', err);
    return res.status(500).json({ error: 'Failed to generate password reset OTP.' });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verifies the 6-digit OTP for the given email without consuming it yet.
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const check = await validateUserOtp(req.body?.email, req.body?.otp);
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }
    return res.json({ ok: true, message: 'Verification code confirmed.' });
  } catch (err) {
    console.error('POST /api/auth/verify-otp error:', err);
    return res.status(500).json({ error: 'Failed to verify OTP.' });
  }
});

/**
 * POST /api/auth/reset-password
 * Re-verifies OTP + expiry, validates min 6-char password, hashes via User pre-save hook,
 * and clears resetPasswordOtp / resetPasswordExpires.
 */
router.post('/reset-password', async (req, res) => {
  try {
    const { email, otp, newPassword } = req.body || {};

    if (!newPassword || String(newPassword).length < 6) {
      return res.status(400).json({
        error: 'New password must be at least 6 characters long.',
      });
    }

    const check = await validateUserOtp(email, otp);
    if (!check.ok) {
      return res.status(check.status).json({ error: check.error });
    }

    const { user } = check;
    user.password = String(newPassword);
    user.resetPasswordOtp = null;
    user.resetPasswordExpires = null;
    await user.save();

    return res.json({
      ok: true,
      role: user.role,
      message: 'Password reset successfully! You can now sign in with your new password.',
    });
  } catch (err) {
    console.error('POST /api/auth/reset-password error:', err);
    return res.status(500).json({ error: 'Failed to reset password.' });
  }
});

export default router;
