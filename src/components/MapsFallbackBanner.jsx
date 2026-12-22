import React from 'react';
import { Info } from 'lucide-react';

export default function MapsFallbackBanner({ isAuthError, compact = false }) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50/90 text-sky-900 ${
        compact ? 'p-3 text-xs' : 'p-4 text-xs sm:text-sm'
      }`}
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#0284c7]" />
      <div className="space-y-1">
        <p className="font-semibold">
          {isAuthError
            ? 'Google Maps JavaScript API key could not be authenticated — using embed fallback.'
            : 'Google Maps API key not configured — showing interactive clinic embed fallback.'}
        </p>
        <p className="text-sky-800/90">
          Add <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold">VITE_GOOGLE_MAPS_API_KEY</code> to a{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold">.env</code> file (see{' '}
          <code className="rounded bg-white/80 px-1.5 py-0.5 font-mono text-[11px] font-semibold">.env.example</code>) to enable multi-pin clustering and in-app route drawing. External Google Maps navigation works now.
        </p>
      </div>
    </div>
  );
}
