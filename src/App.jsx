import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { SearchX, ShieldCheck, PhoneCall } from 'lucide-react';
import Header from './components/Header';
import SearchHero from './components/SearchHero';
import FilterBar from './components/FilterBar';
import DoctorCard from './components/DoctorCard';
import DoctorsMapView from './components/DoctorsMapView';
import DoctorBookingModal from './components/DoctorBookingModal';
import WalkInQueueModal from './components/WalkInQueueModal';
import AppointmentsDrawer from './components/AppointmentsDrawer';
import AuthLandingGate from './components/AuthLandingGate';
import DoctorDashboard from './components/DoctorDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import ReceptionDisplay from './components/ReceptionDisplay';
import LocationPickerModal from './components/LocationPickerModal';
import { GoogleMapsProvider } from './components/GoogleMapsContext';
import { DoctorsProvider, useDoctors } from './context/DoctorsContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppointmentsProvider, useAppointments } from './context/AppointmentsContext';
import { SPECIALTIES, resolveSymptomQuery } from './data/symptomMap';
import { getDoctorAvailabilitySummary, timeToMinutes } from './utils/availability';
import { getActivePatientTrackers } from './utils/queue';
import { calculateDistanceKm, fetchLiveTravelEstimate } from './utils/distance';
import { getCurrentLocation, formatShortAddressLabel } from './utils/locationHelper';

