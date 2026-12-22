import * as Location from 'expo-location';
import { GOOGLE_MAPS_API_KEY } from '../config/api';

function formatExpoPlacemark(place) {
  if (!place) return '';
  const parts = [
    place.name,
    place.streetNumber && place.street
      ? `${place.streetNumber} ${place.street}`
      : place.street,
    place.district || place.subregion,
    place.city,
    place.region,
    place.postalCode,
  ].filter(Boolean);
  return [...new Set(parts)].join(', ');
}

/**
 * Reverse geocodes { lat, lng } using Google Maps (if configured),
 * Expo native geocoder, or OpenStreetMap Nominatim as zero-key fallback.
 */
export async function reverseGeocodeCoordinates(lat, lng) {
  if (GOOGLE_MAPS_API_KEY) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&key=${GOOGLE_MAPS_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();
      const first = data?.results?.[0]?.formatted_address;
      if (first) return first;
    } catch {
      // Fall through to native / Nominatim
    }
  }

  try {
    const results = await Location.reverseGeocodeAsync({ latitude: lat, longitude: lng });
    const formatted = formatExpoPlacemark(results?.[0]);
    if (formatted) return formatted;
  } catch {
    // Fall through to Nominatim
  }

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=16`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'MediFindMobile/1.0',
        Accept: 'application/json',
      },
    });
    const data = await res.json();
    if (data?.display_name) {
      return data.display_name
        .split(',')
        .slice(0, 4)
        .map((s) => s.trim())
        .join(', ');
    }
  } catch {
    // Ignore network failures
  }

  return `GPS (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
}

/**
 * Requests foreground location permission, reads device GPS, and reverse-geocodes it.
 */
export async function getCurrentLocation() {
  const servicesEnabled = await Location.hasServicesEnabledAsync().catch(() => true);
  if (!servicesEnabled) {
    throw new Error('Device location services are disabled. Please enable GPS.');
  }

  const { status } = await Location.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    throw new Error('Location permission was denied. Enable GPS access in Settings or enter an address manually.');
  }

  const position = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });

  const lat = Number(position.coords.latitude.toFixed(6));
  const lng = Number(position.coords.longitude.toFixed(6));
  const address = await reverseGeocodeCoordinates(lat, lng);

  return { lat, lng, address };
}

/**
 * Forward-geocodes a typed address / neighborhood / city string into matching places.
 */
export async function searchAddress(query) {
  const trimmed = String(query || '').trim();
  if (!trimmed || trimmed.length < 2) return [];

  if (GOOGLE_MAPS_API_KEY) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        trimmed
      )}&key=${GOOGLE_MAPS_API_KEY}`;
      const res = await fetch(url);
      const data = await res.json();
      if (Array.isArray(data?.results) && data.results.length > 0) {
        return data.results.slice(0, 5).map((r) => ({
          address: r.formatted_address,
          lat: Number(r.geometry.location.lat.toFixed(6)),
          lng: Number(r.geometry.location.lng.toFixed(6)),
        }));
      }
    } catch {
      // Fallback to Nominatim
    }
  }

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=5&q=${encodeURIComponent(
      trimmed
    )}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'MediFindMobile/1.0',
        Accept: 'application/json',
      },
    });
    const data = await res.json();
    if (Array.isArray(data)) {
      return data.map((item) => ({
        address: item.display_name
          .split(',')
          .slice(0, 4)
          .map((s) => s.trim())
          .join(', '),
        lat: Number(parseFloat(item.lat).toFixed(6)),
        lng: Number(parseFloat(item.lon).toFixed(6)),
      }));
    }
  } catch {
    // Return empty on error
  }

  return [];
}
