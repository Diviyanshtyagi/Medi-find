import React, { createContext, useContext, useEffect, useState } from 'react';
import { useJsApiLoader } from '@react-google-maps/api';

const GoogleMapsContext = createContext({
  isLoaded: false,
  loadError: null,
  hasConfiguredKey: false,
  isFallbackMode: true,
  isAuthError: false,
});

const RAW_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '').trim();
const HAS_CONFIGURED_KEY = Boolean(
  RAW_API_KEY && RAW_API_KEY !== 'your_api_key_here'
);

function GoogleMapsScriptLoader({ apiKey, children }) {
  const [isAuthError, setIsAuthError] = useState(false);

  const { isLoaded, loadError } = useJsApiLoader({
    id: 'medifind-google-maps-script',
    googleMapsApiKey: apiKey,
  });

  useEffect(() => {
    const previousHandler = window.gm_authFailure;
    window.gm_authFailure = () => {
      setIsAuthError(true);
      if (typeof previousHandler === 'function') {
        previousHandler();
      }
    };
    return () => {
      window.gm_authFailure = previousHandler;
    };
  }, []);

  const isFallbackMode = Boolean(loadError) || isAuthError;

  return (
    <GoogleMapsContext.Provider
      value={{
        isLoaded: isLoaded && !isFallbackMode,
        loadError,
        hasConfiguredKey: true,
        isFallbackMode,
        isAuthError,
      }}
    >
      {children}
    </GoogleMapsContext.Provider>
  );
}

export function GoogleMapsProvider({ children }) {
  if (!HAS_CONFIGURED_KEY) {
    return (
      <GoogleMapsContext.Provider
        value={{
          isLoaded: false,
          loadError: null,
          hasConfiguredKey: false,
          isFallbackMode: true,
          isAuthError: false,
        }}
      >
        {children}
      </GoogleMapsContext.Provider>
    );
  }

  return <GoogleMapsScriptLoader apiKey={RAW_API_KEY}>{children}</GoogleMapsScriptLoader>;
}

export function useGoogleMaps() {
  return useContext(GoogleMapsContext);
}
