import { useCallback, useEffect, useRef, useState } from 'react';
import { backend } from './backend';
import { distanceM } from './geo';
import { fetchHalalFood, fetchMosques } from './osm';
import { fetchListings, mergeListings, type ProviderType } from './providers';
import { onPlacesChange, recall, remember } from './store';
import type { LatLon, Place } from './types';

export type PlaceWithDistance = Place & { distance: number };

/** Loads places around `center` from OpenStreetMap, plus places and halal info added by users. */
export function usePlaces(kind: 'food' | 'mosques', center: LatLon, radiusM: number, providerType?: ProviderType) {
  const [places, setPlaces] = useState<PlaceWithDistance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const req = useRef(0);

  const load = useCallback(async () => {
    const id = ++req.current;
    setLoading(true);
    setError(null);
    try {
      const [osm, mine] = await Promise.all([
        (kind === 'food' ? fetchHalalFood : fetchMosques)(center, radiusM).catch((e) => {
          setError('Could not reach OpenStreetMap. Pull to retry in a moment.');
          console.warn(e);
          return [] as Place[];
        }),
        backend.getUserPlaces(center, radiusM).catch(() => [] as Place[]),
      ]);
      const listings = providerType ? await fetchListings(center, radiusM, providerType).catch(() => [] as Place[]) : [];
      const isMosque = (p: Place) => p.kind === 'mosque' || p.kind === 'prayer_room';
      const userPlaces = mine.filter((p) => (kind === 'mosques' ? isMosque(p) : !isMosque(p)));
      const community = await backend.getCommunity(osm.map((p) => p.key)).catch(() => ({}) as Record<string, never>);
      const merged = mergeListings([
        ...userPlaces,
        ...osm.map((p) => {
          const c = community[p.key];
          if (!c) return p;
          return {
            ...p,
            muslimOwned: c.muslimOwned ?? p.muslimOwned,
            details: c.details ?? p.details,
            sources: [...c.sources, ...p.sources],
            stats: c.stats,
          };
        }),
      ], listings);
      remember(merged);
      if (id !== req.current) return;
      setPlaces(merged.map((p) => ({ ...p, distance: distanceM(center, p) })).sort((a, b) => a.distance - b.distance));
    } finally {
      if (id === req.current) setLoading(false);
    }
  }, [kind, center.lat, center.lon, radiusM, providerType]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load();
  }, [load]);

  // Reflect edits made on a detail screen.
  useEffect(
    () =>
      onPlacesChange(() =>
        setPlaces((list) => list.map((p) => {
          const fresh = recall(p.key);
          return fresh ? { ...fresh, distance: p.distance } : p;
        })),
      ),
    [],
  );

  return { places, loading, error, reload: load };
}
