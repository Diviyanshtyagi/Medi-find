import { Linking, Platform } from 'react-native';

const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two { lat, lng } coordinates.
 */
export function calculateDistanceKm(from, to) {
  if (
    !from ||
    !to ||
    typeof from.lat !== 'number' ||
    typeof from.lng !== 'number' ||
    typeof to.lat !== 'number' ||
    typeof to.lng !== 'number'
  ) {
    return null;
  }
  const dLat = toRad(to.lat - from.lat);
  const dLng = toRad(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(from.lat)) *
      Math.cos(toRad(to.lat)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_KM * c;
}

export function formatDistanceKm(distanceKm) {
  if (distanceKm == null || Number.isNaN(distanceKm)) return null;
  if (distanceKm < 1) {
    return `${distanceKm.toFixed(2)} km`;
  }
  if (distanceKm < 100) {
    return `${distanceKm.toFixed(1)} km`;
  }
  return `${Math.round(distanceKm)} km`;
}

/**
 * Estimates city driving/travel minutes from Haversine distance
 * assuming ~25 km/h average city speed + 5 min buffer (minimum 5 mins).
 */
export function estimateHaversineTravelMinutes(distanceKm) {
  if (distanceKm == null || Number.isNaN(distanceKm)) return null;
  return Math.max(5, Math.round((distanceKm / 25) * 60) + 5);
}

/**
 * Computes travel distance (km) and ETA (minutes) between patient GPS and clinic.
 */
export function getTravelEstimate(origin, destination) {
  const distanceKm = calculateDistanceKm(origin, destination);
  if (distanceKm == null) return null;
  return {
    distanceKm,
    travelMinutes: estimateHaversineTravelMinutes(distanceKm),
    source: 'haversine',
  };
}

/**
 * Opens native Google Maps / Apple Maps turn-by-turn navigation for a clinic.
 */
export async function openDirectionsToClinic(destination, clinicLabel = 'Clinic', origin = null) {
  if (!destination?.lat || !destination?.lng) {
    const query = encodeURIComponent(clinicLabel);
    const fallbackUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    return Linking.openURL(fallbackUrl);
  }

  const dest = `${destination.lat},${destination.lng}`;
  const googleParams = [`api=1`, `destination=${dest}`, `travelmode=driving`];
  if (origin?.lat != null && origin?.lng != null) {
    googleParams.push(`origin=${origin.lat},${origin.lng}`);
  }
  const googleUrl = `https://www.google.com/maps/dir/?${googleParams.join('&')}`;

  if (Platform.OS === 'ios') {
    const canOpenGoogle = await Linking.canOpenURL('comgooglemaps://').catch(() => false);
    if (canOpenGoogle) {
      return Linking.openURL(`comgooglemaps://?daddr=${dest}&directionsmode=driving`);
    }
    return Linking.openURL(`http://maps.apple.com/?daddr=${dest}&dirflg=d`);
  }

  return Linking.openURL(googleUrl);
}
