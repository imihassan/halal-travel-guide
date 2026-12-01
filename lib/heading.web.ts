import { useCallback, useEffect, useState } from 'react';

/** Phone browsers expose the compass through device orientation events. */
export function useHeading(): { heading: number | null; request?: () => void } {
  const [heading, setHeading] = useState<number | null>(null);
  const [listening, setListening] = useState(false);

  const start = useCallback(() => {
    if (typeof window === 'undefined' || listening) return;
    const handler = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => {
      if (typeof e.webkitCompassHeading === 'number') setHeading(e.webkitCompassHeading);
      else if (e.absolute && e.alpha != null) setHeading((360 - e.alpha) % 360);
    };
    window.addEventListener('deviceorientationabsolute' as any, handler as any);
    window.addEventListener('deviceorientation', handler as any);
    setListening(true);
  }, [listening]);

  const DOE = typeof window !== 'undefined' ? (window as any).DeviceOrientationEvent : undefined;
  const needsPermission = !!DOE && typeof DOE.requestPermission === 'function';

  useEffect(() => {
    if (!needsPermission) start();
  }, [needsPermission, start]);

  const request = needsPermission && !listening
    ? () => {
        DOE.requestPermission().then((r: string) => r === 'granted' && start()).catch(() => {});
      }
    : undefined;

  return { heading, request };
}
