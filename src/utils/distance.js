const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Computes great-circle distance in kilometers between two { lat, lng } coordinates.
 */
export function calculateDistanceKm(from, to) {
  if (!from || !to) return null;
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
 * Computes live travel distance (km) and ETA (minutes) from patient GPS to clinic.
 * Uses Google Maps DistanceMatrixService when loaded, falling back to Haversine.
 */
export function fetchLiveTravelEstimate(origin, destination) {
  if (!origin || !destination) {
    return Promise.resolve(null);
  }

  const haversineKm = calculateDistanceKm(origin, destination);
  const fallback = {
    distanceKm: haversineKm,
    travelMinutes: estimateHaversineTravelMinutes(haversineKm),
    source: 'haversine',
  };

  if (
    typeof window !== 'undefined' &&
    window.google?.maps?.DistanceMatrixService
  ) {
    return new Promise((resolve) => {
      try {
        const service = new window.google.maps.DistanceMatrixService();
        service.getDistanceMatrix(
          {
            origins: [origin],
            destinations: [destination],
            travelMode: window.google.maps.TravelMode.DRIVING,
          },
          (response, status) => {
            const element = response?.rows?.[0]?.elements?.[0];
            if (
              status === 'OK' &&
              element?.status === 'OK' &&
              element.duration?.value != null
            ) {
              const meters = element.distance?.value ?? haversineKm * 1000;
              resolve({
                distanceKm: meters / 1000,
                travelMinutes: Math.max(5, Math.ceil(element.duration.value / 60)),
                source: 'google_maps',
              });
            } else {
              resolve(fallback);
            }
          }
        );
      } catch {
        resolve(fallback);
      }
    });
  }

  return Promise.resolve(fallback);
}

/**
 * Builds an official Google Maps turn-by-turn directions URL.
 */
export function getGoogleMapsDirectionsUrl(destination, origin = null, travelMode = 'driving') {
  const params = new URLSearchParams({
    api: '1',
    destination: `${destination.lat},${destination.lng}`,
    travelmode: travelMode.toLowerCase(),
  });
  if (origin) {
    params.set('origin', `${origin.lat},${origin.lng}`);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Builds a no-key-required Google Maps embed iframe URL for a clinic coordinate.
 */
export function getGoogleMapsEmbedUrl(coordinates, zoom = 15) {
  return `https://maps.google.com/maps?q=${coordinates.lat},${coordinates.lng}&z=${zoom}&output=embed`;
}
