import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from './config/db.js';
import User from './models/User.js';
import Doctor from './models/Doctor.js';
import Appointment from './models/Appointment.js';
import { toDateKey } from './utils/queueHelpers.js';

dotenv.config();

const MORNING_SLOTS = ['08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30'];
const MIDDAY_SLOTS = ['10:00', '10:30', '11:00', '11:30', '12:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00'];
const AFTERNOON_EVENING_SLOTS = ['12:00', '12:30', '13:00', '14:00', '14:30', '15:00', '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
const EVENING_SLOTS = ['16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30', '20:00', '20:30', '21:00'];
const EXTENDED_URGENT_SLOTS = [
  '00:30', '01:30', '02:30', '03:30', '04:30', '05:30', '06:30', '07:30',
  '08:00', '08:30', '09:00', '09:30', '10:00', '10:30', '11:00', '11:30',
  '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30',
  '16:00', '16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30',
  '20:00', '20:30', '21:00', '21:30', '22:00', '22:30', '23:00', '23:30',
];

const SEED_DOCTORS = [
  {
    slug: 'dr-elena-rostova',
    name: 'Dr. Elena Rostova',
    specialty: 'General Physician',
    qualifications: 'MD, MBBS, MRCGP',
    experience: 14,
    clinicName: 'Harborview Urgent & Primary Care',
    location: 'Downtown Medical Plaza, Suite 210',
    address: '210 George St, Sydney NSW 2000',
    coordinates: { lat: -33.8648, lng: 151.2072 },
    consultationFee: 500,
    rating: 4.9,
    reviewCount: 318,
    avatarBg: 'from-teal-500 to-cyan-600',
    initials: 'ER',
    avatar: 'https://images.unsplash.com/photo-1559839734-2b71ea197ec2?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Fever', 'Cough & Cold', 'Flu', 'Body Ache', 'Sore Throat', 'Fatigue'],
    bio: 'Board-certified family and acute-care physician specializing in rapid diagnosis of viral fevers, respiratory infections, and preventive health.',
    weeklySchedule: {
      0: EXTENDED_URGENT_SLOTS,
      1: EXTENDED_URGENT_SLOTS,
      2: EXTENDED_URGENT_SLOTS,
      3: EXTENDED_URGENT_SLOTS,
      4: EXTENDED_URGENT_SLOTS,
      5: EXTENDED_URGENT_SLOTS,
      6: EXTENDED_URGENT_SLOTS,
    },
    preBookedToday: ['09:00', '10:30', '14:00'],
  },
  {
    slug: 'dr-marcus-chen',
    name: 'Dr. Marcus Chen',
    specialty: 'Cardiologist',
    qualifications: 'MD, FACC, Fellowship in Interventional Cardiology',
    experience: 18,
    clinicName: 'Metro Heart & Vascular Institute',
    location: 'Northgate Tower, Floor 5',
    address: '100 Miller St, North Sydney NSW 2060',
    coordinates: { lat: -33.8388, lng: 151.2078 },
    consultationFee: 1100,
    rating: 4.9,
    reviewCount: 412,
    avatarBg: 'from-sky-600 to-indigo-600',
    initials: 'MC',
    avatar: 'https://images.unsplash.com/photo-1612349317150-e413f6a5b16d?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Chest Pain', 'Palpitations', 'High Blood Pressure', 'Shortness of Breath', 'Irregular Heartbeat'],
    bio: 'Senior cardiologist focusing on non-invasive diagnostics, acute chest pain evaluation, arrhythmia management, and hypertension care.',
    weeklySchedule: {
      0: [],
      1: MORNING_SLOTS,
      2: MIDDAY_SLOTS,
      3: MORNING_SLOTS,
      4: MIDDAY_SLOTS,
      5: MORNING_SLOTS,
      6: ['09:00', '09:30', '10:00', '10:30'],
    },
    preBookedToday: ['09:00', '09:30', '11:00'],
  },
  {
    slug: 'dr-priya-nair',
    name: 'Dr. Priya Nair',
    specialty: 'Dermatologist',
    qualifications: 'MD, DNB Dermatology, FAAD',
    experience: 11,
    clinicName: 'ClearSkin Clinical Dermatology',
    location: 'Westside Health Commons, Suite 104',
    address: '84 Harris St, Pyrmont NSW 2009',
    coordinates: { lat: -33.8705, lng: 151.1932 },
    consultationFee: 750,
    rating: 4.8,
    reviewCount: 274,
    avatarBg: 'from-emerald-500 to-teal-600',
    initials: 'PN',
    avatar: 'https://images.unsplash.com/photo-1594824476967-48c8b964273f?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Skin Rash', 'Acne', 'Eczema', 'Skin Allergy', 'Itching', 'Hair Fall'],
    bio: 'Clinical dermatologist experienced in allergic rashes, pediatric and adult eczema, acne therapies, and autoimmune skin conditions.',
    weeklySchedule: {
      0: [],
      1: AFTERNOON_EVENING_SLOTS,
      2: AFTERNOON_EVENING_SLOTS,
      3: [],
      4: AFTERNOON_EVENING_SLOTS,
      5: AFTERNOON_EVENING_SLOTS,
      6: MIDDAY_SLOTS,
    },
    preBookedToday: ['13:00', '14:30', '16:30'],
  },
  {
    slug: 'dr-david-kovacs',
    name: 'Dr. David Kovacs',
    specialty: 'Orthopedic',
    qualifications: 'MS Orthopedics, FRCS, Sports Medicine',
    experience: 16,
    clinicName: 'Summit Bone & Joint Center',
    location: 'Eastside Surgical Pavilion, Suite 302',
    address: '390 Victoria St, Darlinghurst NSW 2010',
    coordinates: { lat: -33.8794, lng: 151.2215 },
    consultationFee: 900,
    rating: 4.7,
    reviewCount: 198,
    avatarBg: 'from-cyan-600 to-blue-700',
    initials: 'DK',
    avatar: 'https://images.unsplash.com/photo-1537368910025-700350fe46c7?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Joint Pain', 'Back Pain', 'Knee Pain', 'Fracture', 'Sprain', 'Arthritis'],
    bio: 'Orthopedic surgeon and sports injury specialist treating ligament sprains, acute fractures, chronic knee pain, and spine alignment.',
    weeklySchedule: {
      0: [],
      1: MIDDAY_SLOTS,
      2: MORNING_SLOTS,
      3: MIDDAY_SLOTS,
      4: MORNING_SLOTS,
      5: MIDDAY_SLOTS,
      6: [],
    },
    preBookedToday: ['10:00', '11:30', '14:00'],
  },
  {
    slug: 'dr-sophia-martinez',
    name: 'Dr. Sophia Martinez',
    specialty: 'Pediatrician',
    qualifications: 'MD Pediatrics, FAAP',
    experience: 12,
    clinicName: 'BrightSteps Children’s Clinic',
    location: 'Oakwood Family Center, Suite 12',
    address: '142 Glebe Point Rd, Glebe NSW 2037',
    coordinates: { lat: -33.8798, lng: 151.1864 },
    consultationFee: 600,
    rating: 4.9,
    reviewCount: 389,
    avatarBg: 'from-teal-400 to-emerald-600',
    initials: 'SM',
    avatar: 'https://images.unsplash.com/photo-1622253692010-333f2da6031d?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Child Fever', 'Child Cough', 'Kids Flu', 'Ear Pain', 'Vaccination', 'Newborn Care'],
    bio: 'Compassionate pediatrician dedicated to urgent childhood fevers, respiratory care, developmental milestones, and immunizations.',
    weeklySchedule: {
      0: ['10:00', '10:30', '11:00', '11:30', '12:00', '17:00', '17:30', '18:00'],
      1: EXTENDED_URGENT_SLOTS,
      2: MORNING_SLOTS.concat(EVENING_SLOTS),
      3: MORNING_SLOTS.concat(EVENING_SLOTS),
      4: MORNING_SLOTS.concat(EVENING_SLOTS),
      5: EXTENDED_URGENT_SLOTS,
      6: MIDDAY_SLOTS,
    },
    preBookedToday: ['09:30', '18:00'],
  },
  {
    slug: 'dr-liam-oconnor',
    name: 'Dr. Liam O’Connor',
    specialty: 'Dentist',
    qualifications: 'DDS, MS Endodontics',
    experience: 10,
    clinicName: 'PearlLine Dental & Emergency Studio',
    location: 'Central Avenue, Suite 108',
    address: '458 Crown St, Surry Hills NSW 2010',
    coordinates: { lat: -33.8868, lng: 151.2138 },
    consultationFee: 650,
    rating: 4.8,
    reviewCount: 256,
    avatarBg: 'from-sky-500 to-teal-600',
    initials: 'LO',
    avatar: 'https://images.unsplash.com/photo-1651008376811-b90baee60c1f?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Toothache', 'Dental Cavity', 'Bleeding Gums', 'Wisdom Tooth', 'Jaw Pain'],
    bio: 'Restorative and emergency dentist providing gentle pain relief for acute toothaches, root canals, wisdom teeth, and gum infections.',
    weeklySchedule: {
      0: [],
      1: AFTERNOON_EVENING_SLOTS,
      2: MIDDAY_SLOTS,
      3: AFTERNOON_EVENING_SLOTS,
      4: MIDDAY_SLOTS,
      5: AFTERNOON_EVENING_SLOTS,
      6: ['09:30', '10:00', '10:30', '11:00', '11:30'],
    },
    preBookedToday: ['12:30', '15:00', '17:30'],
  },
  {
    slug: 'dr-amara-okafor',
    name: 'Dr. Amara Okafor',
    specialty: 'Neurologist',
    qualifications: 'MD Neurology, PhD Neuroscience',
    experience: 15,
    clinicName: 'Beacon Brain & Spine Center',
    location: 'University Medical District, Suite 415',
    address: '100 Carillon Ave, Newtown NSW 2042',
    coordinates: { lat: -33.8915, lng: 151.1812 },
    consultationFee: 1200,
    rating: 4.9,
    reviewCount: 229,
    avatarBg: 'from-blue-600 to-cyan-600',
    initials: 'AO',
    avatar: 'https://images.unsplash.com/photo-1582750433449-648ed127bb54?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Migraine', 'Severe Headache', 'Dizziness', 'Vertigo', 'Numbness', 'Seizures'],
    bio: 'Consultant neurologist specializing in chronic migraine prevention, vertigo diagnostics, peripheral neuropathy, and headache disorders.',
    weeklySchedule: {
      0: [],
      1: ['09:00', '10:00', '11:00', '14:00', '15:00'],
      2: ['09:00', '10:00', '11:00', '14:00', '15:00'],
      3: ['10:00', '11:00', '14:30', '15:30'],
      4: ['09:00', '10:00', '11:00', '14:00', '15:00'],
      5: ['09:00', '10:00', '11:00'],
      6: [],
    },
    preBookedToday: ['09:00', '10:00', '11:00', '14:00', '15:00'],
  },
  {
    slug: 'dr-kenji-takahashi',
    name: 'Dr. Kenji Takahashi',
    specialty: 'Ophthalmologist',
    qualifications: 'MD Ophthalmology, Cornea & Retina Fellow',
    experience: 13,
    clinicName: 'ClearSight Eye Institute',
    location: 'Midtown Atrium, Suite 220',
    address: '185 Macquarie St, Sydney NSW 2000',
    coordinates: { lat: -33.8676, lng: 151.2127 },
    consultationFee: 700,
    rating: 4.8,
    reviewCount: 185,
    avatarBg: 'from-cyan-500 to-sky-600',
    initials: 'KT',
    avatar: 'https://images.unsplash.com/photo-1584467735815-f778f274e296?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Blurry Vision', 'Eye Pain', 'Red Eye', 'Dry Eyes', 'Eye Strain'],
    bio: 'Comprehensive eye specialist treating acute red eye infections, sudden vision changes, digital eye strain, and retinal screening.',
    weeklySchedule: {
      0: [],
      1: MORNING_SLOTS,
      2: AFTERNOON_EVENING_SLOTS,
      3: MORNING_SLOTS,
      4: AFTERNOON_EVENING_SLOTS,
      5: MORNING_SLOTS,
      6: ['09:00', '09:30', '10:00', '10:30', '11:00'],
    },
    preBookedToday: ['09:00', '10:30', '14:00'],
  },
  {
    slug: 'dr-rachel-goldstein',
    name: 'Dr. Rachel Goldstein',
    specialty: 'ENT Specialist',
    qualifications: 'MD Otolaryngology, FACS',
    experience: 17,
    clinicName: 'Sound & Sinus ENT Associates',
    location: 'Bayfront Medical Building, Suite 305',
    address: '350 Oxford St, Paddington NSW 2021',
    coordinates: { lat: -33.8842, lng: 151.2286 },
    consultationFee: 850,
    rating: 4.7,
    reviewCount: 214,
    avatarBg: 'from-teal-600 to-sky-700',
    initials: 'RG',
    avatar: 'https://images.unsplash.com/photo-1614608682850-e0d6ed316d47?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Ear Pain', 'Sinus', 'Sore Throat', 'Tonsils', 'Hearing Loss', 'Vertigo'],
    bio: 'Ear, nose, and throat surgeon focused on acute sinusitis, recurring tonsillitis, middle ear infections, and balance disorders.',
    weeklySchedule: {
      0: [],
      1: EVENING_SLOTS,
      2: MIDDAY_SLOTS,
      3: EVENING_SLOTS,
      4: MIDDAY_SLOTS,
      5: EVENING_SLOTS,
      6: [],
    },
    preBookedToday: ['11:00', '13:30', '17:00'],
  },
  {
    slug: 'dr-omar-farooq',
    name: 'Dr. Omar Farooq',
    specialty: 'General Physician',
    qualifications: 'MBBS, MD Internal Medicine',
    experience: 9,
    clinicName: 'MetroCare Walk-In & Telehealth',
    location: 'Riverfront Plaza, Ground Floor',
    address: '300 Barangaroo Ave, Barangaroo NSW 2000',
    coordinates: { lat: -33.8624, lng: 151.2016 },
    consultationFee: 450,
    rating: 4.6,
    reviewCount: 162,
    avatarBg: 'from-emerald-600 to-cyan-600',
    initials: 'OF',
    avatar: 'https://images.unsplash.com/photo-1622902046580-2b47f47f5471?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Fever', 'Cough', 'Stomach Pain', 'Nausea', 'Diabetes', 'Headache'],
    bio: 'Internal medicine physician offering same-day appointments for acute fevers, gastrointestinal upsets, and chronic condition follow-ups.',
    weeklySchedule: {
      0: EVENING_SLOTS,
      1: AFTERNOON_EVENING_SLOTS,
      2: AFTERNOON_EVENING_SLOTS,
      3: AFTERNOON_EVENING_SLOTS,
      4: AFTERNOON_EVENING_SLOTS,
      5: AFTERNOON_EVENING_SLOTS,
      6: EVENING_SLOTS,
    },
    preBookedToday: ['13:00', '16:00'],
  },
  {
    slug: 'dr-hannah-lindqvist',
    name: 'Dr. Hannah Lindqvist',
    specialty: 'Cardiologist',
    qualifications: 'MD, PhD, Non-Invasive Cardiology',
    experience: 20,
    clinicName: 'Nordic Heart & Wellness Clinic',
    location: 'Parkview Medical Suites, Suite 601',
    address: '520 Oxford St, Bondi Junction NSW 2022',
    coordinates: { lat: -33.8916, lng: 151.2498 },
    consultationFee: 1500,
    rating: 5.0,
    reviewCount: 342,
    avatarBg: 'from-sky-700 to-teal-700',
    initials: 'HL',
    avatar: 'https://images.unsplash.com/photo-1527613426441-4da17471b66d?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Chest Pain', 'Hypertension', 'Shortness of Breath', 'Heart Palpitations'],
    bio: 'Lead preventive cardiologist renowned for echocardiographic assessment, women’s heart health, and complex hypertension care.',
    weeklySchedule: { 0: [], 1: [], 2: [], 3: [], 4: [], 5: [], 6: [] },
    preBookedToday: [],
    offDutyReason: 'In Surgical Conference · Back Next Week',
    status: 'off-duty',
  },
  {
    slug: 'dr-mateo-silva',
    name: 'Dr. Mateo Silva',
    specialty: 'Orthopedic',
    qualifications: 'MD Orthopedic Surgery, Spine Fellowship',
    experience: 11,
    clinicName: 'ActiveMotion Spine & Joint',
    location: 'Southgate Health Hub, Suite 214',
    address: '152 Belmore Rd, Randwick NSW 2031',
    coordinates: { lat: -33.9134, lng: 151.2412 },
    consultationFee: 950,
    rating: 4.8,
    reviewCount: 149,
    avatarBg: 'from-teal-500 to-blue-600',
    initials: 'MS',
    avatar: 'https://images.unsplash.com/photo-1612349316228-5942a9b489c2?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Back Pain', 'Neck Pain', 'Shoulder Pain', 'Sports Injury', 'Joint Pain'],
    bio: 'Minimally invasive orthopedic specialist focusing on acute back spasms, rotator cuff injuries, and non-surgical joint rehabilitation.',
    weeklySchedule: {
      0: [],
      1: EVENING_SLOTS,
      2: EVENING_SLOTS,
      3: MORNING_SLOTS,
      4: EVENING_SLOTS,
      5: MORNING_SLOTS,
      6: ['10:00', '10:30', '11:00', '11:30'],
    },
    preBookedToday: ['16:30', '18:00'],
  },
  {
    slug: 'dr-nadia-al-mansoor',
    name: 'Dr. Nadia Al-Mansoor',
    specialty: 'Dermatologist',
    qualifications: 'MD, Board Certified Dermatologist',
    experience: 8,
    clinicName: 'DermCare Rapid Relief Clinic',
    location: 'Midtown Medical Center, Suite 118',
    address: '480 Pitt St, Haymarket NSW 2000',
    coordinates: { lat: -33.8791, lng: 151.2066 },
    consultationFee: 650,
    rating: 4.7,
    reviewCount: 173,
    avatarBg: 'from-cyan-600 to-teal-500',
    initials: 'NA',
    avatar: 'https://images.unsplash.com/photo-1551836022-d5d88e9218df?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Skin Rash', 'Hives', 'Acne', 'Eczema', 'Psoriasis', 'Itching'],
    bio: 'Dermatologist offering same-day evaluations for sudden hives, contact dermatitis, acute skin flare-ups, and chronic skin therapy.',
    weeklySchedule: {
      0: ['10:00', '10:30', '11:00', '11:30'],
      1: MORNING_SLOTS,
      2: MORNING_SLOTS,
      3: AFTERNOON_EVENING_SLOTS,
      4: MORNING_SLOTS,
      5: MIDDAY_SLOTS,
      6: ['10:00', '10:30', '11:00', '11:30', '12:00'],
    },
    preBookedToday: ['09:00', '11:00'],
  },
  {
    slug: 'dr-daniel-park',
    name: 'Dr. Daniel Park',
    specialty: 'Dentist',
    qualifications: 'DMD, Urgent Dental Care Cert.',
    experience: 14,
    clinicName: 'BrightSmile Family & Emergency Dental',
    location: 'Northside Commons, Suite 45',
    address: '185 Military Rd, Neutral Bay NSW 2089',
    coordinates: { lat: -33.8318, lng: 151.2212 },
    consultationFee: 550,
    rating: 4.9,
    reviewCount: 304,
    avatarBg: 'from-blue-500 to-teal-500',
    initials: 'DP',
    avatar: 'https://images.unsplash.com/photo-1622253694238-3b22139576c6?auto=format&fit=crop&w=300&q=80',
    treatedSymptoms: ['Toothache', 'Tooth Pain', 'Wisdom Tooth', 'Bleeding Gums', 'Dental Cavity'],
    bio: 'Gentle family and emergency dentist keeping daily walk-in slots open for sudden toothaches, chipped teeth, and gum inflammation.',
    weeklySchedule: {
      0: ['11:00', '11:30', '12:00', '12:30'],
      1: MIDDAY_SLOTS,
      2: EVENING_SLOTS,
      3: MIDDAY_SLOTS,
      4: EVENING_SLOTS,
      5: MIDDAY_SLOTS,
      6: MIDDAY_SLOTS,
    },
    preBookedToday: ['10:30', '14:00'],
  },
];

