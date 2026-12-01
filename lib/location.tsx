import * as Location from 'expo-location';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { FALLBACK_LOCATION } from './config';
import { reverseGeocode } from './osm';
import type { LatLon } from './types';

type LocState = {
  /** Where we search for places: your position, or a city you picked. */
  center: LatLon;
  label: string;
  countryCode?: string;
  /** Your real position, if known. Used for prayer times and qibla. */
  device: LatLon | null;
  status: 'locating' | 'ok' | 'denied' | 'manual';
  pickCity: (p: LatLon & { label: string; countryCode?: string }) => void;
  useMyLocation: () => void;
};

const Ctx = createContext<LocState | null>(null);

export function LocationProvider({ children }: { children: ReactNode }) {
  const [center, setCenter] = useState<LatLon>(FALLBACK_LOCATION);
  const [label, setLabel] = useState('Finding your location…');
  const [countryCode, setCountry] = useState<string | undefined>();
  const [device, setDevice] = useState<LatLon | null>(null);
  const [status, setStatus] = useState<LocState['status']>('locating');

  const locate = useCallback(async () => {
    setStatus('locating');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted') throw new Error('denied');
      const pos =
        (await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000 })) ??
        (await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }));
      const p = { lat: pos.coords.latitude, lon: pos.coords.longitude };
      setDevice(p);
      setCenter(p);
      setStatus('ok');
      setLabel('Near you');
      const r = await reverseGeocode(p);
      if (r) {
        setLabel(r.label || 'Near you');
        setCountry(r.countryCode);
      }
    } catch {
      setStatus('denied');
      setCenter(FALLBACK_LOCATION);
      setLabel(FALLBACK_LOCATION.label);
      setCountry('GB');
    }
  }, []);

  useEffect(() => {
    locate();
  }, [locate]);

  return (
    <Ctx.Provider
      value={{
        center,
        label,
        countryCode,
        device,
        status,
        useMyLocation: locate,
        pickCity: (p) => {
          setCenter({ lat: p.lat, lon: p.lon });
          setLabel(p.label.split(',').slice(0, 2).join(','));
          setCountry(p.countryCode);
          setStatus('manual');
        },
      }}>
      {children}
    </Ctx.Provider>
  );
}

export function useLocation() {
  const v = useContext(Ctx);
  if (!v) throw new Error('LocationProvider missing');
  return v;
}
