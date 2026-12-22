export const DEFAULT_CITY_CENTER = { lat: -33.873, lng: 151.21 };

export const STATUS_PIN_COLORS = {
  available_now: { fill: '#10b981', stroke: '#065f46' }, // Emerald Green
  next_available: { fill: '#f59e0b', stroke: '#92400e' }, // Amber
  off_duty: { fill: '#64748b', stroke: '#334155' }, // Slate Gray
};

/**
 * Generates a crisp SVG map marker data URL colored by doctor availability.
 */
export function getDoctorMarkerIconUrl(status, isSelected = false) {
  const colors = STATUS_PIN_COLORS[status] || STATUS_PIN_COLORS.off_duty;
  const scale = isSelected ? 1.15 : 1;
  const width = Math.round(32 * scale);
  const height = Math.round(42 * scale);
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 32 42">
      <path d="M16 1C7.716 1 1 7.716 1 16c0 10.5 15 25 15 25s15-14.5 15-25C31 7.716 24.284 1 16 1z"
        fill="${colors.fill}" stroke="#ffffff" stroke-width="2.5"/>
      <circle cx="16" cy="15.5" r="5.5" fill="#ffffff"/>
      <circle cx="16" cy="15.5" r="2.5" fill="${colors.stroke}"/>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

/**
 * Generates a crisp blue user-location marker data URL.
 */
export function getUserMarkerIconUrl() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 28 28">
      <circle cx="14" cy="14" r="12" fill="#0284c7" fill-opacity="0.22"/>
      <circle cx="14" cy="14" r="7" fill="#0284c7" stroke="#ffffff" stroke-width="2.5"/>
    </svg>
  `.trim();

  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}
