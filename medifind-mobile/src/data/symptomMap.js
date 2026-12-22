export const SPECIALTIES = [
  'All Specialties',
  'General Physician',
  'Cardiologist',
  'Dermatologist',
  'Orthopedic',
  'Dentist',
  'Pediatrician',
  'Neurologist',
  'Ophthalmologist',
  'ENT Specialist',
];

/**
 * Maps common symptoms, illnesses, and patient search phrases to medical specialties.
 * Ordered with specific phrases first so multi-word matches take precedence.
 */
export const SYMPTOM_MAP = [
  // Cardiology
  { symptom: 'chest pain', label: 'Chest Pain', specialties: ['Cardiologist', 'General Physician'] },
  { symptom: 'heart palpitations', label: 'Heart Palpitations', specialties: ['Cardiologist'] },
  { symptom: 'palpitations', label: 'Palpitations', specialties: ['Cardiologist'] },
  { symptom: 'shortness of breath', label: 'Shortness of Breath', specialties: ['Cardiologist', 'General Physician'] },
  { symptom: 'high blood pressure', label: 'High Blood Pressure', specialties: ['Cardiologist', 'General Physician'] },
  { symptom: 'hypertension', label: 'Hypertension', specialties: ['Cardiologist'] },
  { symptom: 'heart', label: 'Heart & Chest Care', specialties: ['Cardiologist'] },
  { symptom: 'irregular heartbeat', label: 'Irregular Heartbeat', specialties: ['Cardiologist'] },

  // Pediatrician (placed before generic fever/cough so "child fever" matches Pediatrician)
  { symptom: 'child fever', label: 'Child Fever', specialties: ['Pediatrician'] },
  { symptom: 'baby fever', label: 'Baby Fever', specialties: ['Pediatrician'] },
  { symptom: 'child cough', label: 'Child Cough', specialties: ['Pediatrician'] },
  { symptom: 'kids flu', label: 'Kids Flu & Cold', specialties: ['Pediatrician'] },
  { symptom: 'vaccination', label: 'Child Vaccination', specialties: ['Pediatrician'] },
  { symptom: 'pediatric', label: 'Child Care', specialties: ['Pediatrician'] },
  { symptom: 'newborn', label: 'Newborn Care', specialties: ['Pediatrician'] },

  // General Physician
  { symptom: 'fever', label: 'Fever', specialties: ['General Physician', 'Pediatrician'] },
  { symptom: 'cough', label: 'Cough & Cold', specialties: ['General Physician'] },
  { symptom: 'cold', label: 'Common Cold', specialties: ['General Physician'] },
  { symptom: 'flu', label: 'Flu / Viral Infection', specialties: ['General Physician'] },
  { symptom: 'fatigue', label: 'Fatigue & Weakness', specialties: ['General Physician'] },
  { symptom: 'body ache', label: 'Body Ache', specialties: ['General Physician'] },
  { symptom: 'stomach pain', label: 'Stomach Pain', specialties: ['General Physician'] },
  { symptom: 'nausea', label: 'Nausea & Vomiting', specialties: ['General Physician'] },
  { symptom: 'diabetes', label: 'Diabetes Checkup', specialties: ['General Physician'] },
  { symptom: 'headache', label: 'Headache', specialties: ['General Physician', 'Neurologist'] },

  // Dermatology
  { symptom: 'skin rash', label: 'Skin Rash', specialties: ['Dermatologist'] },
  { symptom: 'rash', label: 'Skin Rash', specialties: ['Dermatologist'] },
  { symptom: 'acne', label: 'Acne & Breakouts', specialties: ['Dermatologist'] },
  { symptom: 'eczema', label: 'Eczema', specialties: ['Dermatologist'] },
  { symptom: 'itching', label: 'Skin Itching / Allergy', specialties: ['Dermatologist'] },
  { symptom: 'skin allergy', label: 'Skin Allergy', specialties: ['Dermatologist'] },
  { symptom: 'hair fall', label: 'Hair Loss & Scalp', specialties: ['Dermatologist'] },
  { symptom: 'psoriasis', label: 'Psoriasis', specialties: ['Dermatologist'] },
  { symptom: 'hives', label: 'Hives', specialties: ['Dermatologist'] },

  // Orthopedic
  { symptom: 'joint pain', label: 'Joint Pain', specialties: ['Orthopedic'] },
  { symptom: 'back pain', label: 'Back Pain', specialties: ['Orthopedic'] },
  { symptom: 'knee pain', label: 'Knee Pain', specialties: ['Orthopedic'] },
  { symptom: 'fracture', label: 'Fracture & Injury', specialties: ['Orthopedic'] },
  { symptom: 'sprain', label: 'Sprain & Strain', specialties: ['Orthopedic'] },
  { symptom: 'arthritis', label: 'Arthritis', specialties: ['Orthopedic'] },
  { symptom: 'shoulder pain', label: 'Shoulder Pain', specialties: ['Orthopedic'] },
  { symptom: 'neck pain', label: 'Neck Pain', specialties: ['Orthopedic'] },
  { symptom: 'sports injury', label: 'Sports Injury', specialties: ['Orthopedic'] },

  // Dentist
  { symptom: 'toothache', label: 'Toothache', specialties: ['Dentist'] },
  { symptom: 'tooth pain', label: 'Tooth Pain', specialties: ['Dentist'] },
  { symptom: 'cavity', label: 'Dental Cavity', specialties: ['Dentist'] },
  { symptom: 'bleeding gums', label: 'Bleeding Gums', specialties: ['Dentist'] },
  { symptom: 'wisdom tooth', label: 'Wisdom Tooth Pain', specialties: ['Dentist'] },
  { symptom: 'dental', label: 'Dental Care', specialties: ['Dentist'] },
  { symptom: 'jaw pain', label: 'Jaw Pain', specialties: ['Dentist'] },

  // Neurologist
  { symptom: 'migraine', label: 'Migraine', specialties: ['Neurologist'] },
  { symptom: 'dizziness', label: 'Dizziness & Vertigo', specialties: ['Neurologist', 'ENT Specialist'] },
  { symptom: 'vertigo', label: 'Vertigo', specialties: ['Neurologist', 'ENT Specialist'] },
  { symptom: 'numbness', label: 'Numbness & Tingling', specialties: ['Neurologist'] },
  { symptom: 'seizure', label: 'Seizures', specialties: ['Neurologist'] },
  { symptom: 'memory loss', label: 'Memory & Nerve Care', specialties: ['Neurologist'] },

  // Ophthalmologist
  { symptom: 'blurry vision', label: 'Blurry Vision', specialties: ['Ophthalmologist'] },
  { symptom: 'eye pain', label: 'Eye Pain', specialties: ['Ophthalmologist'] },
  { symptom: 'red eye', label: 'Red Eye / Conjunctivitis', specialties: ['Ophthalmologist'] },
  { symptom: 'dry eyes', label: 'Dry Eyes', specialties: ['Ophthalmologist'] },
  { symptom: 'eye strain', label: 'Eye Strain', specialties: ['Ophthalmologist'] },
  { symptom: 'vision', label: 'Vision Check', specialties: ['Ophthalmologist'] },

  // ENT Specialist
  { symptom: 'ear pain', label: 'Ear Pain', specialties: ['ENT Specialist', 'Pediatrician'] },
  { symptom: 'sore throat', label: 'Sore Throat', specialties: ['ENT Specialist', 'General Physician'] },
  { symptom: 'sinus', label: 'Sinus & Congestion', specialties: ['ENT Specialist'] },
  { symptom: 'tonsils', label: 'Tonsillitis', specialties: ['ENT Specialist'] },
  { symptom: 'hearing loss', label: 'Hearing Issues', specialties: ['ENT Specialist'] },
  { symptom: 'snoring', label: 'Snoring & Sleep Apnea', specialties: ['ENT Specialist'] },
];