function MediFindContent() {
  const { doctors, loadingDoctors, refreshDoctors } = useDoctors();
  const { currentUser, authLoading, updateUserLocation, signOut } = useAuth();
  const {
    appointments: bookedAppointments,
    clinicQueues,
    addAppointment,
    refreshAppointments,
  } = useAppointments();

  const [searchQuery, setSearchQuery] = useState('');
  const [availabilityFilter, setAvailabilityFilter] = useState('all'); // 'all' | 'now' | 'today'
  const [selectedDate, setSelectedDate] = useState('');
  const [selectedSpecialty, setSelectedSpecialty] = useState('All Specialties');
  const [sortBy, setSortBy] = useState('earliest');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'

  // Patient Geolocation & Travel Estimate state
  const [userLocation, setUserLocation] = useState(null);
  const [userLocationAddress, setUserLocationAddress] = useState('');
  const [userLocationLabel, setUserLocationLabel] = useState('');
  const [isLocating, setIsLocating] = useState(false);
  const [locationError, setLocationError] = useState('');
  const [isLocationPickerOpen, setIsLocationPickerOpen] = useState(false);
  const [travelEstimatesByDoctorId, setTravelEstimatesByDoctorId] = useState({});
  const autoLocationAttemptedRef = useRef(false);

  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Modal & Drawer state (Patient only)
  const [modalState, setModalState] = useState(null);
  const [walkInDoctor, setWalkInDoctor] = useState(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  // Keep live time updated every 30s
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 30000);
    return () => clearInterval(timer);
  }, []);

  // Re-sync appointments & restore saved patient location whenever session/user changes
  useEffect(() => {
    refreshAppointments();

    if (currentUser?.role !== 'patient') {
      setUserLocation(null);
      setUserLocationAddress('');
      setUserLocationLabel('');
      setLocationError('');
      return;
    }

    try {
      const savedRaw = localStorage.getItem(`medifind_active_location_${currentUser.id}`);
      if (savedRaw) {
        const parsed = JSON.parse(savedRaw);
        if (parsed?.coordinates?.lat != null && parsed?.coordinates?.lng != null) {
          setUserLocation(parsed.coordinates);
          setUserLocationAddress(parsed.address || '');
          setUserLocationLabel(
            parsed.shortLabel || formatShortAddressLabel(parsed)
          );
          return;
        }
      }
    } catch {
      // Ignore storage parse errors
    }

    const userLoc = currentUser.location;
    if (userLoc?.coordinates?.lat != null && userLoc?.coordinates?.lng != null) {
      setUserLocation(userLoc.coordinates);
      setUserLocationAddress(userLoc.address || '');
      setUserLocationLabel(formatShortAddressLabel(userLoc));
    } else {
      setUserLocation(null);
      setUserLocationAddress(userLoc?.address || '');
      setUserLocationLabel(userLoc?.address ? formatShortAddressLabel(userLoc) : '');
    }
  }, [currentUser?.id, currentUser?.role, currentUser?.location, refreshAppointments]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toastMessage) return;
    const t = setTimeout(() => setToastMessage(''), 3500);
    return () => clearTimeout(t);
  }, [toastMessage]);

  const upcomingPatientCount = useMemo(() => {
    if (currentUser?.role !== 'patient') return 0;
    return bookedAppointments.filter(
      (appt) =>
        appt.patientId === currentUser.id &&
        (appt.status || 'upcoming') === 'upcoming'
    ).length;
  }, [bookedAppointments, currentUser]);

  const activePatientTrackers = useMemo(
    () =>
      getActivePatientTrackers(
        currentUser,
        bookedAppointments,
        doctors,
        currentTime,
        clinicQueues
      ),
    [currentUser, bookedAppointments, doctors, currentTime, clinicQueues]
  );

  const handleSavePatientLocation = useCallback(
    async ({ address = '', shortLabel = '', coordinates }) => {
      if (!coordinates || coordinates.lat == null || coordinates.lng == null) {
        return;
      }
      const cleanCoords = {
        lat: Number(coordinates.lat),
        lng: Number(coordinates.lng),
      };
      const resolvedLabel =
        shortLabel || formatShortAddressLabel({ address, coordinates: cleanCoords });

      setUserLocation(cleanCoords);
      setUserLocationAddress(address);
      setUserLocationLabel(resolvedLabel);
      setLocationError('');

      if (currentUser?.role === 'patient') {
        try {
          await updateUserLocation({
            address,
            shortLabel: resolvedLabel,
            coordinates: cleanCoords,
          });
        } catch {
          // Even if offline, keep local active state saved
          try {
            localStorage.setItem(
              `medifind_active_location_${currentUser.id}`,
              JSON.stringify({
                address,
                shortLabel: resolvedLabel,
                coordinates: cleanCoords,
              })
            );
          } catch {
            // Ignore storage errors
          }
        }
      }
    },
    [currentUser?.id, currentUser?.role, updateUserLocation]
  );

  const requestUserLocation = useCallback(
    async ({ silent = false } = {}) => {
      setIsLocating(true);
      setLocationError('');
      try {
        const detected = await getCurrentLocation();
        await handleSavePatientLocation({
          address: detected.address,
          shortLabel: detected.shortLabel,
          coordinates: { lat: detected.lat, lng: detected.lng },
        });
        if (!silent) {
          setToastMessage(
            `Location updated: ${detected.shortLabel || detected.address}`
          );
        }
      } catch (err) {
        if (!silent || err.message?.includes('denied')) {
          setLocationError(
            err.message || 'Unable to retrieve your current location right now.'
          );
        }
      } finally {
        setIsLocating(false);
      }
    },
    [handleSavePatientLocation]
  );

  // Automatically track GPS periodically (every 2 min) while patient has an active queue/appointment today
  useEffect(() => {
    if (currentUser?.role !== 'patient' || activePatientTrackers.length === 0) {
      autoLocationAttemptedRef.current = false;
      return;
    }

    if (!autoLocationAttemptedRef.current) {
      autoLocationAttemptedRef.current = true;
      requestUserLocation({ silent: true });
    }

    const interval = setInterval(() => {
      requestUserLocation({ silent: true });
    }, 120000);

    return () => clearInterval(interval);
  }, [currentUser?.role, activePatientTrackers.length, requestUserLocation]);

  // Compute live travel time (Google DistanceMatrix if configured, else Haversine)
  useEffect(() => {
    if (!userLocation || activePatientTrackers.length === 0) {
      setTravelEstimatesByDoctorId({});
      return;
    }

    let cancelled = false;
    const uniqueDoctors = new Map();
    for (const tracker of activePatientTrackers) {
      const doc = tracker.doctor;
      if (doc?.id && doc.coordinates && !uniqueDoctors.has(doc.id)) {
        uniqueDoctors.set(doc.id, doc);
      }
    }

    Promise.all(
      Array.from(uniqueDoctors.entries()).map(async ([docId, doc]) => {
        const estimate = await fetchLiveTravelEstimate(userLocation, doc.coordinates);
        return [docId, estimate];
      })
    ).then((entries) => {
      if (cancelled) return;
      const next = {};
      for (const [docId, estimate] of entries) {
        if (estimate) next[docId] = estimate;
      }
      setTravelEstimatesByDoctorId(next);
    });

    return () => {
      cancelled = true;
    };
  }, [userLocation, activePatientTrackers]);

  const enrichedPatientTrackers = useMemo(() => {
    const nowMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();

    return activePatientTrackers.map((tracker) => {
      const docId = tracker.doctor?.id || tracker.appointment.doctorId;
      const travelEstimate = travelEstimatesByDoctorId[docId] || null;
      const appt = tracker.appointment;

      let effectiveWaitMinutes = tracker.estimatedWaitMinutes;
      if (!appt.isWalkIn && appt.time) {
        const minsUntilSlot = Math.max(0, timeToMinutes(appt.time) - nowMinutes);
        if (tracker.queueStatus !== 'checked-in' && tracker.queueStatus !== 'in-consultation') {
          effectiveWaitMinutes = Math.max(tracker.estimatedWaitMinutes, minsUntilSlot);
        }
      }

      const isActiveWaiting =
        !tracker.isTurn &&
        tracker.queueStatus !== 'completed' &&
        tracker.queueStatus !== 'no-show' &&
        appt.status !== 'cancelled';

      const isTimeToLeave =
        Boolean(
          isActiveWaiting &&
            travelEstimate?.travelMinutes != null &&
            effectiveWaitMinutes <= travelEstimate.travelMinutes + 5
        );

      return {
        ...tracker,
        travelEstimate,
        effectiveWaitMinutes,
        isTimeToLeave,
      };
    });
  }, [activePatientTrackers, travelEstimatesByDoctorId, currentTime]);

  const activeDoctorProfile = useMemo(() => {
    if (currentUser?.role !== 'doctor') return null;
    return doctors.find((d) => d.id === currentUser.doctorId) || null;
  }, [currentUser, doctors]);

  const symptomResolution = useMemo(
    () => resolveSymptomQuery(searchQuery),
    [searchQuery]
  );

  // Only enrich directory data when signed in as a Patient
  const enrichedDoctors = useMemo(() => {
    if (currentUser?.role !== 'patient') return [];
    return doctors.map((doctor) => ({
      doctor,
      availability: getDoctorAvailabilitySummary(
        doctor,
        bookedAppointments,
        selectedDate,
        currentTime
      ),
      distanceKm: userLocation
        ? calculateDistanceKm(userLocation, doctor.coordinates)
        : null,
    }));
  }, [currentUser?.role, doctors, bookedAppointments, selectedDate, currentTime, userLocation]);

  const availableNowCount = useMemo(
    () => enrichedDoctors.filter((item) => item.availability.isAvailableNow).length,
    [enrichedDoctors]
  );

  const filteredAndSorted = useMemo(() => {
    if (currentUser?.role !== 'patient') return [];
    const q = searchQuery.trim().toLowerCase();
    const matchedSpecialties = new Set(symptomResolution.matchedSpecialties);

    const filtered = enrichedDoctors.filter(({ doctor, availability }) => {
      if (q) {
        const matchesName = doctor.name.toLowerCase().includes(q);
        const matchesSpecialty = doctor.specialty.toLowerCase().includes(q);
        const matchesClinic = doctor.clinic.toLowerCase().includes(q);
        const matchesSymptomTag = doctor.treatedSymptoms.some((s) =>
          s.toLowerCase().includes(q)
        );
        const matchesMappedSpecialty = matchedSpecialties.has(doctor.specialty);

        if (
          !matchesName &&
          !matchesSpecialty &&
          !matchesClinic &&
          !matchesSymptomTag &&
          !matchesMappedSpecialty
        ) {
          return false;
        }
      }

      if (
        selectedSpecialty !== 'All Specialties' &&
        doctor.specialty !== selectedSpecialty
      ) {
        return false;
      }

      if (selectedDate) {
        if (!availability.isAvailableOnSelectedDate) return false;
      } else if (availabilityFilter === 'now') {
        if (!availability.isAvailableNow) return false;
      } else if (availabilityFilter === 'today') {
        if (!availability.isAvailableToday) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'earliest') {
        const diff =
          a.availability.earliestMinutesFromNow - b.availability.earliestMinutesFromNow;
        if (diff !== 0) return diff;
        return b.doctor.rating - a.doctor.rating;
      }
      if (sortBy === 'nearest') {
        if (a.distanceKm != null && b.distanceKm != null) {
          return a.distanceKm - b.distanceKm;
        }
        return a.availability.earliestMinutesFromNow - b.availability.earliestMinutesFromNow;
      }
      if (sortBy === 'rating') {
        return b.doctor.rating - a.doctor.rating || b.doctor.reviewCount - a.doctor.reviewCount;
      }
      if (sortBy === 'experience') {
        return b.doctor.experience - a.doctor.experience;
      }
      if (sortBy === 'fee') {
        return a.doctor.fee - b.doctor.fee;
      }
      return 0;
    });

    return filtered;
  }, [
    currentUser?.role,
    enrichedDoctors,
    searchQuery,
    symptomResolution,
    selectedSpecialty,
    selectedDate,
    availabilityFilter,
    sortBy,
  ]);

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    availabilityFilter !== 'all' ||
    selectedDate !== '' ||
    selectedSpecialty !== 'All Specialties' ||
    sortBy !== 'earliest';

  const handleResetFilters = () => {
    setSearchQuery('');
    setAvailabilityFilter('all');
    setSelectedDate('');
    setSelectedSpecialty('All Specialties');
    setSortBy('earliest');
  };

  const handleSelectSuggestion = (item) => {
    if (item.type === 'specialty') {
      setSelectedSpecialty(item.value);
      setSearchQuery('');
    } else {
      setSearchQuery(item.value);
      setSelectedSpecialty('All Specialties');
    }
  };

  const clearUserLocation = () => {
    setUserLocation(null);
    setUserLocationAddress('');
    setUserLocationLabel('');
    setLocationError('');
    if (currentUser?.id) {
      try {
        localStorage.removeItem(`medifind_active_location_${currentUser.id}`);
      } catch {
        // Ignore storage errors
      }
    }
    if (sortBy === 'nearest') {
      setSortBy('earliest');
    }
  };

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort);
    if (nextSort === 'nearest' && !userLocation) {
      requestUserLocation();
    }
  };

  const handleOpenDoctorModal = (
    doctor,
    initialDateKey = '',
    initialTime = '',
    initialTab = 'booking'
  ) => {
    setModalState({
      doctor,
      initialTab,
      initialDateKey: initialDateKey || selectedDate,
      initialTime,
    });
  };

  const handleConfirmBooking = async (newAppt) => {
    return addAppointment(newAppt);
  };

  const handleSignOut = () => {
    setModalState(null);
    setWalkInDoctor(null);
    setIsDrawerOpen(false);
    handleResetFilters();
    setViewMode('list');
    signOut();
    setToastMessage('Signed out safely.');
  };

  const specialtyOptions = useMemo(() => {
    const set = new Set(SPECIALTIES);
    for (const d of doctors) {
      if (d.specialty) set.add(d.specialty);
    }
    return Array.from(set);
  }, [doctors]);

  const activeModalEntry = modalState
    ? enrichedDoctors.find((e) => e.doctor.id === modalState.doctor.id)
    : null;

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f8fafc] text-slate-600">
        <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
          <span className="h-3 w-3 rounded-full bg-[#0d9488] animate-ping" />
          <span className="text-sm font-semibold">Restoring MediFind session...</span>
        </div>
      </div>
    );
  }

  // Unauthenticated Gate: do not render directory, search, filters, map, or dashboard
  if (!currentUser) {
    return (
      <>
        <AuthLandingGate
          onAuthSuccess={(user) => {
            setToastMessage(
              user.role === 'hospital'
                ? `Welcome, ${user.clinicName} Reception Display ready.`
                : user.role === 'doctor'
                  ? `Welcome, ${user.name} — Doctor Dashboard ready.`
                  : `Signed in as ${user.name}.`
            );
          }}
        />
        {toastMessage && (
          <div className="fixed right-4 bottom-4 z-[70] rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg sm:text-sm">
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  // Strict Role-Protected Hospital / Clinic Reception TV Display
  if (currentUser.role === 'hospital') {
    return (
      <ProtectedRoute role="hospital">
        <ReceptionDisplay
          hospitalUser={currentUser}
          onSignOut={handleSignOut}
        />
        {toastMessage && (
          <div className="fixed right-4 bottom-16 z-[70] rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg sm:text-sm">
            {toastMessage}
          </div>
        )}
      </ProtectedRoute>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc] text-slate-900">
      <Header
        currentUser={currentUser}
        appointmentCount={upcomingPatientCount}
        activeTrackers={enrichedPatientTrackers}
        userLocation={userLocation}
        userLocationLabel={userLocationLabel}
        isLocating={isLocating}
        locationError={locationError}
        onRequestLocation={() => requestUserLocation({ silent: false })}
        onOpenLocationPicker={() => setIsLocationPickerOpen(true)}
        onOpenAppointments={() => setIsDrawerOpen(true)}
        onGetDirectionsFromQueue={(doc) => handleOpenDoctorModal(doc, '', '', 'directions')}
        onNotify={setToastMessage}
        onSignOut={handleSignOut}
        currentTime={currentTime}
      />

      {/* Strict Role-Protected Doctor View */}
      <ProtectedRoute role="doctor">
        <main className="flex-1">
          {activeDoctorProfile ? (
            <DoctorDashboard
              doctor={activeDoctorProfile}
              currentTime={currentTime}
              onNotify={setToastMessage}
            />
          ) : (
            <div className="mx-auto my-12 max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-xs">
              <p className="text-sm font-semibold text-slate-700">
                {loadingDoctors ? 'Loading Doctor Dashboard...' : 'Unable to load doctor profile.'}
              </p>
              {!loadingDoctors && (
                <button
                  type="button"
                  onClick={refreshDoctors}
                  className="mt-3 rounded-xl bg-[#0d9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0f766e]"
                >
                  Retry
                </button>
              )}
            </div>
          )}
        </main>
      </ProtectedRoute>

      {/* Strict Role-Protected Patient View */}
      <ProtectedRoute role="patient">
        <SearchHero
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          symptomResolution={symptomResolution}
          doctors={doctors}
          onSelectSuggestion={handleSelectSuggestion}
        />

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 lg:px-8">
          <FilterBar
            availabilityFilter={availabilityFilter}
            onAvailabilityChange={setAvailabilityFilter}
            selectedDate={selectedDate}
            onDateChange={setSelectedDate}
            selectedSpecialty={selectedSpecialty}
            onSpecialtyChange={setSelectedSpecialty}
            specialtyOptions={specialtyOptions}
            sortBy={sortBy}
            onSortChange={handleSortChange}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            userLocation={userLocation}
            isLocating={isLocating}
            locationError={locationError}
            onRequestLocation={requestUserLocation}
            onClearLocation={clearUserLocation}
            totalCount={filteredAndSorted.length}
            availableNowCount={availableNowCount}
            hasActiveFilters={hasActiveFilters}
            onResetFilters={handleResetFilters}
          />

          {filteredAndSorted.length > 0 ? (
            viewMode === 'map' ? (
              <DoctorsMapView
                doctorsWithMeta={filteredAndSorted}
                userLocation={userLocation}
                isLocating={isLocating}
                onRequestLocation={requestUserLocation}
                onBookDoctor={(doc) => handleOpenDoctorModal(doc, '', '', 'booking')}
                onGetDirections={(doc) => handleOpenDoctorModal(doc, '', '', 'directions')}
              />
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredAndSorted.map(({ doctor, availability, distanceKm }) => (
                  <DoctorCard
                    key={doctor.id}
                    doctor={doctor}
                    availability={availability}
                    distanceKm={distanceKm}
                    searchQuery={searchQuery}
                    onSelectDoctor={(doc) => handleOpenDoctorModal(doc, '', '', 'booking')}
                    onQuickBookSlot={(doc, dateKey, time) =>
                      handleOpenDoctorModal(doc, dateKey, time, 'booking')
                    }
                    onGetDirections={(doc) => handleOpenDoctorModal(doc, '', '', 'directions')}
                    onJoinWalkInQueue={(doc) => setWalkInDoctor(doc)}
                  />
                ))}
              </div>
            )
          ) : (
            <div className="mx-auto my-8 max-w-lg rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
              <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <SearchX className="h-7 w-7" />
              </div>
              <h2 className="text-lg font-bold text-slate-900">No matching doctors found</h2>
              <p className="mt-1.5 text-sm text-slate-600">
                No specialists matched your current symptom or availability filters. Try clearing a
                filter or switching to All Doctors.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-5 rounded-xl bg-[#0d9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-700 cursor-pointer"
              >
                Show All Doctors
              </button>
            </div>
          )}
        </main>

        {/* Doctor Profile, Slot Booking & Directions Modal */}
        {modalState && (
          <DoctorBookingModal
            doctor={activeModalEntry?.doctor || modalState.doctor}
            currentUser={currentUser}
            availabilityStatus={activeModalEntry?.availability.status || 'off_duty'}
            distanceKm={activeModalEntry?.distanceKm ?? null}
            initialTab={modalState.initialTab || 'booking'}
            initialDateKey={modalState.initialDateKey}
            initialTime={modalState.initialTime}
            defaultSymptomNote={
              symptomResolution.matchedSymptoms.length > 0
                ? symptomResolution.matchedSymptoms.join(', ')
                : searchQuery.trim()
            }
            bookedAppointments={bookedAppointments}
            currentTime={currentTime}
            userLocation={userLocation}
            isLocating={isLocating}
            locationError={locationError}
            onRequestLocation={requestUserLocation}
            onJoinWalkInQueue={(doc) => setWalkInDoctor(doc)}
            onClose={() => setModalState(null)}
            onConfirmBooking={handleConfirmBooking}
            onOpenAppointments={() => setIsDrawerOpen(true)}
          />
        )}

        {/* Walk-In Queue Modal */}
        {walkInDoctor && (
          <WalkInQueueModal
            doctor={doctors.find((d) => d.id === walkInDoctor.id) || walkInDoctor}
            currentUser={currentUser}
            defaultSymptomNote={
              symptomResolution.matchedSymptoms.length > 0
                ? symptomResolution.matchedSymptoms.join(', ')
                : searchQuery.trim()
            }
            currentTime={currentTime}
            onClose={() => setWalkInDoctor(null)}
            onOpenAppointments={() => setIsDrawerOpen(true)}
            onNotify={setToastMessage}
          />
        )}

        {/* My Appointments Drawer */}
        <AppointmentsDrawer
          isOpen={isDrawerOpen}
          currentUser={currentUser}
          doctors={doctors}
          currentTime={currentTime}
          userLocation={userLocation}
          onClose={() => setIsDrawerOpen(false)}
          onNotify={setToastMessage}
        />

        {/* Change Patient Location Modal */}
        <LocationPickerModal
          isOpen={isLocationPickerOpen}
          title="Change Your Location"
          subtitle="Distances, clinic map pins, and Time-to-Leave travel alerts update automatically."
          currentAddress={userLocationAddress}
          currentCoordinates={userLocation}
          onSaveLocation={async (loc) => {
            await handleSavePatientLocation(loc);
            setToastMessage(`Location set to ${loc.shortLabel || loc.address}`);
          }}
          onClose={() => setIsLocationPickerOpen(false)}
        />
      </ProtectedRoute>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-5 text-xs text-slate-500">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 sm:flex-row sm:px-6 lg:px-8">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#0d9488]" />
            <span>
              <strong>MediFind</strong> · Verified Clinic Schedules & Instant Slot Reservations
            </span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-500">
            <PhoneCall className="h-3.5 w-3.5 text-rose-500" />
            <span>For life-threatening emergencies, please call emergency services immediately.</span>
          </div>
        </div>
      </footer>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed right-4 bottom-4 z-[70] rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white shadow-lg sm:text-sm">
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <DoctorsProvider>
        <AppointmentsProvider>
          <GoogleMapsProvider>
            <MediFindContent />
          </GoogleMapsProvider>
        </AppointmentsProvider>
      </DoctorsProvider>
    </AuthProvider>
  );
}
