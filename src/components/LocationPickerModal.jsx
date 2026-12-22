import React, { useState, useEffect } from 'react';
import {
  X,
  MapPin,
  LocateFixed,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { getCurrentLocation, searchAddress } from '../utils/locationHelper';

export default function LocationPickerModal({
  isOpen,
  title = 'Change Your Location',
  subtitle = 'Get accurate clinic distances, driving ETAs, and Time-to-Leave alerts.',
  currentAddress = '',
  currentCoordinates = null,
  onSaveLocation,
  onClose,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [isDetectingGps, setIsDetectingGps] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedCandidate, setSelectedCandidate] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setSearchQuery('');
    setSearchResults([]);
    setSelectedCandidate(null);
    setError('');
    setIsDetectingGps(false);
    setIsSaving(false);

    function onKeyDown(e) {
      if (e.key === 'Escape' && !isSaving) onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, isSaving, onClose]);

  // Debounced forward-geocoding search
  useEffect(() => {
    const q = searchQuery.trim();
    if (!isOpen || q.length < 2) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);
    const timer = setTimeout(async () => {
      const results = await searchAddress(q);
      if (!cancelled) {
        setSearchResults(results);
        setIsSearching(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [isOpen, searchQuery]);

  if (!isOpen) return null;

  const handleUseCurrentGps = async () => {
    setError('');
    setIsDetectingGps(true);
    try {
      const detected = await getCurrentLocation();
      setIsSaving(true);
      await onSaveLocation({
        address: detected.address,
        shortLabel: detected.shortLabel,
        coordinates: { lat: detected.lat, lng: detected.lng },
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Unable to detect your current location.');
    } finally {
      setIsDetectingGps(false);
      setIsSaving(false);
    }
  };

  const handleConfirmManualSave = async (e) => {
    e.preventDefault();
    setError('');

    let target = selectedCandidate;
    if (!target && searchQuery.trim().length >= 2) {
      setIsSearching(true);
      const matches = await searchAddress(searchQuery.trim());
      setIsSearching(false);
      if (matches.length > 0) {
        target = matches[0];
      }
    }

    if (!target) {
      setError('Please search and select a location from the list, or use GPS.');
      return;
    }

    try {
      setIsSaving(true);
      await onSaveLocation({
        address: target.address,
        shortLabel: target.shortLabel,
        coordinates: { lat: target.lat, lng: target.lng },
      });
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save location.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-900/55 p-3 backdrop-blur-xs sm:p-5"
      onClick={() => {
        if (!isSaving) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-gradient-to-r from-teal-50/80 via-white to-sky-50/70 px-5 py-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#0d9488] to-[#0284c7] text-white shadow-xs">
              <MapPin className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">{title}</h2>
              <p className="text-xs text-slate-500">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            aria-label="Close location modal"
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5">
          {currentAddress && (
            <div className="rounded-2xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
              <p className="font-bold uppercase tracking-wider text-slate-400 text-[10px]">
                Current Saved Location
              </p>
              <p className="mt-0.5 font-semibold text-slate-800">{currentAddress}</p>
              {currentCoordinates?.lat != null && currentCoordinates?.lng != null && (
                <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                  {Number(currentCoordinates.lat).toFixed(4)},{' '}
                  {Number(currentCoordinates.lng).toFixed(4)}
                </p>
              )}
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* 1-Click GPS Button */}
          <button
            type="button"
            disabled={isDetectingGps || isSaving}
            onClick={handleUseCurrentGps}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#0d9488] to-[#0284c7] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            {isDetectingGps ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Detecting location...</span>
              </>
            ) : (
              <>
                <LocateFixed className="h-4 w-4" />
                <span>Use My Current Location (GPS)</span>
              </>
            )}
          </button>

          <div className="relative flex items-center justify-center">
            <span className="h-px w-full bg-slate-200" />
            <span className="absolute bg-white px-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Or search manually
            </span>
          </div>

          {/* Manual Search Input + Autocomplete Results */}
          <form onSubmit={handleConfirmManualSave} className="space-y-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedCandidate(null);
                  setError('');
                }}
                placeholder="Type an area, street, or city (e.g. Connaught Place, New Delhi)..."
                className="w-full rounded-xl border border-slate-300 py-2.5 pr-9 pl-10 text-sm focus:border-[#0d9488] focus:outline-none focus:ring-2 focus:ring-[#0d9488]/20"
              />
              {isSearching && (
                <Loader2 className="absolute top-1/2 right-3.5 h-4 w-4 -translate-y-1/2 animate-spin text-[#0d9488]" />
              )}
            </div>

            {searchResults.length > 0 && (
              <div className="max-h-48 divide-y divide-slate-100 overflow-y-auto rounded-2xl border border-slate-200 bg-white">
                {searchResults.map((item, idx) => {
                  const isPicked =
                    selectedCandidate?.address === item.address &&
                    selectedCandidate?.lat === item.lat;
                  return (
                    <button
                      key={`${item.lat}-${item.lng}-${idx}`}
                      type="button"
                      onClick={() => setSelectedCandidate(item)}
                      className={`flex w-full items-start justify-between gap-2.5 px-3.5 py-2.5 text-left text-xs transition cursor-pointer ${
                        isPicked
                          ? 'bg-teal-50/90 text-[#0d9488]'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <div className="flex items-start gap-2 min-w-0">
                        <MapPin
                          className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                            isPicked ? 'text-[#0d9488]' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">
                            {item.shortLabel}
                          </p>
                          <p className="text-[11px] text-slate-500 line-clamp-2">
                            {item.address}
                          </p>
                        </div>
                      </div>
                      {isPicked && (
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0d9488]" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isSaving}
                onClick={onClose}
                className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSaving || (!selectedCandidate && searchQuery.trim().length < 2)}
                className="rounded-xl bg-slate-900 px-5 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-slate-800 disabled:opacity-50 cursor-pointer"
              >
                {isSaving ? 'Saving...' : 'Save Location'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
