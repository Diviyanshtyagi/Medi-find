import React, { useEffect } from 'react';
import {
  X,
  Printer,
  HeartPulse,
  MapPin,
  Pill,
  FileText,
  Calendar,
  CheckCircle2,
  Stethoscope,
  User,
} from 'lucide-react';
import { formatDayLabel, formatTimeRange12h } from '../utils/availability';

export default function DigitalPrescriptionModal({
  appointment,
  doctor,
  currentTime,
  onClose,
}) {
  useEffect(() => {
    function onKeyDown(e) {
      if (e.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  if (!appointment || !appointment.prescription) return null;

  const rx = appointment.prescription;
  const prescribedDate = rx.prescribedAt
    ? new Date(rx.prescribedAt).toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      })
    : appointment.date;

  const doctorName = doctor?.name || appointment.doctorName;
  const specialty = doctor?.specialty || appointment.specialty;
  const qualifications = doctor?.qualifications || '';
  const clinicName = doctor?.clinic || appointment.clinic;
  const clinicAddress = doctor?.address || appointment.location || '';

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Digital Prescription"
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Action Bar (hidden when printing) */}
        <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-3.5 sm:px-6">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800">
            <Pill className="h-4 w-4 text-[#0d9488]" />
            <span>Digital Medical Prescription</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:opacity-95 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save as PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close prescription view"
              className="rounded-xl p-2 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Printable Prescription Sheet */}
        <div
          id="printable-prescription-sheet"
          className="overflow-y-auto bg-white px-6 py-6 sm:px-8 sm:py-7 space-y-6"
        >
          {/* Clinical Letterhead */}
          <div className="flex flex-col justify-between gap-4 border-b-2 border-teal-600/20 pb-5 sm:flex-row sm:items-start">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white">
                <HeartPulse className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xl font-extrabold tracking-tight text-slate-900">
                    Medi<span className="text-[#0d9488]">Find</span>
                  </span>
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#0d9488] ring-1 ring-teal-200">
                    Rx Verified
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">{clinicName}</p>
                {clinicAddress && (
                  <p className="flex items-center gap-1 text-xs text-slate-500">
                    <MapPin className="h-3 w-3 shrink-0 text-[#0d9488]" />
                    <span>{clinicAddress}</span>
                  </p>
                )}
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-base font-bold text-slate-900">{doctorName}</p>
              <p className="inline-flex items-center gap-1 text-xs font-semibold text-[#0284c7]">
                <Stethoscope className="h-3 w-3" />
                <span>{specialty}</span>
              </p>
              {qualifications && (
                <p className="mt-0.5 text-xs text-slate-500">{qualifications}</p>
              )}
            </div>
          </div>

          {/* Patient & Visit Details */}
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-4 text-xs sm:grid-cols-3">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Patient Name
              </span>
              <p className="mt-0.5 flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <User className="h-3.5 w-3.5 text-[#0d9488]" />
                <span>{appointment.patientName}</span>
              </p>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Appointment Date
              </span>
              <p className="mt-0.5 font-semibold text-slate-800">
                {formatDayLabel(appointment.date, currentTime)} ({appointment.date})
              </p>
              <p className="text-[11px] text-slate-500">
                {formatTimeRange12h(appointment.time, appointment.duration || 30)}
              </p>
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Prescription Date
              </span>
              <p className="mt-0.5 font-semibold text-slate-800">{prescribedDate}</p>
              <p className="text-[11px] text-slate-500">Ref: {appointment.id}</p>
            </div>
          </div>

          {/* Diagnosis */}
          <div className="rounded-2xl border border-teal-200 bg-teal-50/50 px-4 py-3.5">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#0d9488]">
              Diagnosis
            </span>
            <p className="mt-0.5 text-base font-bold text-slate-900">{rx.diagnosis}</p>
          </div>

          {/* Medicines Table */}
          <div>
            <div className="mb-2.5 flex items-center gap-2">
              <span className="font-serif text-xl font-extrabold italic text-[#0d9488]">
                Rx
              </span>
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-700">
                Prescribed Medications
              </h3>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Medicine</th>
                    <th className="px-4 py-3">Dosage</th>
                    <th className="px-4 py-3">Schedule</th>
                    <th className="px-4 py-3">Instruction</th>
                    <th className="px-4 py-3">Duration</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rx.medicines.map((med, idx) => (
                    <tr key={med.id || idx} className="bg-white">
                      <td className="px-4 py-3 font-bold text-slate-900">
                        {idx + 1}. {med.name}
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-700">{med.dosage}</td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          {[
                            { key: 'morning', label: 'Morning' },
                            { key: 'afternoon', label: 'Afternoon' },
                            { key: 'night', label: 'Night' },
                          ].map((slot) => {
                            const active = med.timing?.[slot.key];
                            return (
                              <span
                                key={slot.key}
                                className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                                  active
                                    ? 'bg-teal-100 text-teal-800 ring-1 ring-teal-200'
                                    : 'bg-slate-100 text-slate-400 line-through'
                                }`}
                              >
                                {slot.label}
                              </span>
                            );
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0284c7]">
                          {med.meal || 'After Food'}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">
                        {med.duration}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Doctor's Advice & Follow-up */}
          {(rx.notes || rx.followUpDate) && (
            <div className="grid gap-4 sm:grid-cols-3">
              {rx.notes && (
                <div
                  className={`rounded-2xl border border-slate-200 bg-slate-50/70 p-4 ${
                    rx.followUpDate ? 'sm:col-span-2' : 'sm:col-span-3'
                  }`}
                >
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-500">
                    <FileText className="h-3.5 w-3.5 text-[#0d9488]" />
                    <span>Doctor&apos;s Advice & Notes</span>
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-700 sm:text-sm">
                    {rx.notes}
                  </p>
                </div>
              )}

              {rx.followUpDate && (
                <div className="rounded-2xl border border-sky-200 bg-sky-50/70 p-4">
                  <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0284c7]">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Follow-up Visit</span>
                  </p>
                  <p className="mt-1.5 text-sm font-bold text-slate-900">
                    {formatDayLabel(rx.followUpDate, currentTime)}
                  </p>
                  <p className="text-xs text-slate-600">{rx.followUpDate}</p>
                </div>
              )}
            </div>
          )}

          {/* Footer Verification */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-4 text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Digitally issued by {doctorName} via MediFind
            </span>
            <span>Valid for pharmacy & personal medical records</span>
          </div>
        </div>
      </div>
    </div>
  );
}
