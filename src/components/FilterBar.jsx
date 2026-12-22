import React from 'react';
import {
  Calendar,
  SlidersHorizontal,
  ArrowUpDown,
  RotateCcw,
  X,
  LayoutList,
  Map as MapIcon,
  LocateFixed,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { SPECIALTIES } from '../data/symptomMap';
import { toDateKey } from '../utils/availability';

const AVAILABILITY_TABS = [
  { id: 'all', label: 'All Doctors' },
  { id: 'now', label: 'Available Now', liveDot: true },
  { id: 'today', label: 'Available Today' },
];

export default function FilterBar({
  availabilityFilter,
  onAvailabilityChange,
  selectedDate,
  onDateChange,
  selectedSpecialty,
  onSpecialtyChange,
  specialtyOptions = SPECIALTIES,
  sortBy,
  onSortChange,
  viewMode,
  onViewModeChange,
  userLocation,
  isLocating,
  locationError,
  onRequestLocation,
  onClearLocation,
  totalCount,
  availableNowCount,
  hasActiveFilters,
  onResetFilters,
}) {
  const todayMin = toDateKey(new Date());

  return (
    <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: Availability Toggles & Date Picker */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-xl bg-slate-100 p-1">
            {AVAILABILITY_TABS.map((tab) => {
              const isActive = availabilityFilter === tab.id && !selectedDate;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onAvailabilityChange(tab.id);
                    if (selectedDate) onDateChange('');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm cursor-pointer ${
                    isActive
                      ? 'bg-white text-[#0d9488] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.liveDot && (
                    <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                  )}
                  <span>{tab.label}</span>
                  {tab.id === 'now' && (
                    <span
                      className={`ml-0.5 rounded-full px-1.5 py-0.2 text-[11px] font-bold ${
                        isActive ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {availableNowCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Select Date Picker */}
          <div className="relative flex items-center">
            <label
              htmlFor="date-filter"
              className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition sm:text-sm ${
                selectedDate
                  ? 'border-[#0284c7] bg-sky-50 text-[#0284c7]'
                  : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
              }`}
            >
              <Calendar className="h-4 w-4 shrink-0" />
              <span className="hidden sm:inline">Select Date:</span>
              <input
                id="date-filter"
                type="date"
                min={todayMin}
                value={selectedDate}
                onChange={(e) => {
                  onDateChange(e.target.value);
                  if (e.target.value) onAvailabilityChange('all');
                }}
                className="bg-transparent text-xs font-semibold focus:outline-none sm:text-sm cursor-pointer"
              />
              {selectedDate && (
                <button
                  type="button"
                  onClick={() => onDateChange('')}
                  title="Clear date filter"
                  className="ml-1 rounded-full p-0.5 hover:bg-sky-200/60 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </label>
          </div>
        </div>

        {/* Right: Specialty & Sort Dropdowns */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label="Filter by specialty"
              value={selectedSpecialty}
              onChange={(e) => onSpecialtyChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none sm:text-sm cursor-pointer"
            >
              {specialtyOptions.map((sp) => (
                <option key={sp} value={sp}>
                  {sp}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-1.5">
            <ArrowUpDown className="h-3.5 w-3.5 text-slate-500" />
            <select
              aria-label="Sort doctors"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-slate-700 focus:outline-none sm:text-sm cursor-pointer"
            >
              <option value="earliest">Sort: Earliest Available</option>
              <option value="nearest">Sort: Nearest to Me</option>
              <option value="rating">Sort: Highest Rating</option>
              <option value="experience">Sort: Experience</option>
              <option value="fee">Sort: Consultation Fee</option>
            </select>
          </div>

          {/* Use My Location */}
          {userLocation ? (
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0284c7] sm:text-sm">
              <LocateFixed className="h-3.5 w-3.5 shrink-0" />
              <span>Location Active</span>
              <button
                type="button"
                onClick={onClearLocation}
                title="Clear my location"
                className="ml-0.5 rounded-full p-0.5 hover:bg-sky-200/70 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50/70 px-3 py-1.5 text-xs font-semibold text-[#0284c7] transition hover:bg-sky-100 disabled:opacity-60 sm:text-sm cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>{isLocating ? 'Locating...' : 'Use My Location'}</span>
            </button>
          )}

          {/* List / Map View Toggle */}
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-[#0d9488] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              <span>List View</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('map')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition sm:text-sm cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white text-[#0d9488] shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>Map View</span>
            </button>
          </div>
        </div>
      </div>

      {locationError && (
        <div className="mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{locationError}</span>
        </div>
      )}

      {/* Results meta row */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-500">
        <p>
          Showing <span className="font-semibold text-slate-800">{totalCount}</span>{' '}
          {totalCount === 1 ? 'specialist' : 'specialists'}
          {selectedDate ? ` with open slots on ${selectedDate}` : ''}
        </p>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1 font-semibold text-[#0284c7] hover:text-sky-700 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset all filters</span>
          </button>
        )}
      </div>
    </div>
  );
}
