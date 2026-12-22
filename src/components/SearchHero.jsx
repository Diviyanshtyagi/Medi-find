import React, { useState, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Stethoscope,
  Sparkles,
  Thermometer,
  HeartPulse,
  Bone,
  Smile,
  Eye,
  Baby,
  Brain,
  UserRound,
  Activity,
} from 'lucide-react';
import {
  QUICK_SYMPTOM_CHIPS,
  getAutocompleteSuggestions,
} from '../data/symptomMap';

const CHIP_ICONS = {
  Thermometer,
  HeartPulse,
  Sparkles,
  Bone,
  Smile,
  Eye,
  Baby,
  Brain,
};

export default function SearchHero({
  searchQuery,
  onSearchChange,
  symptomResolution,
  doctors,
  onSelectSuggestion,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef(null);

  const suggestions = getAutocompleteSuggestions(searchQuery, doctors);
  const showDropdown = isFocused && searchQuery.trim().length > 0 && suggestions.length > 0;

  useEffect(() => {
    function handleClickOutside(e) {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsFocused(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e) => {
    if (!showDropdown) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (e.key === 'Enter' && activeIndex >= 0) {
      e.preventDefault();
      const chosen = suggestions[activeIndex];
      onSelectSuggestion(chosen);
      setIsFocused(false);
      setActiveIndex(-1);
    } else if (e.key === 'Escape') {
      setIsFocused(false);
      setActiveIndex(-1);
    }
  };

  const handleChipClick = (chip) => {
    if (searchQuery.trim().toLowerCase() === chip.query.toLowerCase()) {
      onSearchChange('');
    } else {
      onSearchChange(chip.query);
    }
  };

  return (
    <section className="relative border-b border-slate-200/80 bg-gradient-to-b from-teal-50/70 via-sky-50/40 to-[#f8fafc] pt-8 pb-7">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <div className="mb-3 inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-white/90 px-3 py-1 text-xs font-semibold text-[#0d9488] shadow-2xs">
            <Activity className="h-3.5 w-3.5" />
            <span>Instant Symptom-to-Specialist Matching</span>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Not feeling well? Find the right doctor{' '}
            <span className="bg-gradient-to-r from-[#0d9488] to-[#0284c7] bg-clip-text text-transparent">
              available now
            </span>
          </h1>
          <p className="mt-2.5 text-sm text-slate-600 sm:text-base">
            Search by symptom (e.g. fever, chest pain, migraine, toothache), specialty, or doctor
            name to see live openings and book in seconds.
          </p>
        </div>

        {/* Search Input + Autocomplete */}
        <div ref={containerRef} className="relative mx-auto mt-6 max-w-3xl">
          <div className="relative flex items-center rounded-2xl border border-slate-300/90 bg-white shadow-md shadow-slate-200/60 transition focus-within:border-[#0d9488] focus-within:ring-4 focus-within:ring-[#0d9488]/15">
            <Search className="ml-4 h-5 w-5 shrink-0 text-[#0d9488]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setActiveIndex(-1);
                setIsFocused(true);
              }}
              onFocus={() => setIsFocused(true)}
              onKeyDown={handleKeyDown}
              placeholder="Search symptom (e.g. fever, chest pain, rash), specialty, or doctor..."
              aria-label="Search by symptom, specialty, or doctor"
              className="w-full bg-transparent px-3.5 py-4 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none sm:text-base"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setActiveIndex(-1);
                }}
                aria-label="Clear search"
                className="mr-3 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Autocomplete Dropdown */}
          {showDropdown && (
            <div className="absolute right-0 left-0 z-40 mt-2 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
              <div className="border-b border-slate-100 bg-slate-50/80 px-4 py-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Smart Suggestions
              </div>
              <ul className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {suggestions.map((item, idx) => {
                  const Icon =
                    item.type === 'symptom'
                      ? Activity
                      : item.type === 'specialty'
                        ? Stethoscope
                        : UserRound;
                  const badgeStyle =
                    item.type === 'symptom'
                      ? 'bg-teal-50 text-teal-700'
                      : item.type === 'specialty'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-slate-100 text-slate-700';

                  return (
                    <li key={`${item.type}-${item.label}`}>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectSuggestion(item);
                          setIsFocused(false);
                          setActiveIndex(-1);
                        }}
                        className={`flex w-full items-center justify-between px-4 py-3 text-left transition cursor-pointer ${
                          idx === activeIndex ? 'bg-teal-50/80' : 'hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-[#0d9488]">
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                            <p className="text-xs text-slate-500">{item.sublabel}</p>
                          </div>
                        </div>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium capitalize ${badgeStyle}`}
                        >
                          {item.type}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>

        {/* Smart Symptom Match Indicator */}
        {searchQuery.trim() && symptomResolution.matchedSpecialties.length > 0 && (
          <div className="mx-auto mt-3 flex max-w-3xl flex-wrap items-center justify-center gap-2 text-xs text-slate-700">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-3 py-1 font-medium text-teal-800">
              <Stethoscope className="h-3.5 w-3.5 text-[#0d9488]" />
              Symptom Match:
              <strong className="font-semibold">
                {symptomResolution.matchedSymptoms.slice(0, 2).join(', ')}
              </strong>
              <span className="text-teal-500">→</span>
              <span>
                Recommended:{' '}
                <strong className="font-semibold text-[#0284c7]">
                  {symptomResolution.matchedSpecialties.join(' / ')}
                </strong>
              </span>
            </span>
          </div>
        )}

        {/* Quick Symptom Chips */}
        <div className="mx-auto mt-5 max-w-4xl">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="mr-1 text-xs font-medium text-slate-500">Common symptoms:</span>
            {QUICK_SYMPTOM_CHIPS.map((chip) => {
              const Icon = CHIP_ICONS[chip.icon] || Activity;
              const isActive =
                searchQuery.trim().toLowerCase() === chip.query.toLowerCase();
              return (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => handleChipClick(chip)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                    isActive
                      ? 'border-[#0d9488] bg-[#0d9488] text-white shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-teal-300 hover:bg-teal-50/70 hover:text-teal-800'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
