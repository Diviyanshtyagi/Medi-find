import React, { useState, useEffect } from 'react';
import { GoogleMap, MarkerF, DirectionsRenderer } from '@react-google-maps/api';
import {
  MapPin,
  Navigation,
  Car,
  Footprints,
  TrainFront,
  LocateFixed,
  ExternalLink,
  Clock,
  Route,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import { useGoogleMaps } from './GoogleMapsContext';
import MapsFallbackBanner from './MapsFallbackBanner';
import {
  formatDistanceKm,
  getGoogleMapsDirectionsUrl,
  getGoogleMapsEmbedUrl,
} from '../utils/distance';
import { getDoctorMarkerIconUrl, getUserMarkerIconUrl } from '../utils/googleMaps';

const MODAL_MAP_STYLE = {
  width: '100%',
  height: '290px',
};

const TRAVEL_MODES = [
  { id: 'DRIVING', label: 'Driving', icon: Car },
  { id: 'WALKING', label: 'Walking', icon: Footprints },
  { id: 'TRANSIT', label: 'Transit', icon: TrainFront },
];

export default function LocationDirectionsPanel({
  doctor,
  availabilityStatus,
  distanceKm,
  userLocation,
  isLocating,
  locationError,
  onRequestLocation,
}) {
  const { isLoaded, isFallbackMode, isAuthError } = useGoogleMaps();
  const [travelMode, setTravelMode] = useState('DRIVING');
  const [directionsResult, setDirectionsResult] = useState(null);
  const [routeSummary, setRouteSummary] = useState(null);
  const [isRouting, setIsRouting] = useState(false);
  const [routeError, setRouteError] = useState('');
  const [pendingRouteAfterLocate, setPendingRouteAfterLocate] = useState(false);

  const computeRoute = (originCoords, mode) => {
    if (!isLoaded || !window.google?.maps || !originCoords) return;

    setIsRouting(true);
    setRouteError('');

    const service = new window.google.maps.DirectionsService();
    service.route(
      {
        origin: originCoords,
        destination: doctor.coordinates,
        travelMode: window.google.maps.TravelMode[mode],
      },
      (result, status) => {
        setIsRouting(false);
        if (status === 'OK' && result) {
          setDirectionsResult(result);
          const leg = result.routes?.[0]?.legs?.[0];
          if (leg) {
            setRouteSummary({
              duration: leg.duration?.text || '',
              distance: leg.distance?.text || '',
            });
          }
        } else {
          setDirectionsResult(null);
          setRouteSummary(null);
          setRouteError(
            status === 'ZERO_RESULTS'
              ? `No ${mode.toLowerCase()} route found between your location and this clinic. Try another travel mode or open Google Maps.`
              : 'Could not calculate route in-app. You can launch turn-by-turn navigation directly in Google Maps below.'
          );
        }
      }
    );
  };

  // If user clicked "Show Route" before granting geolocation, auto-compute once coordinates arrive
  useEffect(() => {
    if (pendingRouteAfterLocate && userLocation && isLoaded) {
      setPendingRouteAfterLocate(false);
      computeRoute(userLocation, travelMode);
    }
  }, [pendingRouteAfterLocate, userLocation, isLoaded]);

  // Recompute automatically when travel mode changes if a route was already shown
  const handleTravelModeChange = (newMode) => {
    setTravelMode(newMode);
    if (directionsResult && userLocation && isLoaded) {
      computeRoute(userLocation, newMode);
    }
  };

  const handleShowRouteClick = () => {
    if (!userLocation) {
      setPendingRouteAfterLocate(true);
      onRequestLocation();
      return;
    }
    computeRoute(userLocation, travelMode);
  };

  const externalMapsUrl = getGoogleMapsDirectionsUrl(
    doctor.coordinates,
    userLocation,
    travelMode
  );
  const straightLineDistance = formatDistanceKm(distanceKm);

  return (
    <div className="space-y-4">
      {/* Clinic Address Card */}
      <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-sm font-bold text-slate-900">{doctor.clinic}</p>
          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-600 sm:text-sm">
            <MapPin className="h-4 w-4 shrink-0 text-[#0d9488]" />
            <span>{doctor.address}</span>
          </p>
          {doctor.location && (
            <p className="mt-0.5 pl-5.5 text-xs text-slate-500">{doctor.location}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {straightLineDistance ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-xs font-bold text-[#0284c7] ring-1 ring-sky-200">
              <Navigation className="h-3.5 w-3.5" />
              {straightLineDistance} away
            </span>
          ) : (
            <button
              type="button"
              onClick={onRequestLocation}
              disabled={isLocating}
              className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0284c7] hover:bg-sky-50 cursor-pointer"
            >
              {isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>{isLocating ? 'Locating...' : 'Use My Location'}</span>
            </button>
          )}
        </div>
      </div>

      {locationError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{locationError}</span>
        </div>
      )}

      {/* Travel Mode & Route Controls */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl bg-slate-100 p-1">
          {TRAVEL_MODES.map((mode) => {
            const Icon = mode.icon;
            const isSelected = travelMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => handleTravelModeChange(mode.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  isSelected
                    ? 'bg-white text-[#0d9488] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isFallbackMode && (
            <button
              type="button"
              onClick={handleShowRouteClick}
              disabled={isRouting || isLocating || !isLoaded}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0284c7] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-sky-700 disabled:opacity-60 sm:flex-initial cursor-pointer"
            >
              {isRouting || isLocating ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Route className="h-3.5 w-3.5" />
              )}
              <span>{isRouting ? 'Finding Route...' : 'Show Route'}</span>
            </button>
          )}

          <a
            href={externalMapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700 sm:flex-initial"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Open in Google Maps</span>
          </a>
        </div>
      </div>

      {/* Estimated Travel Time & Distance Banner */}
      {routeSummary && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-200 bg-emerald-50/80 px-4 py-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2 font-semibold text-emerald-900">
            <Clock className="h-4 w-4 text-emerald-600" />
            <span>
              Estimated {travelMode.toLowerCase()} time:{' '}
              <strong className="text-emerald-700">{routeSummary.duration}</strong>
            </span>
          </div>
          <span className="font-semibold text-emerald-800">
            Route distance: {routeSummary.distance}
          </span>
        </div>
      )}

      {routeError && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{routeError}</span>
        </div>
      )}

      {/* Embedded Map (Full JS API or Fallback Iframe) */}
      {isFallbackMode ? (
        <div className="space-y-3">
          <MapsFallbackBanner isAuthError={isAuthError} compact />
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            <iframe
              title={`Clinic location for ${doctor.name}`}
              src={getGoogleMapsEmbedUrl(doctor.coordinates, 15)}
              className="h-[280px] w-full border-0"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      ) : !isLoaded ? (
        <div className="flex h-[290px] items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0d9488]" />
          Loading clinic map...
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200">
          <GoogleMap
            mapContainerStyle={MODAL_MAP_STYLE}
            center={doctor.coordinates}
            zoom={15}
            options={{
              streetViewControl: false,
              mapTypeControl: false,
            }}
          >
            {!directionsResult && (
              <MarkerF
                position={doctor.coordinates}
                icon={{
                  url: getDoctorMarkerIconUrl(availabilityStatus, true),
                }}
                title={doctor.clinic}
              />
            )}

            {!directionsResult && userLocation && (
              <MarkerF
                position={userLocation}
                icon={{
                  url: getUserMarkerIconUrl(),
                }}
                title="Your Location"
              />
            )}

            {directionsResult && (
              <DirectionsRenderer
                directions={directionsResult}
                options={{
                  polylineOptions: {
                    strokeColor: '#0284c7',
                    strokeWeight: 5,
                  },
                }}
              />
            )}
          </GoogleMap>
        </div>
      )}
    </div>
  );
}
