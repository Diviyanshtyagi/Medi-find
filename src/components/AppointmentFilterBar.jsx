import React from 'react';
import {
  Search,
  X,
  Calendar,
  ArrowUpDown,
  RotateCcw,
} from 'lucide-react';
import { APPOINTMENT_SORT_OPTIONS } from '../utils/appointmentFilters';

const DATE_PRESETS = [
  { id: 'all', label: 'All Dates' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'today', label: 'Today' },
  { id: 'tomorrow', label: 'Tomorrow' },
];

export default function AppointmentFilterBar({
  searchQuery,
  onSearchChange,
  searchPlaceholder = 'Search...',
  datePreset,
  onDatePresetChange,
  customDate,
  onCustomDateChange,
  sortBy,
  onSortChange,
  hasActiveFilters,
  onResetFilters,
  resultCount,
  totalCount,
}) {
  const isCustomDateActive = datePreset === 'custom' && Boolean(customDate);

  return (
    <div className="space-y-2.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-3">
      {/* Row 1: Search Input + Sort Dropdown */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-8 pl-8 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
              className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2">
          <ArrowUpDown className="h-3.5 w-3.5 shrink-0 text-slate-400" />
          <select
            aria-label="Sort appointments"
            value={sortBy}
            onChange={(e) => onSortChange(e.target.value)}
            className="w-full bg-transparent text-xs font-semibold text-slate-700 focus:outline-none cursor-pointer"
          >
            {APPOINTMENT_SORT_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Row 2: Quick Date Chips + Custom Date Picker */}
      <div className="flex flex-wrap items-center gap-1.5">
        {DATE_PRESETS.map((preset) => {
          const isActive = datePreset === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                onDatePresetChange(preset.id);
                if (preset.id !== 'custom') {
                  onCustomDateChange('');
                }
              }}
              className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                isActive
                  ? 'bg-[#0d9488] text-white shadow-2xs'
                  : 'border border-slate-200 bg-white text-slate-600 hover:border-teal-300 hover:text-teal-800'
              }`}
            >
              {preset.label}
            </button>
          );
        })}

        {/* Custom Date Picker */}
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
            isCustomDateActive
              ? 'border-[#0284c7] bg-sky-50 text-[#0284c7] ring-1 ring-sky-200'
              : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
          }`}
        >
          <Calendar className="h-3 w-3 shrink-0" />
          <input
            type="date"
            value={customDate}
            onChange={(e) => {
              const val = e.target.value;
              onCustomDateChange(val);
              onDatePresetChange(val ? 'custom' : 'all');
            }}
            aria-label="Filter by custom date"
            className="bg-transparent text-[11px] font-semibold focus:outline-none cursor-pointer"
          />
          {isCustomDateActive && (
            <button
              type="button"
              onClick={() => {
                onCustomDateChange('');
                onDatePresetChange('all');
              }}
              title="Clear custom date"
              className="inline-flex items-center gap-0.5 rounded bg-sky-100 px-1.5 py-0.5 text-[10px] font-bold text-[#0284c7] hover:bg-sky-200 cursor-pointer"
            >
              <X className="h-2.5 w-2.5" />
              <span>Clear</span>
            </button>
          )}
        </div>
      </div>

      {/* Row 3: Count & Reset */}
      {(hasActiveFilters || typeof resultCount === 'number') && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500">
          <span>
            Showing <strong className="font-bold text-slate-700">{resultCount}</strong> of{' '}
            <strong className="font-semibold text-slate-700">{totalCount}</strong> appointments
          </span>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="inline-flex items-center gap-1 font-bold text-[#0284c7] hover:text-sky-700 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
