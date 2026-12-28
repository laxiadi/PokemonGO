import { useCallback, useEffect, useRef, useState } from 'react';
import { haversineMeters } from '../utils/gameMath';

export interface GeoCoords {
  lat: number;
  lng: number;
  accuracy?: number;
}

// Default fallback center (Tel Aviv Yarkon Park) only until GPS lock or if user denies permission
const DEFAULT_COORDS: GeoCoords = { lat: 32.0997, lng: 34.8058 };

export function useGeolocation(onWalkDistance?: (kmDelta: number) => void) {
  const [coords, setCoords] = useState<GeoCoords>(DEFAULT_COORDS);
  const [gpsStatus, setGpsStatus] = useState<'prompt' | 'watching' | 'denied' | 'manual'>('prompt');
  const [explorerMode, setExplorerMode] = useState(false);
  const lastGpsRef = useRef<GeoCoords | null>(null);
  const walkCbRef = useRef(onWalkDistance);
  walkCbRef.current = onWalkDistance;

  const startGpsWatch = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setGpsStatus('manual');
      setExplorerMode(true);
      return;
    }

    setGpsStatus('watching');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const next: GeoCoords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
        };
        if (lastGpsRef.current) {
          const movedMeters = haversineMeters(
            lastGpsRef.current.lat,
            lastGpsRef.current.lng,
            next.lat,
            next.lng,
          );
          // Count realistic walking movement (3m..150m per update)
          if (movedMeters >= 3 && movedMeters <= 150 && walkCbRef.current) {
            walkCbRef.current(movedMeters / 1000);
          }
        }
        lastGpsRef.current = next;
        setCoords(next);
      },
      () => {
        setGpsStatus('denied');
        setExplorerMode(true);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 4000,
        timeout: 12000,
      },
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  useEffect(() => {
    if (explorerMode) return;
    const cleanup = startGpsWatch();
    return () => {
      if (cleanup) cleanup();
    };
  }, [explorerMode, startGpsWatch]);

  // Explorer walk nudge (for testing indoors or desktop)
  const stepExplorer = useCallback((dLat: number, dLng: number) => {
    setExplorerMode(true);
    setGpsStatus('manual');
    setCoords((prev) => {
      const next = { lat: prev.lat + dLat, lng: prev.lng + dLng };
      const meters = haversineMeters(prev.lat, prev.lng, next.lat, next.lng);
      if (walkCbRef.current) walkCbRef.current(meters / 1000);
      return next;
    });
  }, []);

  return {
    coords,
    gpsStatus,
    explorerMode,
    setExplorerMode,
    stepExplorer,
    requestGps: () => {
      setExplorerMode(false);
    },
  };
}
