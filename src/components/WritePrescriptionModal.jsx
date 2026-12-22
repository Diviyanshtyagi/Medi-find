import React, { useState, useEffect } from 'react';
import {
  X,
  Pill,
  Plus,
  Trash2,
  FileText,
  Calendar,
  AlertCircle,
  Save,
  User,
  Stethoscope,
} from 'lucide-react';
import { formatDayLabel, formatTimeRange12h, toDateKey } from '../utils/availability';

function createEmptyMedicineRow() {
  return {
    id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: '',
    dosage: '',
    timing: {
      morning: true,
      afternoon: false,
      night: true,
    },
    meal: 'After Food',
    duration: '5 days',
  };
}

export default function WritePrescriptionModal({
  appointment,
  currentTime,
  onClose,
  onSave,
}) {
  const existing = appointment?.prescription;

  const [diagnosis, setDiagnosis] = useState(existing?.diagnosis || '');
  const [medicines, setMedicines] = useState(() =>
    existing?.medicines?.length > 0
      ? existing.medicines.map((m) => ({
          ...m,
          id: m.id || `med-${Math.random().toString(36).slice(2, 7)}`,
          timing: {
            morning: Boolean(m.timing?.morning),
            afternoon: Boolean(m.timing?.afternoon),
            night: Boolean(m.timing?.night),
          },
        }))
      : [createEmptyMedicineRow()]
  );
  const [notes, setNotes] = useState(existing?.notes || '');
  const [followUpDate, setFollowUpDate] = useState(existing?.followUpDate || '');
  const [error, setError] = useState('');

  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!appointment) return null;

  const todayKey = toDateKey(currentTime);

  const handleMedicineChange = (rowId, field, value) => {
    setMedicines((prev) =>
      prev.map((row) => (row.id === rowId ? { ...row, [field]: value } : row))
    );
    setError('');
  };

  const handleTimingToggle = (rowId, slotKey) => {
    setMedicines((prev) =>
      prev.map((row) =>
        row.id === rowId
          ? {
              ...row,
              timing: { ...row.timing, [slotKey]: !row.timing[slotKey] },
            }
          : row
      )
    );
    setError('');
  };

  const handleAddRow = () => {
    setMedicines((prev) => [...prev, createEmptyMedicineRow()]);
  };

  const handleRemoveRow = (rowId) => {
    setMedicines((prev) => {
      if (prev.length === 1) return [createEmptyMedicineRow()];
      return prev.filter((row) => row.id !== rowId);
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');

    if (!diagnosis.trim()) {
      setError('Please enter a diagnosis before saving the prescription.');
      return;
    }

    const cleanedMedicines = medicines.map((m) => ({
      ...m,
      name: m.name.trim(),
      dosage: m.dosage.trim(),
      duration: m.duration.trim() || '5 days',
    }));

    const invalidRow = cleanedMedicines.find(
      (m) =>
        !m.name ||
        !m.dosage ||
        (!m.timing.morning && !m.timing.afternoon && !m.timing.night)
    );

    if (invalidRow) {
      setError(
        'Each medicine row requires a Medicine Name, Dosage, and at least one Timing (Morning, Afternoon, or Night).'
      );
      return;
    }

    onSave(appointment.id, {
      diagnosis: diagnosis.trim(),
      medicines: cleanedMedicines,
      notes: notes.trim(),
      followUpDate,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Write Prescription"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-xs">
              <Pill className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                {existing ? 'View / Edit Prescription' : 'Write Prescription'}
              </h2>
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                  <User className="h-3.5 w-3.5 text-[#0d9488]" />
                  {appointment.patientName}
                </span>
                <span>·</span>
                <span>
                  {formatDayLabel(appointment.date, currentTime)} ({appointment.date}),{' '}
                  {formatTimeRange12h(appointment.time, appointment.duration || 30)}
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                <strong className="font-semibold text-slate-700">Reported Symptoms:</strong>{' '}
                {appointment.symptomNote}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close prescription modal"
            className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-5 sm:px-6 space-y-5">
          {error && (
            <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Diagnosis */}
          <div>
            <label
              htmlFor="rx-diagnosis"
              className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700"
            >
              <Stethoscope className="h-3.5 w-3.5 text-[#0d9488]" />
              Diagnosis *
            </label>
            <input
              id="rx-diagnosis"
              type="text"
              value={diagnosis}
              onChange={(e) => {
                setDiagnosis(e.target.value);
                setError('');
              }}
              placeholder="e.g. Viral Fever, Acute Migraine, Upper Respiratory Infection"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
            />
          </div>

          {/* Dynamic Medicines List */}
          <div>
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <label className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
                <Pill className="h-3.5 w-3.5 text-[#0284c7]" />
                <span>Prescribed Medicines ({medicines.length})</span>
              </label>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1 rounded-xl border border-teal-200 bg-teal-50 px-3 py-1.5 text-xs font-bold text-[#0d9488] transition hover:bg-[#0d9488] hover:text-white cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Add Medicine</span>
              </button>
            </div>

            <div className="space-y-3">
              {medicines.map((row, idx) => (
                <div
                  key={row.id}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Medicine #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveRow(row.id)}
                      title="Remove medicine row"
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Medicine Name *
                      </label>
                      <input
                        type="text"
                        value={row.name}
                        onChange={(e) =>
                          handleMedicineChange(row.id, 'name', e.target.value)
                        }
                        placeholder="e.g. Paracetamol 500mg"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Dosage *
                      </label>
                      <input
                        type="text"
                        value={row.dosage}
                        onChange={(e) =>
                          handleMedicineChange(row.id, 'dosage', e.target.value)
                        }
                        placeholder="e.g. 1 tablet / 5 ml"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    {/* Timing checkboxes */}
                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Timing *
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          { key: 'morning', label: 'Morning' },
                          { key: 'afternoon', label: 'Afternoon' },
                          { key: 'night', label: 'Night' },
                        ].map((slot) => {
                          const active = row.timing[slot.key];
                          return (
                            <label
                              key={slot.key}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                                active
                                  ? 'border-[#0d9488] bg-teal-50 text-[#0d9488]'
                                  : 'border-slate-200 bg-white text-slate-500'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={active}
                                onChange={() => handleTimingToggle(row.id, slot.key)}
                                className="h-3 w-3 accent-[#0d9488]"
                              />
                              <span>{slot.label}</span>
                            </label>
                          );
                        })}
                      </div>
                    </div>

                    {/* Meal Instruction */}
                    <div>
                      <span className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Meal Instruction
                      </span>
                      <div className="inline-flex w-full rounded-xl bg-white p-1 ring-1 ring-slate-200">
                        {['Before Food', 'After Food'].map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => handleMedicineChange(row.id, 'meal', opt)}
                            className={`flex-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
                              row.meal === opt
                                ? 'bg-[#0284c7] text-white shadow-2xs'
                                : 'text-slate-600 hover:text-slate-900'
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Duration */}
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-600">
                        Duration
                      </label>
                      <input
                        type="text"
                        value={row.duration}
                        onChange={(e) =>
                          handleMedicineChange(row.id, 'duration', e.target.value)
                        }
                        placeholder="e.g. 5 days"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs sm:text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Notes & Follow-up Date */}
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label
                htmlFor="rx-notes"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <FileText className="h-3.5 w-3.5 text-slate-400" />
                Doctor&apos;s Advice / Care Instructions
              </label>
              <textarea
                id="rx-notes"
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Take plenty of rest and fluids. Avoid cold drinks. Return if fever persists beyond 3 days."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
            </div>

            <div>
              <label
                htmlFor="rx-followup"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-slate-700"
              >
                <Calendar className="h-3.5 w-3.5 text-[#0284c7]" />
                Follow-up Date (Optional)
              </label>
              <input
                id="rx-followup"
                type="date"
                min={todayKey}
                value={followUpDate}
                onChange={(e) => setFollowUpDate(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-[#0284c7] focus:outline-none focus:ring-2 focus:ring-[#0284c7]/20"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-col-reverse items-center justify-end gap-3 border-t border-slate-200 pt-4 sm:flex-row">
            <button
              type="button"
              onClick={onClose}
              className="w-full rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 sm:w-auto cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-6 py-2.5 text-sm font-bold text-white shadow-sm transition hover:opacity-95 sm:w-auto cursor-pointer"
            >
              <Save className="h-4 w-4" />
              <span>Save Prescription</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
