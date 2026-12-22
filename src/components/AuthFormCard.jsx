import React, { useState, useEffect } from 'react';
import {
  UserRound,
  Stethoscope,
  Mail,
  Lock,
  Phone,
  User,
  Building2,
  MapPin,
  IndianRupee,
  Award,
  BriefcaseMedical,
  Sparkles,
  AlertCircle,
  Zap,
  LocateFixed,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import ForgotPasswordModal from './ForgotPasswordModal';
import { useAuth } from '../context/AuthContext';
import { authApi } from '../services/api';
import { getCurrentLocation } from '../utils/locationHelper';
import { SPECIALTIES } from '../data/symptomMap';

const DOCTOR_SPECIALTY_OPTIONS = SPECIALTIES.filter((s) => s !== 'All Specialties');

export default function AuthFormCard({ onSuccess }) {
  const {
    signInPatient,
    signUpPatient,
    signInDemoPatient,
    signInDoctor,
    signUpDoctor,
    signInDemoDoctor,
    signInHospital,
    signUpHospital,
    signInDemoHospital,
    updateUserLocation,
  } = useAuth();

  const [role, setRole] = useState('patient'); // 'patient' | 'doctor' | 'hospital'
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [error, setError] = useState('');
  const [resetNotice, setResetNotice] = useState('');
  const [isForgotModalOpen, setIsForgotModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [updateLocationOnSignIn, setUpdateLocationOnSignIn] = useState(false);

  // Shared credentials
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Patient signup fields
  const [patientName, setPatientName] = useState('');
  const [patientPhone, setPatientPhone] = useState('');
  const [patientAddress, setPatientAddress] = useState('');
  const [patientCoords, setPatientCoords] = useState(null);

  // Doctor signup fields
  const [docName, setDocName] = useState('');
  const [specialty, setSpecialty] = useState(DOCTOR_SPECIALTY_OPTIONS[0]);
  const [qualifications, setQualifications] = useState('');
  const [experience, setExperience] = useState('6');
  const [clinic, setClinic] = useState('');
  const [address, setAddress] = useState('');
  const [docCoords, setDocCoords] = useState(null);
  const [fee, setFee] = useState('500');
  const [treatedSymptoms, setTreatedSymptoms] = useState('');

  // Hospital / Clinic signup fields
  const [hospitalClinicName, setHospitalClinicName] = useState('');
  const [hospitalReceptionName, setHospitalReceptionName] = useState('');
  const [hospitalAddress, setHospitalAddress] = useState('');
  const [hospitalCoords, setHospitalCoords] = useState(null);

  // Demo selectors loaded from public backend endpoints
  const [demoDoctors, setDemoDoctors] = useState([]);
  const [demoDoctorEmail, setDemoDoctorEmail] = useState('');
  const [demoHospitals, setDemoHospitals] = useState([]);
  const [demoHospitalEmail, setDemoHospitalEmail] = useState('');

  useEffect(() => {
    let cancelled = false;
    authApi
      .getDemoDoctors()
      .then((res) => {
        if (!cancelled && Array.isArray(res.doctors) && res.doctors.length > 0) {
          setDemoDoctors(res.doctors);
          setDemoDoctorEmail(res.doctors[0].email);
        }
      })
      .catch(() => {});

    authApi
      .getDemoHospitals()
      .then((res) => {
        if (!cancelled && Array.isArray(res.hospitals) && res.hospitals.length > 0) {
          setDemoHospitals(res.hospitals);
          setDemoHospitalEmail(res.hospitals[0].email);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const handleDetectSignupLocation = async (targetRole) => {
    setError('');
    setIsDetectingLocation(true);
    try {
      const detected = await getCurrentLocation();
      const coords = { lat: detected.lat, lng: detected.lng };
      if (targetRole === 'patient') {
        setPatientAddress(detected.address);
        setPatientCoords(coords);
      } else if (targetRole === 'doctor') {
        setAddress(detected.address);
        setDocCoords(coords);
      } else {
        setHospitalAddress(detected.address);
        setHospitalCoords(coords);
      }
    } catch (err) {
      setError(err.message || 'Unable to detect your current location.');
    } finally {
      setIsDetectingLocation(false);
    }
  };

  const applySignInLocationIfRequested = async (user) => {
    if (!updateLocationOnSignIn || !user) return user;
    try {
      const detected = await getCurrentLocation();
      const updated = await updateUserLocation({
        address: detected.address,
        shortLabel: detected.shortLabel,
        coordinates: { lat: detected.lat, lng: detected.lng },
      });
      return updated || user;
    } catch {
      return user;
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (role === 'patient' && mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Please enter your email and password.');
        return;
      }
      setIsSubmitting(true);
      const res = await signInPatient({ email, password });
      if (!res.ok) {
        setIsSubmitting(false);
        setError(res.error);
        return;
      }
      const finalUser = await applySignInLocationIfRequested(res.user);
      setIsSubmitting(false);
      onSuccess?.(finalUser);
      return;
    }

    if (role === 'patient' && mode === 'signup') {
      if (!patientName.trim() || !patientPhone.trim() || !email.trim() || password.length < 4) {
        setError('Please fill in your name, phone, email, and a password (4+ characters).');
        return;
      }
      setIsSubmitting(true);
      const res = await signUpPatient({
        name: patientName,
        phone: patientPhone,
        email,
        password,
        location:
          patientAddress.trim() || patientCoords
            ? {
                address: patientAddress.trim(),
                coordinates: patientCoords || { lat: null, lng: null },
              }
            : undefined,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess?.(res.user);
      return;
    }

    if (role === 'doctor' && mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Please enter your doctor email and password.');
        return;
      }
      setIsSubmitting(true);
      const res = await signInDoctor({ email, password });
      if (!res.ok) {
        setIsSubmitting(false);
        setError(res.error);
        return;
      }
      const finalUser = await applySignInLocationIfRequested(res.user);
      setIsSubmitting(false);
      onSuccess?.(finalUser);
      return;
    }

    if (role === 'doctor' && mode === 'signup') {
      if (
        !docName.trim() ||
        !clinic.trim() ||
        !address.trim() ||
        !email.trim() ||
        password.length < 4
      ) {
        setError(
          'Please complete Full Name, Clinic Name, Clinic Address, Email, and Password (4+ characters).'
        );
        return;
      }
      setIsSubmitting(true);
      const res = await signUpDoctor({
        name: docName,
        email,
        password,
        specialty,
        qualifications,
        experience,
        clinic,
        address,
        coordinates: docCoords || undefined,
        location: {
          address: address.trim(),
          coordinates: docCoords || { lat: null, lng: null },
        },
        fee,
        treatedSymptoms,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess?.(res.user);
      return;
    }

    if (role === 'hospital' && mode === 'signin') {
      if (!email.trim() || !password) {
        setError('Please enter your hospital email and password.');
        return;
      }
      setIsSubmitting(true);
      const res = await signInHospital({ email, password });
      if (!res.ok) {
        setIsSubmitting(false);
        setError(res.error);
        return;
      }
      const finalUser = await applySignInLocationIfRequested(res.user);
      setIsSubmitting(false);
      onSuccess?.(finalUser);
      return;
    }

    if (role === 'hospital' && mode === 'signup') {
      if (!hospitalClinicName.trim() || !email.trim() || password.length < 4) {
        setError(
          'Please complete Hospital / Clinic Name, Email, and Password (4+ characters).'
        );
        return;
      }
      setIsSubmitting(true);
      const res = await signUpHospital({
        name: hospitalReceptionName,
        clinicName: hospitalClinicName,
        hospitalAddress,
        location:
          hospitalAddress.trim() || hospitalCoords
            ? {
                address: hospitalAddress.trim(),
                coordinates: hospitalCoords || { lat: null, lng: null },
              }
            : undefined,
        email,
        password,
      });
      setIsSubmitting(false);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSuccess?.(res.user);
    }
  };

  const handleDemoPatient = async () => {
    setError('');
    setIsSubmitting(true);
    const res = await signInDemoPatient();
    if (!res.ok) {
      setIsSubmitting(false);
      setError(res.error);
      return;
    }
    const finalUser = await applySignInLocationIfRequested(res.user);
    setIsSubmitting(false);
    onSuccess?.(finalUser);
  };

  const handleDemoDoctor = async () => {
    setError('');
    setIsSubmitting(true);
    const res = await signInDemoDoctor(demoDoctorEmail || demoDoctors[0]?.email);
    if (!res.ok) {
      setIsSubmitting(false);
      setError(res.error);
      return;
    }
    const finalUser = await applySignInLocationIfRequested(res.user);
    setIsSubmitting(false);
    onSuccess?.(finalUser);
  };

  const handleDemoHospital = async () => {
    setError('');
    setIsSubmitting(true);
    const res = await signInDemoHospital(demoHospitalEmail || demoHospitals[0]?.email);
    if (!res.ok) {
      setIsSubmitting(false);
      setError(res.error);
      return;
    }
    const finalUser = await applySignInLocationIfRequested(res.user);
    setIsSubmitting(false);
    onSuccess?.(finalUser);
  };

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-200/90 bg-white shadow-xl shadow-slate-200/60">
      <div className="border-b border-slate-100 bg-gradient-to-r from-teal-50/70 via-white to-sky-50/70 px-6 py-4">
        <h2 className="text-lg font-bold text-slate-900">Sign In or Create Account</h2>
        <p className="text-xs text-slate-500">
          Select your role below to access MediFind
        </p>
      </div>

      <div className="p-5 sm:p-6">
        {/* Three-Option Role Selector */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-slate-100 p-1.5">
          <button
            type="button"
            onClick={() => {
              setRole('patient');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
              role === 'patient'
                ? 'bg-white text-[#0d9488] shadow-sm ring-1 ring-teal-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <UserRound className="h-4 w-4 shrink-0" />
            <span className="truncate">Patient</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole('doctor');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
              role === 'doctor'
                ? 'bg-white text-[#0284c7] shadow-sm ring-1 ring-sky-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Stethoscope className="h-4 w-4 shrink-0" />
            <span className="truncate">Doctor</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRole('hospital');
              setError('');
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
              role === 'hospital'
                ? 'bg-white text-slate-900 shadow-sm ring-1 ring-slate-300'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Building2 className="h-4 w-4 shrink-0 text-[#0d9488]" />
            <span className="truncate">Hospital / Clinic</span>
          </button>
        </div>

        {/* Sign In / Sign Up Mode Toggle */}
        <div className="mt-4 flex border-b border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError('');
            }}
            className={`border-b-2 px-4 pb-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
              mode === 'signin'
                ? 'border-[#0d9488] text-[#0d9488]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError('');
            }}
            className={`border-b-2 px-4 pb-2.5 text-xs font-bold transition sm:text-sm cursor-pointer ${
              mode === 'signup'
                ? 'border-[#0d9488] text-[#0d9488]'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            {role === 'doctor'
              ? 'Register Doctor / Sign Up'
              : role === 'hospital'
                ? 'Register Hospital / Reception'
                : 'Sign Up'}
          </button>
        </div>

        {/* 1-Click Demo Section on Sign In */}
        {mode === 'signin' && (
          <div className="mt-4 rounded-2xl border border-teal-200/80 bg-gradient-to-r from-teal-50/70 to-sky-50/70 p-3.5">
            {role === 'patient' ? (
              <div className="flex flex-col items-start justify-between gap-2.5 sm:flex-row sm:items-center">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Zap className="h-3.5 w-3.5 text-[#0d9488]" />
                    Quick Demo Access
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Explore symptom search, map view & booking as <strong>Alex Morgan</strong>
                  </p>
                </div>
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleDemoPatient}
                  className="w-full shrink-0 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-60 sm:w-auto cursor-pointer"
                >
                  Demo Patient
                </button>
              </div>
            ) : role === 'doctor' ? (
              <div className="space-y-2.5">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Zap className="h-3.5 w-3.5 text-[#0284c7]" />
                    Demo Doctor Selector
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Sign in to manage live status, slots, and incoming bookings
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    aria-label="Select demo doctor"
                    value={demoDoctorEmail}
                    onChange={(e) => setDemoDoctorEmail(e.target.value)}
                    disabled={isSubmitting || demoDoctors.length === 0}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0284c7] focus:outline-none disabled:opacity-60"
                  >
                    {demoDoctors.map((doc) => (
                      <option key={doc.id} value={doc.email}>
                        {doc.name} — {doc.specialty}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleDemoDoctor}
                    disabled={isSubmitting || demoDoctors.length === 0}
                    className="shrink-0 rounded-xl bg-[#0284c7] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-60 cursor-pointer"
                  >
                    Demo Doctor
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <div>
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                    <Zap className="h-3.5 w-3.5 text-[#0d9488]" />
                    Hospital Reception TV Access
                  </p>
                  <p className="text-[11px] text-slate-600">
                    Opens the live waiting room display scoped strictly to that hospital&apos;s doctors
                  </p>
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <select
                    aria-label="Select demo hospital"
                    value={demoHospitalEmail}
                    onChange={(e) => setDemoHospitalEmail(e.target.value)}
                    disabled={isSubmitting || demoHospitals.length === 0}
                    className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 focus:border-[#0d9488] focus:outline-none disabled:opacity-60"
                  >
                    {demoHospitals.map((h) => (
                      <option key={h.id} value={h.email}>
                        {h.clinicName}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleDemoHospital}
                    disabled={isSubmitting || demoHospitals.length === 0}
                    className="shrink-0 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-60 cursor-pointer"
                  >
                    Demo Hospital
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {resetNotice && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{resetNotice}</span>
          </div>
        )}

        {/* Auth Form */}
        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {role === 'patient' && mode === 'signup' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Jordan Lee"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    Phone Number *
                  </label>
                  <input
                    type="tel"
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="e.g. (555) 901-2345"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    Your Location / Address
                  </label>
                  <button
                    type="button"
                    disabled={isDetectingLocation}
                    onClick={() => handleDetectSignupLocation('patient')}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-[#0d9488] transition hover:bg-teal-100 disabled:opacity-60 cursor-pointer"
                  >
                    {isDetectingLocation ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3 w-3" />
                    )}
                    <span>
                      {isDetectingLocation ? 'Detecting location...' : 'Use Current Location'}
                    </span>
                  </button>
                </div>
                <input
                  type="text"
                  value={patientAddress}
                  onChange={(e) => {
                    setPatientAddress(e.target.value);
                    setPatientCoords(null);
                  }}
                  placeholder="e.g. Connaught Place, New Delhi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
                {patientCoords && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                    GPS pinned: {patientCoords.lat.toFixed(4)}, {patientCoords.lng.toFixed(4)}
                  </p>
                )}
              </div>
            </div>
          )}

          {role === 'doctor' && mode === 'signup' && (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    Full Name *
                  </label>
                  <input
                    type="text"
                    value={docName}
                    onChange={(e) => setDocName(e.target.value)}
                    placeholder="e.g. Dr. Maya Verma"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
                    Specialty *
                  </label>
                  <select
                    value={specialty}
                    onChange={(e) => setSpecialty(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  >
                    {DOCTOR_SPECIALTY_OPTIONS.map((sp) => (
                      <option key={sp} value={sp}>
                        {sp}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Award className="h-3.5 w-3.5 text-slate-400" />
                    Qualifications
                  </label>
                  <input
                    type="text"
                    value={qualifications}
                    onChange={(e) => setQualifications(e.target.value)}
                    placeholder="e.g. MD, MBBS, FACC"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <BriefcaseMedical className="h-3.5 w-3.5 text-slate-400" />
                    Years Exp.
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="60"
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    Clinic / Hospital Name *
                  </label>
                  <input
                    type="text"
                    value={clinic}
                    onChange={(e) => setClinic(e.target.value)}
                    placeholder="e.g. CityCare Heart Clinic"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  />
                </div>
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
                    Fee (₹)
                  </label>
                  <input
                    type="number"
                    min="50"
                    max="20000"
                    value={fee}
                    onChange={(e) => setFee(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                  />
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    Clinic Address *
                  </label>
                  <button
                    type="button"
                    disabled={isDetectingLocation}
                    onClick={() => handleDetectSignupLocation('doctor')}
                    className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-bold text-[#0284c7] transition hover:bg-sky-100 disabled:opacity-60 cursor-pointer"
                  >
                    {isDetectingLocation ? (
                      <Loader2 className="h-3 w-3 animate-spin" />
                    ) : (
                      <LocateFixed className="h-3 w-3" />
                    )}
                    <span>
                      {isDetectingLocation ? 'Detecting location...' : 'Use Current Location'}
                    </span>
                  </button>
                </div>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => {
                    setAddress(e.target.value);
                    setDocCoords(null);
                  }}
                  placeholder="e.g. 220 Pitt St, Sydney NSW 2000"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                />
                {docCoords && (
                  <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                    Clinic GPS pinned: {docCoords.lat.toFixed(4)}, {docCoords.lng.toFixed(4)}
                  </p>
                )}
              </div>

              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Sparkles className="h-3.5 w-3.5 text-slate-400" />
                  Treated Symptoms (comma-separated)
                </label>
                <input
                  type="text"
                  value={treatedSymptoms}
                  onChange={(e) => setTreatedSymptoms(e.target.value)}
                  placeholder="e.g. Fever, Cough, Chest Pain, Fatigue"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                />
              </div>
            </div>
          )}

          {role === 'hospital' && mode === 'signup' && (
            <div className="space-y-3">
              <div>
                <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-slate-400" />
                  Hospital / Clinic Name *
                </label>
                <input
                  type="text"
                  value={hospitalClinicName}
                  onChange={(e) => setHospitalClinicName(e.target.value)}
                  placeholder="Must match your doctors' clinic name (e.g. Harborview Urgent & Primary Care)"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    Reception Desk Name
                  </label>
                  <input
                    type="text"
                    value={hospitalReceptionName}
                    onChange={(e) => setHospitalReceptionName(e.target.value)}
                    placeholder="e.g. Main Lobby Reception"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                      <MapPin className="h-3.5 w-3.5 text-slate-400" />
                      Hospital Address
                    </label>
                    <button
                      type="button"
                      disabled={isDetectingLocation}
                      onClick={() => handleDetectSignupLocation('hospital')}
                      className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-[#0d9488] transition hover:bg-teal-100 disabled:opacity-60 cursor-pointer"
                    >
                      {isDetectingLocation ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <LocateFixed className="h-3 w-3" />
                      )}
                      <span>
                        {isDetectingLocation ? 'Detecting...' : 'Use Current Location'}
                      </span>
                    </button>
                  </div>
                  <input
                    type="text"
                    value={hospitalAddress}
                    onChange={(e) => {
                      setHospitalAddress(e.target.value);
                      setHospitalCoords(null);
                    }}
                    placeholder="e.g. 210 George St, Sydney"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                  />
                  {hospitalCoords && (
                    <p className="mt-1 text-[11px] font-semibold text-emerald-700">
                      GPS pinned: {hospitalCoords.lat.toFixed(4)}, {hospitalCoords.lng.toFixed(4)}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Email & Password */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Mail className="h-3.5 w-3.5 text-slate-400" />
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  role === 'hospital'
                    ? 'reception@hospital.com'
                    : role === 'doctor'
                      ? 'doctor@clinic.com'
                      : 'you@example.com'
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
            </div>

            <div>
              <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                <Lock className="h-3.5 w-3.5 text-slate-400" />
                Password *
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
              {mode === 'signin' && (
                <div className="mt-1.5 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      setResetNotice('');
                      setIsForgotModalOpen(true);
                    }}
                    className="text-xs font-bold text-[#0284c7] transition hover:text-[#0d9488] hover:underline cursor-pointer"
                  >
                    Forgot Password?
                  </button>
                </div>
              )}
            </div>
          </div>

          {mode === 'signin' && (
            <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={updateLocationOnSignIn}
                onChange={(e) => setUpdateLocationOnSignIn(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#0d9488]"
              />
              <LocateFixed className="h-3.5 w-3.5 text-[#0d9488]" />
              <span>Update my current GPS location on sign-in</span>
            </label>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className={`mt-2 w-full rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer ${
              role === 'hospital'
                ? 'bg-slate-900'
                : role === 'doctor'
                  ? 'bg-gradient-to-r from-[#0284c7] to-teal-600'
                  : 'bg-gradient-to-r from-[#0d9488] to-[#0284c7]'
            }`}
          >
            {mode === 'signin'
              ? role === 'hospital'
                ? 'Open Hospital Reception Screen'
                : role === 'doctor'
                  ? 'Sign In to Doctor Dashboard'
                  : 'Sign In as Patient'
              : role === 'hospital'
                ? 'Register Hospital & Open Reception Display'
                : role === 'doctor'
                  ? 'Create Doctor Profile & Open Dashboard'
                  : 'Create Patient Account'}
          </button>
        </form>
      </div>

      <ForgotPasswordModal
        isOpen={isForgotModalOpen}
        initialEmail={email}
        onClose={() => setIsForgotModalOpen(false)}
        onResetSuccess={(resetEmail, resetRole) => {
          setIsForgotModalOpen(false);
          setMode('signin');
          if (resetRole === 'patient' || resetRole === 'doctor' || resetRole === 'hospital') {
            setRole(resetRole);
          }
          setEmail(resetEmail);
          setPassword('');
          setError('');
          setResetNotice(
            'Password reset successfully! You can now sign in with your new password.'
          );
        }}
      />
    </div>
  );
}
