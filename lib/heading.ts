import * as Location from 'expo-location';
import { useEffect, useState } from 'react';

/** Compass heading in degrees from true north, or null if unavailable. */
export function useHeading(): { heading: number | null; request?: () => void } {
  const [heading, setHeading] = useState<number | null>(null);
  useEffect(() => {
    let sub: Location.LocationSubscription | undefined;
    let cancelled = false;
    Location.watchHeadingAsync((h) => {
      const v = h.trueHeading >= 0 ? h.trueHeading : h.magHeading;
      setHeading(v);
    })
      .then((s) => (cancelled ? s.remove() : (sub = s)))
      .catch(() => setHeading(null));
    return () => {
      cancelled = true;
      sub?.remove();
    };
  }, []);
  return { heading };
}