function buildDoctorEmail(name) {
  const clean = name
    .replace(/^dr\.?\s+/i, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .trim()
    .replace(/\s+/g, '.');
  return `${clean}@medifind.demo`;
}

export async function ensureDemoHospitalAccounts() {
  const existingCount = await User.countDocuments({ role: 'hospital' });
  if (existingCount > 0) return;

  await User.create([
    {
      name: 'Harborview Reception Desk',
      email: 'hospital.harborview@medifind.demo',
      password: 'demo123',
      phone: '(555) 810-2000',
      role: 'hospital',
      clinicName: 'Harborview Urgent & Primary Care',
      hospitalAddress: '210 George St, Sydney NSW 2000',
    },
    {
      name: 'Metro Heart Reception Desk',
      email: 'hospital.metroheart@medifind.demo',
      password: 'demo123',
      phone: '(555) 810-2060',
      role: 'hospital',
      clinicName: 'Metro Heart & Vascular Institute',
      hospitalAddress: '100 Miller St, North Sydney NSW 2060',
    },
  ]);
  console.log(
    'Seeded Demo Hospital accounts (hospital.harborview@medifind.demo, hospital.metroheart@medifind.demo / demo123).'
  );
}

export async function seedDatabaseIfEmpty() {
  const doctorCount = await Doctor.countDocuments();
  if (doctorCount > 0) {
    await ensureDemoHospitalAccounts();
    return { seeded: false };
  }

  const createdDoctors = await Doctor.insertMany(SEED_DOCTORS);

  // Create Demo Patient + sample patients
  const demoPatient = await User.create({
    name: 'Alex Morgan',
    email: 'alex.morgan@medifind.demo',
    password: 'demo123',
    phone: '(555) 234-5678',
    role: 'patient',
  });

  const mayaPatient = await User.create({
    name: 'Maya Lin',
    email: 'maya.lin@medifind.demo',
    password: 'demo123',
    phone: '(555) 891-3302',
    role: 'patient',
  });

  const jamesPatient = await User.create({
    name: 'James Patel',
    email: 'james.patel@medifind.demo',
    password: 'demo123',
    phone: '(555) 442-1980',
    role: 'patient',
  });

  // Create Demo Doctor accounts for every seeded doctor
  for (const doc of createdDoctors) {
    await User.create({
      name: doc.name,
      email: buildDoctorEmail(doc.name),
      password: 'demo123',
      phone: '(555) 800-0100',
      role: 'doctor',
      doctorId: doc._id,
    });
  }

  // Seed initial appointments for Dr. Elena Rostova
  const elena = createdDoctors.find((d) => d.slug === 'dr-elena-rostova') || createdDoctors[0];
  const now = new Date();
  const todayKey = toDateKey(now);
  const tomorrowDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const tomorrowKey = toDateKey(tomorrowDate);

  if (elena) {
    await Appointment.create([
      {
        patientId: mayaPatient._id,
        patientName: mayaPatient.name,
        patientPhone: mayaPatient.phone,
        doctorId: elena._id,
        doctorName: elena.name,
        specialty: elena.specialty,
        clinicName: elena.clinicName,
        location: elena.location,
        fee: 500,
        date: todayKey,
        startTime: '15:00',
        endTime: '15:30',
        duration: 30,
        symptomNote: 'Persistent fever (101°F) and dry cough since yesterday',
        status: 'upcoming',
        tokenNumber: 'T-01',
        queueStatus: 'waiting',
        queueOrder: 100,
        payment: {
          amount: 500,
          currency: 'INR',
          method: 'pay-at-clinic',
          status: 'pending',
        },
      },
      {
        patientId: demoPatient._id,
        patientName: demoPatient.name,
        patientPhone: demoPatient.phone,
        doctorId: elena._id,
        doctorName: elena.name,
        specialty: elena.specialty,
        clinicName: elena.clinicName,
        location: elena.location,
        fee: 500,
        date: todayKey,
        startTime: '16:00',
        endTime: '16:30',
        duration: 30,
        symptomNote: 'Seasonal flu symptoms and fatigue',
        status: 'upcoming',
        tokenNumber: 'T-02',
        queueStatus: 'waiting',
        queueOrder: 200,
        payment: {
          amount: 500,
          currency: 'INR',
          method: 'online',
          status: 'paid',
          razorpayOrderId: 'order_demo_seed_02',
          razorpayPaymentId: 'pay_demo_seed_02',
          razorpaySignature: 'demo_verified_signature',
          paidAt: now,
        },
      },
      {
        patientId: jamesPatient._id,
        patientName: jamesPatient.name,
        patientPhone: jamesPatient.phone,
        doctorId: elena._id,
        doctorName: elena.name,
        specialty: elena.specialty,
        clinicName: elena.clinicName,
        location: elena.location,
        fee: 750,
        date: tomorrowKey,
        startTime: '10:00',
        endTime: '10:45',
        duration: 45,
        symptomNote: 'Sore throat and body ache follow-up',
        status: 'upcoming',
        payment: {
          amount: 750,
          currency: 'INR',
          method: 'pay-at-clinic',
          status: 'pending',
        },
      },
    ]);
  }

  await ensureDemoHospitalAccounts();

  console.log(
    `Seeded ${createdDoctors.length} doctors, demo patient (alex.morgan@medifind.demo / demo123), demo doctor accounts, and demo hospital accounts.`
  );
  return { seeded: true };
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];

if (isDirectRun) {
  connectDB()
    .then(() => seedDatabaseIfEmpty())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Seed failed:', err);
      process.exit(1);
    });
}
