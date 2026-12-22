import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { GoogleMap, MarkerF, InfoWindowF } from '@react-google-maps/api';
import {
  Navigation,
  CalendarPlus,
  MapPin,
  LocateFixed,
  Loader2,
  Stethoscope,
} from 'lucide-react';
import { useGoogleMaps } from './GoogleMapsContext';
import MapsFallbackBanner from './MapsFallbackBanner';
import {
  DEFAULT_CITY_CENTER,
  getDoctorMarkerIconUrl,
  getUserMarkerIconUrl,
} from '../utils/googleMaps';
import { formatDistanceKm, getGoogleMapsEmbedUrl } from '../utils/distance';

const MAP_CONTAINER_STYLE = {
  width: '100%',
  height: '560px',
};

const STATUS_BADGE_STYLES = {
  available_now: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
  next_available: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
  off_duty: 'bg-slate-100 text-slate-600 ring-1 ring-slate-200',
};

const STATUS_DOT_COLORS = {
  available_now: 'bg-emerald-500',
  next_available: 'bg-amber-500',
  off_duty: 'bg-slate-400',
};

export default function DoctorsMapView({
  doctorsWithMeta,
  userLocation,
  isLocating,
  onRequestLocation,
  onBookDoctor,
  onGetDirections,
}) {
  const { isLoaded, isFallbackMode, isAuthError } = useGoogleMaps();
  const [selectedDoctorId, setSelectedDoctorId] = useState(
    doctorsWithMeta[0]?.doctor.id || null
  );
  const [mapInstance, setMapInstance] = useState(null);

  // Keep selectedDoctorId valid when filters change
  useEffect(() => {
    if (
      selectedDoctorId &&
      doctorsWithMeta.some((item) => item.doctor.id === selectedDoctorId)
    ) {
      return;
    }
    setSelectedDoctorId(doctorsWithMeta[0]?.doctor.id || null);
  }, [doctorsWithMeta, selectedDoctorId]);

  const selectedEntry = useMemo(
    () =>
      doctorsWithMeta.find((item) => item.doctor.id === selectedDoctorId) ||
      doctorsWithMeta[0] ||
      null,
    [doctorsWithMeta, selectedDoctorId]
  );

  // Fit map bounds to all visible doctors whenever filtered list changes
  useEffect(() => {
    if (!mapInstance || !window.google?.maps || doctorsWithMeta.length === 0) {
      return;
    }

    const bounds = new window.google.maps.LatLngBounds();
    doctorsWithMeta.forEach(({ doctor }) => {
      if (doctor.coordinates) {
        bounds.extend(doctor.coordinates);
      }
    });

    if (userLocation) {
      bounds.extend(userLocation);
    }

    if (doctorsWithMeta.length === 1 && !userLocation) {
      mapInstance.setCenter(doctorsWithMeta[0].doctor.coordinates);
      mapInstance.setZoom(14);
    } else {
      mapInstance.fitBounds(bounds, 56);
    }
  }, [mapInstance, doctorsWithMeta, userLocation]);

  const handleMapLoad = useCallback((map) => {
    setMapInstance(map);
  }, []);

  return (
    <div className="space-y-4">
      {/* Map Legend & Quick Location Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-slate-700">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-emerald-500 ring-2 ring-emerald-200" />
            Available Now
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-amber-500 ring-2 ring-amber-200" />
            Available Later
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded-full bg-slate-500 ring-2 ring-slate-200" />
            Off Duty / Booked
          </span>
          {userLocation && (
            <span className="inline-flex items-center gap-1.5 text-[#0284c7] font-semibold">
              <span className="h-3 w-3 rounded-full bg-[#0284c7] ring-2 ring-sky-200" />
              Your Location
            </span>
          )}
        </div>

        {!userLocation && (
          <button
            type="button"
            onClick={onRequestLocation}
            disabled={isLocating}
            className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0284c7] transition hover:bg-sky-100 disabled:opacity-60 cursor-pointer"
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

      {/* Interactive Google Map OR Graceful Embed Fallback */}
      {isFallbackMode ? (
        <div className="space-y-4">
          <MapsFallbackBanner isAuthError={isAuthError} />

          <div className="grid gap-4 lg:grid-cols-12">
            {/* Clinic Selector List */}
            <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1 lg:col-span-5">
              {doctorsWithMeta.map(({ doctor, availability, distanceKm }) => {
                const isSelected = selectedEntry?.doctor.id === doctor.id;
                const dotColor =
                  STATUS_DOT_COLORS[availability.status] || STATUS_DOT_COLORS.off_duty;
                const distanceText = formatDistanceKm(distanceKm);

                return (
                  <div
                    key={doctor.id}
                    onClick={() => setSelectedDoctorId(doctor.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setSelectedDoctorId(doctor.id);
                      }
                    }}
                    className={`rounded-2xl border p-3.5 transition cursor-pointer ${
                      isSelected
                        ? 'border-[#0d9488] bg-teal-50/50 shadow-sm ring-1 ring-[#0d9488]/30'
                        : 'border-slate-200 bg-white hover:border-teal-300'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dotColor}`} />
                          <h3 className="truncate text-sm font-bold text-slate-900">
                            {doctor.name}
                          </h3>
                        </div>
                        <p className="mt-0.5 text-xs font-semibold text-[#0d9488]">
                          {doctor.specialty}
                        </p>
                      </div>
                      {distanceText && (
                        <span className="shrink-0 rounded-full bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-[#0284c7]">
                          {distanceText}
                        </span>
                      )}
                    </div>

                    <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-600">
                      <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                      <span className="truncate">{doctor.address}</span>
                    </p>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          STATUS_BADGE_STYLES[availability.status]
                        }`}
                      >
                        {availability.badgeText}
                      </span>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onGetDirections(doctor);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-sky-300 hover:text-[#0284c7] cursor-pointer"
                        >
                          <Navigation className="h-3 w-3" />
                          Directions
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onBookDoctor(doctor);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#0d9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-teal-700 cursor-pointer"
                        >
                          <CalendarPlus className="h-3 w-3" />
                          Book Slot
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Interactive Embedded Clinic Map */}
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-7">
              {selectedEntry ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-4 py-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {selectedEntry.doctor.clinic}
                      </p>
                      <p className="text-xs text-slate-600">{selectedEntry.doctor.address}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onGetDirections(selectedEntry.doctor)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-semibold text-[#0284c7] hover:bg-sky-100 cursor-pointer"
                      >
                        <Navigation className="h-3.5 w-3.5" />
                        Get Directions
                      </button>
                      <button
                        type="button"
                        onClick={() => onBookDoctor(selectedEntry.doctor)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0d9488] px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                      >
                        <CalendarPlus className="h-3.5 w-3.5" />
                        Book Slot
                      </button>
                    </div>
                  </div>
                  <iframe
                    title={`Map for ${selectedEntry.doctor.clinic}`}
                    src={getGoogleMapsEmbedUrl(selectedEntry.doctor.coordinates, 15)}
                    className="h-[460px] w-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : !isLoaded ? (
        <div className="flex h-[520px] items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm font-medium text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0d9488]" />
          Loading interactive Google Map...
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <GoogleMap
            mapContainerStyle={MAP_CONTAINER_STYLE}
            center={DEFAULT_CITY_CENTER}
            zoom={13}
            onLoad={handleMapLoad}
            onClick={() => setSelectedDoctorId(null)}
            options={{
              streetViewControl: false,
              mapTypeControl: false,
              fullscreenControl: true,
            }}
          >
            {/* User's Current Location Pin */}
            {userLocation && (
              <MarkerF
                position={userLocation}
                icon={{
                  url: getUserMarkerIconUrl(),
                }}
                title="Your Current Location"
                zIndex={999}
              />
            )}

            {/* Doctor Clinic Markers */}
            {doctorsWithMeta.map(({ doctor, availability }) => {
              const isSelected = selectedDoctorId === doctor.id;
              return (
                <MarkerF
                  key={doctor.id}
                  position={doctor.coordinates}
                  onClick={() => setSelectedDoctorId(doctor.id)}
                  icon={{
                    url: getDoctorMarkerIconUrl(availability.status, isSelected),
                  }}
                  title={`${doctor.name} (${doctor.specialty})`}
                  zIndex={isSelected ? 500 : 100}
                />
              );
            })}

            {/* InfoWindow for Active Pin */}
            {selectedDoctorId && selectedEntry && (
              <InfoWindowF
                position={selectedEntry.doctor.coordinates}
                onCloseClick={() => setSelectedDoctorId(null)}
              >
                <div className="min-w-[230px] max-w-[260px] p-1 font-sans">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        STATUS_BADGE_STYLES[selectedEntry.availability.status]
                      }`}
                    >
                      {selectedEntry.availability.badgeText}
                    </span>
                    {selectedEntry.distanceKm != null && (
                      <span className="text-[11px] font-bold text-[#0284c7]">
                        {formatDistanceKm(selectedEntry.distanceKm)} away
                      </span>
                    )}
                  </div>

                  <h3 className="mt-2 text-sm font-bold text-slate-900">
                    {selectedEntry.doctor.name}
                  </h3>
                  <p className="flex items-center gap-1 text-xs font-semibold text-[#0d9488]">
                    <Stethoscope className="h-3 w-3" />
                    {selectedEntry.doctor.specialty}
                  </p>

                  <p className="mt-1.5 text-xs font-medium text-slate-700">
                    {selectedEntry.doctor.clinic}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {selectedEntry.doctor.address}
                  </p>

                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onGetDirections(selectedEntry.doctor)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-xs font-semibold text-[#0284c7] hover:bg-sky-100 cursor-pointer"
                    >
                      <Navigation className="h-3.5 w-3.5" />
                      Get Directions
                    </button>
                    <button
                      type="button"
                      onClick={() => onBookDoctor(selectedEntry.doctor)}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0d9488] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-teal-700 cursor-pointer"
                    >
                      <CalendarPlus className="h-3.5 w-3.5" />
                      Book Slot
                    </button>
                  </div>
                </div>
              </InfoWindowF>
            )}
          </GoogleMap>
        </div>
      )}
    </div>
  );
}
