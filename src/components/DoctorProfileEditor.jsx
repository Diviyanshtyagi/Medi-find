import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Link2,
  Trash2,
  User,
  Stethoscope,
  Award,
  BriefcaseMedical,
  FileText,
  IndianRupee,
  Plus,
  X,
  Clock,
  Building2,
  MapPin,
  LocateFixed,
  Loader2,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { SPECIALTIES } from '../data/symptomMap';
import {
  ALL_DURATION_OPTIONS,
  getDoctorSupportedDurations,
} from '../utils/availability';
import { useDoctors } from '../context/DoctorsContext';
import { useAuth } from '../context/AuthContext';
import { getCurrentLocation } from '../utils/locationHelper';

const PRESET_SPECIALTIES = SPECIALTIES.filter((s) => s !== 'All Specialties');
const QUICK_SYMPTOM_SUGGESTIONS = [
  'Fever',
  'Cough',
  'Chest Pain',
  'Migraine',
  'Skin Rash',
  'Joint Pain',
  'Toothache',
  'Fatigue',
];

function computeInitials(fullName) {
  return (
    fullName
      .replace(/^Dr\.?\s+/i, '')
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || '')
      .join('') || 'MD'
  );
}

export default function DoctorProfileEditor({ doctor, onNotify }) {
  const { updateDoctorProfile } = useDoctors();
  const { updateCurrentUser, updateUserLocation } = useAuth();
  const fileInputRef = useRef(null);

  const buildInitialForm = (doc) => {
    const isPreset = PRESET_SPECIALTIES.includes(doc.specialty);
    return {
      photo: doc.photo || '',
      name: doc.name || '',
      specialtySelect: isPreset ? doc.specialty : '__custom__',
      customSpecialty: isPreset ? '' : doc.specialty || '',
      qualifications: doc.qualifications || '',
      experience: String(doc.experience ?? 0),
      bio: doc.bio || '',
      fee: String(doc.fee ?? 50),
      treatedSymptoms: [...(doc.treatedSymptoms || [])],
      supportedDurations: getDoctorSupportedDurations(doc),
      clinic: doc.clinic || '',
      address: doc.address || '',
      lat: String(doc.coordinates?.lat ?? -33.8688),
      lng: String(doc.coordinates?.lng ?? 151.2093),
    };
  };

  const [form, setForm] = useState(() => buildInitialForm(doctor));
  const [symptomInput, setSymptomInput] = useState('');
  const [photoPreviewError, setPhotoPreviewError] = useState(false);
  const [isLocating, setIsLocating] = useState(false);
  const [geoError, setGeoError] = useState('');
  const [formError, setFormError] = useState('');
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    setForm(buildInitialForm(doctor));
    setPhotoPreviewError(false);
    setFormError('');
    setGeoError('');
    setSaveSuccess(false);
  }, [doctor]);

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setFormError('');
    setSaveSuccess(false);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file (PNG, JPG, WebP).');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormError('Image size must be 2 MB or smaller so it saves cleanly in browser storage.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoPreviewError(false);
        updateField('photo', reader.result);
      }
    };
    reader.onerror = () => {
      setFormError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleAddSymptom = (rawValue) => {
    const trimmed = (rawValue ?? symptomInput).trim();
    if (!trimmed) return;
    const exists = form.treatedSymptoms.some(
      (s) => s.toLowerCase() === trimmed.toLowerCase()
    );
    if (!exists) {
      updateField('treatedSymptoms', [...form.treatedSymptoms, trimmed]);
    }
    if (rawValue === undefined) {
      setSymptomInput('');
    }
  };

  const handleRemoveSymptom = (symToRemove) => {
    updateField(
      'treatedSymptoms',
      form.treatedSymptoms.filter((s) => s !== symToRemove)
    );
  };

  const handleToggleDuration = (mins) => {
    const current = form.supportedDurations;
    if (current.includes(mins)) {
      if (current.length === 1) {
        setFormError('Keep at least one appointment duration enabled.');
        return;
      }
      updateField(
        'supportedDurations',
        current.filter((d) => d !== mins)
      );
    } else {
      updateField(
        'supportedDurations',
        [...current, mins].sort((a, b) => a - b)
      );
    }
  };

  const handleUseCurrentLocation = async () => {
    setIsLocating(true);
    setGeoError('');
    try {
      const detected = await getCurrentLocation();
      setForm((prev) => ({
        ...prev,
        address: detected.address || prev.address,
        lat: Number(detected.lat).toFixed(6),
        lng: Number(detected.lng).toFixed(6),
      }));
      setSaveSuccess(false);
      onNotify?.('Detected clinic address and GPS coordinates!');
    } catch (err) {
      setGeoError(err.message || 'Unable to detect your current location.');
    } finally {
      setIsLocating(false);
    }
  };

  const handleReset = () => {
    setForm(buildInitialForm(doctor));
    setSymptomInput('');
    setPhotoPreviewError(false);
    setFormError('');
    setGeoError('');
    setSaveSuccess(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSaveSuccess(false);

    const trimmedName = form.name.trim();
    const resolvedSpecialty =
      form.specialtySelect === '__custom__'
        ? form.customSpecialty.trim()
        : form.specialtySelect.trim();
    const expNum = Number(form.experience);
    const feeNum = Number(form.fee);
    const latNum = Number(form.lat);
    const lngNum = Number(form.lng);

    if (!trimmedName) {
      setFormError('Full Name cannot be empty.');
      return;
    }
    if (!resolvedSpecialty) {
      setFormError('Specialty cannot be empty.');
      return;
    }
    if (form.experience === '' || Number.isNaN(expNum) || expNum < 0 || expNum > 80) {
      setFormError('Years of Experience must be a valid number between 0 and 80.');
      return;
    }
    if (form.fee === '' || Number.isNaN(feeNum) || feeNum <= 0) {
      setFormError('Base Consultation Fee must be a valid number greater than 0.');
      return;
    }
    if (!form.clinic.trim() || !form.address.trim()) {
      setFormError('Clinic Name and Street Address are required.');
      return;
    }
    if (
      form.lat === '' ||
      form.lng === '' ||
      Number.isNaN(latNum) ||
      Number.isNaN(lngNum) ||
      latNum < -90 ||
      latNum > 90 ||
      lngNum < -180 ||
      lngNum > 180
    ) {
      setFormError('Please provide valid clinic coordinates (Lat: -90 to 90, Lng: -180 to 180).');
      return;
    }
    if (form.treatedSymptoms.length === 0) {
      setFormError('Please add at least one treated symptom.');
      return;
    }

    const updatedFields = {
      name: trimmedName,
      initials: computeInitials(trimmedName),
      photo: form.photo.trim(),
      specialty: resolvedSpecialty,
      qualifications: form.qualifications.trim() || 'MD',
      experience: Math.round(expNum),
      bio: form.bio.trim(),
      fee: Math.round(feeNum),
      treatedSymptoms: form.treatedSymptoms,
      supportedDurations: form.supportedDurations,
      clinic: form.clinic.trim(),
      location: form.clinic.trim(),
      address: form.address.trim(),
      coordinates: {
        lat: Number(latNum.toFixed(6)),
        lng: Number(lngNum.toFixed(6)),
      },
    };

    try {
      await updateDoctorProfile(doctor.id, updatedFields);
      updateUserLocation({
        address: updatedFields.address,
        coordinates: updatedFields.coordinates,
      }).catch(() => {});
      updateCurrentUser({
        name: updatedFields.name,
        photo: updatedFields.photo,
      });

      setSaveSuccess(true);
      onNotify?.('Profile updated successfully!');
    } catch (err) {
      setFormError(err.message || 'Failed to save profile changes.');
    }
  };

  const liveInitials = computeInitials(form.name || doctor.name);

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Success & Validation Banners */}
      {saveSuccess && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800 sm:text-sm">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          <span>
            Profile updated successfully! Your changes are now live in the Patient Portal and Map
            View.
          </span>
        </div>
      )}

      {formError && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-700 sm:text-sm">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{formError}</span>
        </div>
      )}

      {/* 1. Profile Photo / Avatar */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <Camera className="h-4 w-4 text-[#0d9488]" />
          <span>Profile Photo & Avatar</span>
        </h2>
        <p className="mt-0.5 text-xs text-slate-500">
          Upload a photo from your device or paste an image URL.
        </p>

        <div className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-center">
          {/* Live Circular Preview */}
          <div className="flex items-center gap-4">
            {form.photo && !photoPreviewError ? (
              <img
                src={form.photo}
                alt={form.name || 'Doctor preview'}
                onError={() => setPhotoPreviewError(true)}
                className="h-24 w-24 shrink-0 rounded-full border-2 border-teal-200 object-cover shadow-sm"
              />
            ) : (
              <div
                className={`flex h-24 w-24 shrink-0 items-center justify-center rounded-full bg-gradient-to-br ${
                  doctor.avatarBg || 'from-teal-500 to-sky-600'
                } text-2xl font-bold text-white shadow-sm`}
              >
                {liveInitials}
              </div>
            )}
          </div>

          <div className="flex-1 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
                id="doctor-photo-upload"
              />
              <label
                htmlFor="doctor-photo-upload"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-teal-700 cursor-pointer"
              >
                <Camera className="h-3.5 w-3.5" />
                <span>Upload Image</span>
              </label>

              {form.photo && (
                <button
                  type="button"
                  onClick={() => {
                    updateField('photo', '');
                    setPhotoPreviewError(false);
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-600 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove Photo</span>
                </button>
              )}
            </div>

            <div>
              <label
                htmlFor="doctor-photo-url"
                className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-600"
              >
                <Link2 className="h-3.5 w-3.5 text-slate-400" />
                Or paste image URL
              </label>
              <input
                id="doctor-photo-url"
                type="url"
                value={form.photo.startsWith('data:') ? '' : form.photo}
                onChange={(e) => {
                  setPhotoPreviewError(false);
                  updateField('photo', e.target.value);
                }}
                placeholder={
                  form.photo.startsWith('data:')
                    ? 'Uploaded image (Base64) active — paste URL to replace'
                    : 'https://example.com/doctor-photo.jpg'
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20 sm:text-sm"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 2. Basic Info */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <User className="h-4 w-4 text-[#0284c7]" />
          <span>Basic Information</span>
        </h2>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <User className="h-3.5 w-3.5 text-slate-400" />
              Full Name *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              placeholder="e.g. Dr. Elena Rostova"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Stethoscope className="h-3.5 w-3.5 text-slate-400" />
              Specialty *
            </label>
            <div className="space-y-2">
              <select
                value={form.specialtySelect}
                onChange={(e) => updateField('specialtySelect', e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              >
                {PRESET_SPECIALTIES.map((sp) => (
                  <option key={sp} value={sp}>
                    {sp}
                  </option>
                ))}
                <option value="__custom__">Other (Custom Specialty)</option>
              </select>

              {form.specialtySelect === '__custom__' && (
                <input
                  type="text"
                  value={form.customSpecialty}
                  onChange={(e) => updateField('customSpecialty', e.target.value)}
                  placeholder="Enter custom medical specialty..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
                />
              )}
            </div>
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Award className="h-3.5 w-3.5 text-slate-400" />
              Qualifications
            </label>
            <input
              type="text"
              value={form.qualifications}
              onChange={(e) => updateField('qualifications', e.target.value)}
              placeholder="e.g. MBBS, MD, MRCGP"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <BriefcaseMedical className="h-3.5 w-3.5 text-slate-400" />
              Years of Experience *
            </label>
            <input
              type="number"
              min="0"
              max="80"
              value={form.experience}
              onChange={(e) => updateField('experience', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <FileText className="h-3.5 w-3.5 text-slate-400" />
              Bio / About
            </label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => updateField('bio', e.target.value)}
              placeholder="Share your clinical background, approach to patient care, and focus areas..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>
        </div>
      </section>

      {/* 3. Consultation Fee, Treated Symptoms & Supported Durations */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <IndianRupee className="h-4 w-4 text-[#0d9488]" />
          <span>Consultation, Symptoms & Durations</span>
        </h2>

        <div className="mt-4 grid gap-5 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <IndianRupee className="h-3.5 w-3.5 text-slate-400" />
              Base Consultation Fee (₹ for 30 min) *
            </label>
            <input
              type="number"
              min="50"
              max="20000"
              value={form.fee}
              onChange={(e) => updateField('fee', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div>
            <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Supported Appointment Durations
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_DURATION_OPTIONS.map((mins) => {
                const checked = form.supportedDurations.includes(mins);
                return (
                  <label
                    key={mins}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition cursor-pointer ${
                      checked
                        ? 'border-[#0d9488] bg-teal-50 text-[#0d9488]'
                        : 'border-slate-200 bg-slate-50 text-slate-500 hover:border-slate-300'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => handleToggleDuration(mins)}
                      className="h-3.5 w-3.5 accent-[#0d9488]"
                    />
                    <span>{mins} min</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Interactive Treated Symptoms Chip Input */}
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              Treated Symptoms *
            </label>

            <div className="flex flex-wrap gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/70 p-3">
              {form.treatedSymptoms.length === 0 ? (
                <span className="text-xs text-slate-400">
                  No symptoms added yet. Type a symptom below or click a quick tag.
                </span>
              ) : (
                form.treatedSymptoms.map((sym) => (
                  <span
                    key={sym}
                    className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white px-3 py-1 text-xs font-semibold text-teal-800 shadow-2xs"
                  >
                    <span>{sym}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSymptom(sym)}
                      aria-label={`Remove ${sym}`}
                      className="rounded-full p-0.5 text-teal-600 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                ))
              )}
            </div>

            <div className="mt-2.5 flex gap-2">
              <input
                type="text"
                value={symptomInput}
                onChange={(e) => setSymptomInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSymptom();
                  }
                }}
                placeholder="Type a symptom (e.g. migraine, chest pain, fever) and press Add..."
                className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2 text-xs sm:text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
              <button
                type="button"
                onClick={() => handleAddSymptom()}
                className="inline-flex items-center gap-1 rounded-xl bg-[#0284c7] px-4 py-2 text-xs font-bold text-white hover:bg-sky-700 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add</span>
              </button>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-400">Quick add:</span>
              {QUICK_SYMPTOM_SUGGESTIONS.filter(
                (sug) =>
                  !form.treatedSymptoms.some(
                    (s) => s.toLowerCase() === sug.toLowerCase()
                  )
              ).map((sug) => (
                <button
                  key={sug}
                  type="button"
                  onClick={() => handleAddSymptom(sug)}
                  className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-medium text-slate-600 hover:border-teal-300 hover:bg-teal-50 hover:text-[#0d9488] cursor-pointer"
                >
                  + {sug}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 4. Clinic & Map Location */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <MapPin className="h-4 w-4 text-[#0284c7]" />
              <span>Clinic & Map Pin Location</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Updates your clinic details and map marker position in the Patient Portal.
            </p>
          </div>

          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-bold text-[#0284c7] transition hover:bg-sky-100 disabled:opacity-60 cursor-pointer"
          >
            {isLocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <LocateFixed className="h-3.5 w-3.5" />
            )}
            <span>{isLocating ? 'Locating...' : 'Use Current Location'}</span>
          </button>
        </div>

        {geoError && (
          <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{geoError}</span>
          </div>
        )}

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Building2 className="h-3.5 w-3.5 text-slate-400" />
              Clinic / Hospital Name *
            </label>
            <input
              type="text"
              value={form.clinic}
              onChange={(e) => updateField('clinic', e.target.value)}
              placeholder="e.g. Harborview Urgent & Primary Care"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <MapPin className="h-3.5 w-3.5 text-slate-400" />
              Full Street Address *
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              placeholder="e.g. 210 George St, Sydney NSW 2000"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          <div>
            <label className="mb-1 text-xs font-semibold text-slate-700 block">
              Latitude (lat) *
            </label>
            <input
              type="number"
              step="any"
              value={form.lat}
              onChange={(e) => updateField('lat', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
            />
          </div>

          <div>
            <label className="mb-1 text-xs font-semibold text-slate-700 block">
              Longitude (lng) *
            </label>
            <input
              type="number"
              step="any"
              value={form.lng}
              onChange={(e) => updateField('lng', e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-mono focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
            />
          </div>
        </div>
      </section>

      {/* Action Buttons */}
      <div className="flex flex-col-reverse items-center justify-end gap-3 sm:flex-row">
        <button
          type="button"
          onClick={handleReset}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto cursor-pointer"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Cancel / Reset</span>
        </button>

        <button
          type="submit"
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 sm:w-auto cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>Save Changes</span>
        </button>
      </div>
    </form>
  );
}
