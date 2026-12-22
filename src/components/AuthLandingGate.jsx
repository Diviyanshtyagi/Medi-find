import React from 'react';
import {
  HeartPulse,
  Stethoscope,
  Clock,
  Navigation,
  ShieldCheck,
} from 'lucide-react';
import AuthFormCard from './AuthFormCard';

const FEATURE_HIGHLIGHTS = [
  {
    icon: Stethoscope,
    title: 'Find Specialists by Symptom',
    description:
      'Enter symptoms like fever, chest pain, skin rash, or migraine to immediately match with the right specialist.',
    accent: 'bg-teal-50 text-[#0d9488] ring-teal-200/70',
  },
  {
    icon: Clock,
    title: 'Check Live Availability',
    description:
      'Filter doctors who are Available Now or Today, inspect weekly schedules, and book open slots in seconds.',
    accent: 'bg-emerald-50 text-emerald-700 ring-emerald-200/70',
  },
  {
    icon: Navigation,
    title: 'Get Clinic Directions',
    description:
      'Explore nearby clinics on an interactive map, measure distance from your location, and launch turn-by-turn routes.',
    accent: 'bg-sky-50 text-[#0284c7] ring-sky-200/70',
  },
];

export default function AuthLandingGate({ onAuthSuccess }) {
  return (
    <div className="flex min-h-screen flex-col bg-gradient-to-br from-teal-50/70 via-[#f8fafc] to-sky-50/70">
      {/* Minimal Brand Header */}
      <header className="border-b border-slate-200/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <span className="text-xl font-bold tracking-tight text-slate-900">
                Medi<span className="text-[#0d9488]">Find</span>
              </span>
              <p className="text-xs text-slate-500">
                Doctor Directory & Symptom Availability Finder
              </p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0d9488]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Secure Role-Based Access
          </span>
        </div>
      </header>

      {/* Main Split Gate */}
      <main className="mx-auto flex w-full max-w-7xl flex-1 items-center px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid w-full items-center gap-10 lg:grid-cols-12">
          {/* Left: Brand Story & 3-Point Overview */}
          <div className="space-y-6 lg:col-span-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0d9488] shadow-2xs ring-1 ring-teal-200">
                Trusted Healthcare Access
              </span>
              <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl lg:text-5xl">
                Care when you need it,{' '}
                <span className="bg-gradient-to-r from-[#0d9488] to-[#0284c7] bg-clip-text text-transparent">
                  right around the corner.
                </span>
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
                Sign in as a Patient to search specialists by symptom, browse live clinic
                availability, and book appointments—or sign in as a Doctor to manage your real-time
                schedule and patient visits.
              </p>
            </div>

            <div className="space-y-3.5">
              {FEATURE_HIGHLIGHTS.map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.title}
                    className="flex items-start gap-3.5 rounded-2xl border border-slate-200/80 bg-white/90 p-4 shadow-2xs"
                  >
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${item.accent}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-600">
                        {item.description}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Two-Option Sign In / Sign Up Card */}
          <div className="lg:col-span-6">
            <AuthFormCard onSuccess={onAuthSuccess} />
          </div>
        </div>
      </main>
    </div>
  );
}
