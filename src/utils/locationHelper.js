const GOOGLE_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const HAS_GOOGLE_GEOCODE_KEY = Boolean(
  GOOGLE_MAPS_API_KEY && GOOGLE_MAPS_API_KEY !== 'your_api_key_here'
);

function buildShortLocationLabel(addressParts = {}, fallbackAddress = '') {
  const area =
    addressParts.suburb ||
    addressParts.neighbourhood ||
    addressParts.quarter ||
    addressParts.road ||
    '';
  const city =
    addressParts.city ||
    addressParts.town ||
    addressParts.village ||
    addressParts.state_district ||
    addressParts.state ||
    '';

  if (area && city && area.toLowerCase() !== city.toLowerCase()) {
    return `${area}, ${city}`;
  }
  if (city) return city;
  if (area) return area;

  const segments = String(fallbackAddress || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (segments.length >= 2) {
    return `${segments[0]}, ${segments[1]}`;
  }
  return segments[0] || 'Selected Location';
}

async function reverseGeocodeWithGoogle(lat, lng) {
  if (!HAS_GOOGLE_GEOCODE_KEY) return null;
  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
      `${lat},${lng}`
    )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
    const resp = await fetch(url);
    if (!resp.ok) return null;
    const data = await resp.json();
    const first = data?.results?.[0];
    if (!first?.formatted_address) return null;

    const components = first.address_components || [];
    const findType = (type) =>
      components.find((c) => c.types?.includes(type))?.long_name || '';

    const shortLabel = buildShortLocationLabel(
      {
        suburb: findType('sublocality_level_1') || findType('sublocality'),
        neighbourhood: findType('neighborhood'),
        city: findType('locality') || findType('administrative_area_level_2'),
        state: findType('administrative_area_level_1'),
      },
      first.formatted_address
    );

    return {
      address: first.formatted_address,
      shortLabel,
    };
  } catch {
    return null;
  }
}

async function reverseGeocodeWithNominatim(lat, lng) {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      lat
    )}&lon=${encodeURIComponent(lng)}&addressdetails=1`;
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const address = data?.display_name || '';
    if (!address) return null;

    const shortLabel = buildShortLocationLabel(data.address || {}, address);
    return { address, shortLabel };
  } catch {
    return null;
  }
}

/**
 * Reverse-geocodes { lat, lng } to { address, shortLabel } using Google Maps if configured
 * or OpenStreetMap Nominatim as a zero-key fallback.
 */
export async function reverseGeocodeCoordinates(lat, lng) {
  const fromGoogle = await reverseGeocodeWithGoogle(lat, lng);
  if (fromGoogle) return fromGoogle;

  const fromNominatim = await reverseGeocodeWithNominatim(lat, lng);
  if (fromNominatim) return fromNominatim;

  const fallback = `${Number(lat).toFixed(4)}, ${Number(lng).toFixed(4)}`;
  return {
    address: fallback,
    shortLabel: fallback,
  };
}

/**
 * Fetches current browser GPS coordinates and reverse-geocodes a readable address.
 * Returns { lat, lng, address, shortLabel }.
 */
export function getCurrentLocation() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        const geo = await reverseGeocodeCoordinates(lat, lng);
        resolve({
          lat,
          lng,
          address: geo.address,
          shortLabel: geo.shortLabel,
        });
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          reject(
            new Error(
              'Location access was denied. Please allow location permission in your browser settings.'
            )
          );
        } else if (err.code === err.TIMEOUT) {
          reject(new Error('Location request timed out. Please try again.'));
        } else {
          reject(new Error('Unable to detect your current location right now.'));
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  });
}

/**
 * Forward-geocodes a search query into candidate locations [{ lat, lng, address, shortLabel }].
 */
export async function searchAddress(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];

  if (HAS_GOOGLE_GEOCODE_KEY) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        q
      )}&key=${encodeURIComponent(GOOGLE_MAPS_API_KEY)}`;
      const resp = await fetch(url);
      if (resp.ok) {
        const data = await resp.json();
        const results = (data?.results || []).slice(0, 5).map((item) => {
          const lat = Number(item.geometry?.location?.lat);
          const lng = Number(item.geometry?.location?.lng);
          return {
            lat,
            lng,
            address: item.formatted_address,
            shortLabel: buildShortLocationLabel({}, item.formatted_address),
          };
        });
        if (results.length > 0) return results;
      }
    } catch {
      // Fall back to Nominatim
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      q
    )}&addressdetails=1&limit=5`;
    const resp = await fetch(url, {
      headers: {
        Accept: 'application/json',
      },
    });
    if (!resp.ok) return [];
    const data = await resp.json();
    if (!Array.isArray(data)) return [];

    return data.map((item) => ({
      lat: Number(Number(item.lat).toFixed(6)),
      lng: Number(Number(item.lon).toFixed(6)),
      address: item.display_name,
      shortLabel: buildShortLocationLabel(item.address || {}, item.display_name),
    }));
  } catch {
    return [];
  }
}

export function formatShortAddressLabel(location) {
  if (!location) return '';
  if (location.shortLabel) return location.shortLabel;
  if (location.address) {
    return buildShortLocationLabel({}, location.address);
  }
  if (
    location.coordinates?.lat != null &&
    location.coordinates?.lng != null
  ) {
    return `${Number(location.coordinates.lat).toFixed(3)}, ${Number(
      location.coordinates.lng
    ).toFixed(3)}`;
  }
  return '';
}
