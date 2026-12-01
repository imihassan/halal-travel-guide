import type { Place } from './types';

/** In-memory cache so a detail screen can show a place we already loaded. */
const places = new Map<string, Place>();
const listeners = new Set<() => void>();

export function remember(list: Place[]) {
  for (const p of list) places.set(p.key, p);
}
export function recall(key: string) {
  return places.get(key);
}
export function updatePlace(p: Place) {
  places.set(p.key, p);
  listeners.forEach((l) => l());
}
export function onPlacesChange(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Route-safe encoding of keys like "osm/node/123". */
export const encodeKey = (k: string) => k.replace(/\//g, '~');
export const decodeKey = (k: string) => k.replace(/~/g, '/');