export const QUICK_SYMPTOM_CHIPS = [
  { id: 'fever', label: 'Fever & Cold', query: 'fever', specialty: 'General Physician', icon: 'Thermometer' },
  { id: 'heart', label: 'Heart & Chest', query: 'chest pain', specialty: 'Cardiologist', icon: 'HeartPulse' },
  { id: 'skin', label: 'Skin Issues', query: 'skin rash', specialty: 'Dermatologist', icon: 'Sparkles' },
  { id: 'joint', label: 'Bone & Joint', query: 'joint pain', specialty: 'Orthopedic', icon: 'Bone' },
  { id: 'dental', label: 'Dental', query: 'toothache', specialty: 'Dentist', icon: 'Smile' },
  { id: 'eye', label: 'Eye Care', query: 'blurry vision', specialty: 'Ophthalmologist', icon: 'Eye' },
  { id: 'child', label: 'Child Fever', query: 'child fever', specialty: 'Pediatrician', icon: 'Baby' },
  { id: 'migraine', label: 'Migraine', query: 'migraine', specialty: 'Neurologist', icon: 'Brain' },
];

/**
 * Resolves a free-text search query into matched symptom metadata and target specialties.
 */
export function resolveSymptomQuery(rawQuery) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return { matchedSymptoms: [], matchedSpecialties: [] };
  }

  const matchedEntries = SYMPTOM_MAP.filter(
    (entry) =>
      entry.symptom.includes(q) ||
      q.includes(entry.symptom) ||
      entry.label.toLowerCase().includes(q)
  );

  // Deduplicate labels and specialties while preserving relevance order
  const labels = [];
  const specialties = [];

  for (const entry of matchedEntries) {
    if (!labels.includes(entry.label)) labels.push(entry.label);
    for (const sp of entry.specialties) {
      if (!specialties.includes(sp)) specialties.push(sp);
    }
  }

  return {
    matchedSymptoms: labels,
    matchedSpecialties: specialties,
  };
}

/**
 * Generates autocomplete suggestions across symptoms, specialties, and doctor names.
 */
export function getAutocompleteSuggestions(rawQuery, doctors) {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const results = [];
  const seen = new Set();

  // 1. Symptom suggestions
  for (const entry of SYMPTOM_MAP) {
    if (
      entry.symptom.includes(q) ||
      entry.label.toLowerCase().includes(q)
    ) {
      const key = `symptom:${entry.label}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({
          type: 'symptom',
          value: entry.symptom,
          label: entry.label,
          sublabel: `Recommended: ${entry.specialties.join(', ')}`,
        });
      }
    }
  }

  // 2. Specialty suggestions
  for (const sp of SPECIALTIES) {
    if (sp !== 'All Specialties' && sp.toLowerCase().includes(q)) {
      const key = `specialty:${sp}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({
          type: 'specialty',
          value: sp,
          label: sp,
          sublabel: 'Medical Specialty',
        });
      }
    }
  }

  // 3. Doctor name suggestions
  for (const doc of doctors) {
    if (doc.name.toLowerCase().includes(q)) {
      const key = `doctor:${doc.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        results.push({
          type: 'doctor',
          value: doc.name,
          label: doc.name,
          sublabel: `${doc.specialty} · ${doc.clinic}`,
        });
      }
    }
  }

  return results.slice(0, 7);
}
