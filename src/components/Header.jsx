import React, { useState, useEffect } from 'react';
import {
  CalendarCheck2,
  HeartPulse,
  Clock,
  LogOut,
  UserRound,
  Stethoscope,
  MapPin,
  ChevronDown,
} from 'lucide-react';
import QueueAlertPopover from './QueueAlertPopover';

export default function Header({
  currentUser,
  appointmentCount,
  activeTrackers = [],
  userLocation = null,
  userLocationLabel = '',
  isLocating = false,
  locationError = '',
  onRequestLocation,
  onOpenLocationPicker,
  onOpenAppointments,
  onGetDirectionsFromQueue,
  onNotify,
  onSignOut,
  currentTime,
}) {
  const [avatarError, setAvatarError] = useState(false);

  useEffect(() => {
    setAvatarError(false);
  }, [currentUser?.photo]);

  const formattedTime = currentTime.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
        {/* Brand & Patient Location Pill */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-sm">
              <HeartPulse className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xl font-bold tracking-tight text-slate-900">
                  Medi<span className="text-[#0d9488]">Find</span>
                </span>
                <span className="hidden rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-teal-700 ring-1 ring-teal-200/70 sm:inline-block">
                  {currentUser?.role === 'doctor' ? 'Doctor Portal' : 'Patient Directory'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {currentUser?.role === 'doctor'
                  ? 'Live Availability & Appointment Manager'
                  : 'Doctor Directory & Symptom Availability Finder'}
              </p>
            </div>
          </div>

          {currentUser?.role === 'patient' && onOpenLocationPicker && (
            <button
              type="button"
              onClick={onOpenLocationPicker}
              title={userLocationLabel || 'Set or change your location'}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                userLocation
                  ? 'border-teal-200 bg-teal-50/80 text-[#0d9488] hover:border-[#0d9488] hover:bg-teal-100/70'
                  : 'border-amber-200 bg-amber-50/80 text-amber-800 hover:border-amber-300 hover:bg-amber-100/70'
              }`}
            >
              <MapPin className="h-3.5 w-3.5 shrink-0" />
              <span className="max-w-[170px] truncate sm:max-w-[220px]">
                {isLocating
                  ? 'Detecting location...'
                  : userLocationLabel || 'Set Location'}
              </span>
              <ChevronDown className="h-3.5 w-3.5 shrink-0 opacity-70" />
            </button>
          )}
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="hidden items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 lg:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <Clock className="h-3.5 w-3.5 text-slate-400" />
            <span>Local Time: {formattedTime}</span>
          </div>

          {/* Patient Queue Alert Bell + My Appointments (Patients only) */}
          {currentUser?.role === 'patient' && (
            <>
              <QueueAlertPopover
                trackers={activeTrackers}
                userLocation={userLocation}
                isLocating={isLocating}
                locationError={locationError}
                onRequestLocation={onRequestLocation}
                onOpenAppointments={onOpenAppointments}
                onGetDirections={onGetDirectionsFromQueue}
                onNotify={onNotify}
              />

              <button
                type="button"
                onClick={onOpenAppointments}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800 sm:px-3.5 sm:text-sm cursor-pointer"
              >
                <CalendarCheck2 className="h-4 w-4 text-[#0d9488]" />
                <span className="hidden sm:inline">My Appointments</span>
                <span
                  className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-bold ${
                    appointmentCount > 0
                      ? 'bg-[#0d9488] text-white'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {appointmentCount}
                </span>
              </button>
            </>
          )}

          {/* Authenticated User Badge + Sign Out */}
          {currentUser && (
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-1.5">
                {currentUser.photo && !avatarError ? (
                  <img
                    src={currentUser.photo}
                    alt={currentUser.name}
                    onError={() => setAvatarError(true)}
                    className="h-7 w-7 shrink-0 rounded-full object-cover ring-1 ring-slate-200"
                  />
                ) : (
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-lg text-white ${
                      currentUser.role === 'doctor' ? 'bg-[#0284c7]' : 'bg-[#0d9488]'
                    }`}
                  >
                    {currentUser.role === 'doctor' ? (
                      <Stethoscope className="h-3.5 w-3.5" />
                    ) : (
                      <UserRound className="h-3.5 w-3.5" />
                    )}
                  </span>
                )}
                <div className="leading-tight">
                  <p className="max-w-[130px] truncate text-xs font-bold text-slate-900">
                    {currentUser.name}
                  </p>
                  <p
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      currentUser.role === 'doctor' ? 'text-[#0284c7]' : 'text-[#0d9488]'
                    }`}
                  >
                    {currentUser.role}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onSignOut}
                title="Sign Out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
