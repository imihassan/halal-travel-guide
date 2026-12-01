import { PLACES_API_URL } from './config';
import { distanceM } from './geo';
import type { LatLon, Place } from './types';

export type ProviderType = 'restaurants' | 'meat';

type Listing = {
  provider: 'google' | 'foursquare' | 'yelp';
  id: string;
  name: string;
  lat: number;
  lon: number;
  address?: string;
  category?: string;
  phone?: string;
  website?: string;
  url?: string;
  rating?: number;
  reviewCount?: number;
};

const LABEL = { google: 'Google', foursquare: 'Foursquare', yelp: 'Yelp' } as const;

/** Halal search results from Google, Foursquare and Yelp, via our own server (functions/api/places.ts). */
export async function fetchListings(center: LatLon, radiusM: number, type: ProviderType): Promise<Place[]> {
  if (!PLACES_API_URL) return [];
  const q = `lat=${center.lat.toFixed(3)}&lon=${center.lon.toFixed(3)}&radius=${radiusM}&type=${type}`;
  const res = await fetch(`${PLACES_API_URL}?${q}`);
  if (!res.ok) return [];
  const data = (await res.json()) as { listings: Listing[] };
  return (data.listings ?? [])
    .filter((l) => Number.isFinite(l.lat) && Number.isFinite(l.lon) && distanceM(center, l) <= radiusM * 1.2)
    .map((l) => ({
      key: `${l.provider}/${l.id}`,
      kind: type === 'meat' ? (/butcher|meat/i.test(l.category ?? '') ? 'butcher' : 'shop') : 'restaurant',
      name: l.name,
      lat: l.lat,
      lon: l.lon,
      address: l.address,
      cuisine: l.category?.toLowerCase(),
      phone: l.phone,
      website: l.website,
      muslimOwned: null,
      listOnly: l.provider === 'google',
      details: { level: 'unknown', halalMeats: [], alcoholServed: null, porkServed: null },
      sources: [
        {
          id: `${l.provider}-${l.id}`,
          type: 'import',
          certifier: LABEL[l.provider],
          url: l.url,
          note: `Found by searching "halal" on ${LABEL[l.provider]}${l.rating ? ` (rated ${l.rating} from ${l.reviewCount ?? 0} reviews there)` : ''}. Their listing does not confirm halal status.`,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, '');

/** Adds provider listings to OpenStreetMap places: same place → extra source; new place → new entry. */
export function mergeListings(base: Place[], listings: Place[]): Place[] {
  const out = [...base];
  for (const l of listings) {
    const n = norm(l.name);
    const match = out.find(
      (p) => distanceM(p, l) < 120 && (norm(p.name).includes(n.slice(0, 8)) || n.includes(norm(p.name).slice(0, 8))),
    );
    if (match) {
      const i = out.indexOf(match);
      out[i] = { ...match, sources: [...match.sources, ...l.sources], listOnly: match.listOnly && l.listOnly };
    } else out.push(l);
  }
  return out;
}
