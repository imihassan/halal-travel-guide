import AsyncStorage from '@react-native-async-storage/async-storage';
import { NOMINATIM, OSM_DATA_URL, OVERPASS_ENDPOINTS } from './config';
import { distanceM } from './geo';
import type { HalalDetails, LatLon, Place, PlaceKind } from './types';

type OsmElement = {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
};

/**
 * Public Overpass servers are often busy, so we ask all of them at once and use
 * the first good answer. Answers are cached on the device for a day.
 */
async function overpass(query: string): Promise<OsmElement[]> {
  const cacheKey = 'htg.osm.' + hash(query);
  const cached = await readCache(cacheKey);
  if (cached) return cached;
  const controllers = OVERPASS_ENDPOINTS.map(() => new AbortController());
  const attempts = OVERPASS_ENDPOINTS.map(async (url, i) => {
    const timer = setTimeout(() => controllers[i].abort(), 45_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
        signal: controllers[i].signal,
      });
      if (!res.ok) throw new Error(`Overpass ${res.status}`);
      const json = await res.json();
      if (!Array.isArray(json.elements)) throw new Error('Bad answer');
      return { i, elements: json.elements as OsmElement[] };
    } finally {
      clearTimeout(timer);
    }
  });
  try {
    const first = await firstSuccess(attempts);
    controllers.forEach((c, i) => i !== first.i && c.abort());
    writeCache(cacheKey, first.elements);
    return first.elements;
  } catch {
    throw new Error('Map data is unavailable right now');
  }
}

function firstSuccess<T>(ps: Promise<T>[]): Promise<T> {
  return new Promise((resolve, reject) => {
    let failed = 0;
    ps.forEach((p) => p.then(resolve, () => ++failed === ps.length && reject(new Error('all failed'))));
  });
}

const DAY = 24 * 60 * 60 * 1000;
async function readCache(key: string): Promise<OsmElement[] | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const { at, elements } = JSON.parse(raw);
    return Date.now() - at < DAY ? elements : null;
  } catch {
    return null;
  }
}
function writeCache(key: string, elements: OsmElement[]) {
  AsyncStorage.setItem(key, JSON.stringify({ at: Date.now(), elements })).catch(() => {});
}
function hash(s: string) {
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

const FOOD_AMENITY = 'restaurant|fast_food|cafe|food_court|ice_cream';
const FOOD_SHOP = 'butcher|supermarket|convenience|deli|bakery|greengrocer|confectionery';
/** Words in a name that suggest halal food. */
export const HALAL_WORDS = 'halal|helal|halaal|hallal|حلال|zabiha|zabihah';
/** Cuisines that are very often halal. Places found this way are shown as "Maybe halal". */
export const LIKELY_HALAL_CUISINE =
  'kebab|doner|döner|shawarma|falafel|turkish|lebanese|syrian|afghan|pakistani|bangladeshi|persian|iranian|arab|middle_eastern|iraqi|yemeni|somali|egyptian|moroccan|palestinian|jordanian|uzbek|kurdish|sudanese|malaysian|indonesian|mandi|biryani|halal';

/** Overpass statements for halal food, shared with scripts/build-osm-data.mjs. */
export function foodStatements(a: string) {
  return `
  nwr["diet:halal"~"^(yes|only)$"]["amenity"~"^(${FOOD_AMENITY})$"]${a};
  nwr["diet:halal"~"^(yes|only)$"]["shop"~"^(${FOOD_SHOP})$"]${a};
  nwr["halal"~"^(yes|only)$"]["amenity"~"^(${FOOD_AMENITY})$"]${a};
  nwr["halal"~"^(yes|only)$"]["shop"~"^(${FOOD_SHOP})$"]${a};
  nwr["amenity"~"^(${FOOD_AMENITY})$"]["name"~"${HALAL_WORDS}",i]${a};
  nwr["shop"~"^(${FOOD_SHOP})$"]["name"~"${HALAL_WORDS}",i]${a};
  nwr["amenity"~"^(${FOOD_AMENITY})$"]["description"~"halal",i]${a};
  nwr["amenity"~"^(restaurant|fast_food|food_court)$"]["cuisine"~"${LIKELY_HALAL_CUISINE}",i]${a};`;
}

const around = (c: LatLon, r: number) => `(around:${r},${c.lat.toFixed(3)},${c.lon.toFixed(3)})`;

type TileIndex = { generatedAt: string; food: { tiles: string[] }; mosques: { tiles: string[] } };
let indexPromise: Promise<TileIndex | null> | null = null;

function tileIndex() {
  indexPromise ??= fetch(`${OSM_DATA_URL}/index.json`)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null);
  return indexPromise;
}

const tileCache = new Map<string, Promise<OsmElement[]>>();

/** Fast path: read the 1°×1° tiles covering the search circle. Returns null if no tiles are published. */
async function fromTiles(kind: 'food' | 'mosques', center: LatLon, radiusM: number): Promise<Place[] | null> {
  const index = await tileIndex();
  if (!index) return null;
  const have = new Set(index[kind].tiles);
  const dLat = radiusM / 111_320;
  const dLon = radiusM / (111_320 * Math.max(0.05, Math.cos((center.lat * Math.PI) / 180)));
  const keys: string[] = [];
  for (let la = Math.floor(center.lat - dLat); la <= Math.floor(center.lat + dLat); la++)
    for (let lo = Math.floor(center.lon - dLon); lo <= Math.floor(center.lon + dLon); lo++) {
      const k = `${la}_${((lo + 540) % 360) - 180}`;
      if (have.has(k)) keys.push(k);
    }
  const lists = await Promise.all(
    keys.map((k) => {
      const id = `${kind}/${k}`;
      if (!tileCache.has(id)) {
        tileCache.set(
          id,
          fetch(`${OSM_DATA_URL}/${id}.json?v=${encodeURIComponent(index.generatedAt)}`)
            .then((r) => (r.ok ? r.json() : []))
            .then((rows: [OsmElement['type'], number, number, number, Record<string, string>][]) =>
              rows.map(([type, id, lat, lon, tags]) => ({ type, id, lat, lon, tags })),
            )
            .catch(() => {
              tileCache.delete(id);
              return [];
            }),
        );
      }
      return tileCache.get(id)!;
    }),
  );
  return dedupe(
    lists
      .flat()
      .filter((el) => distanceM(center, { lat: el.lat!, lon: el.lon! }) <= radiusM)
      .map(toPlace)
      .filter(Boolean) as Place[],
  );
}

export async function fetchHalalFood(center: LatLon, radiusM: number): Promise<Place[]> {
  const fast = await fromTiles('food', center, radiusM);
  if (fast) return fast;
  const a = around(center, radiusM);
  const q = `[out:json][timeout:25];
(${foodStatements(a)}
);
out center tags 300;`;
  return dedupe((await overpass(q)).map(toPlace).filter(Boolean) as Place[]);
}

export async function fetchMosques(center: LatLon, radiusM: number): Promise<Place[]> {
  const fast = await fromTiles('mosques', center, radiusM);
  if (fast) return fast;
  const a = around(center, radiusM);
  const q = `[out:json][timeout:25];
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"]${a};
  nwr["amenity"="place_of_worship"]["religion"="multifaith"]${a};
);
out center tags 300;`;
  return dedupe((await overpass(q)).map(toPlace).filter(Boolean) as Place[]);
}

/** Fetch a single OSM element by key, e.g. "osm/node/123". */
export async function fetchOsmPlace(key: string): Promise<Place | null> {
  const [, type, id] = key.split('/');
  if (!type || !id) return null;
  const els = await overpass(`[out:json][timeout:25];${type}(${id});out center tags;`);
  return els[0] ? toPlace(els[0]) : null;
}

function dedupe(places: Place[]) {
  const seen = new Set<string>();
  return places.filter((p) => (seen.has(p.key) ? false : (seen.add(p.key), true)));
}

function kindOf(t: Record<string, string>): PlaceKind {
  if (t.amenity === 'place_of_worship') {
    const n = (t.name ?? '').toLowerCase();
    if (t.building === 'mosque' || /mosque|masjid|jami|cami|mesjid/.test(n)) return 'mosque';
    if (t.religion === 'multifaith' || t.building === 'no' || t.level || t.indoor || /prayer|musall?a|surau/.test(n))
      return 'prayer_room';
    return 'mosque';
  }
  if (t.shop === 'butcher') return 'butcher';
  if (t.shop) return 'shop';
  if (t.amenity === 'fast_food') return 'fast_food';
  if (t.amenity === 'cafe' || t.amenity === 'ice_cream') return 'cafe';
  return 'restaurant';
}

function yesNo(v?: string): boolean | null {
  if (!v) return null;
  if (v === 'no') return false;
  return true;
}

function toPlace(el: OsmElement): Place | null {
  const t = el.tags ?? {};
  const lat = el.lat ?? el.center?.lat;
  const lon = el.lon ?? el.center?.lon;
  if (lat == null || lon == null) return null;
  const kind = kindOf(t);
  const halalTag = t['diet:halal'] ?? t.halal;
  if (halalTag === 'no') return null;
  const isFood = kind !== 'mosque' && kind !== 'prayer_room';
  const details: HalalDetails = {
    level: !isFood ? 'unknown' : halalTag === 'only' ? 'fully_halal' : halalTag === 'yes' ? 'halal_options' : 'unknown',
    halalMeats: [],
    alcoholServed: yesNo(t['drink:alcohol'] ?? t['alcohol']),
    porkServed: t['diet:pork'] ? t['diet:pork'] !== 'no' : null,
    note: t['diet:halal:description'] ?? null,
  };
  const addr = [t['addr:housenumber'], t['addr:street'], t['addr:city']].filter(Boolean).join(' ');
  const certifier = t['halal:certification'] ?? t['certification:halal'] ?? t['diet:halal:certification'];
  const possible: Place['possible'] =
    !isFood || halalTag === 'yes' || halalTag === 'only' || certifier
      ? undefined
      : new RegExp(HALAL_WORDS, 'i').test(t.name ?? '')
        ? 'name'
        : /halal/i.test(t.description ?? '')
          ? 'description'
          : 'cuisine';
  return {
    key: `osm/${el.type}/${el.id}`,
    kind,
    name: t.name ?? t['name:en'] ?? (kind === 'prayer_room' ? 'Prayer room' : kind === 'mosque' ? 'Mosque' : 'Unnamed place'),
    lat,
    lon,
    address: addr || undefined,
    cuisine: t.cuisine?.replace(/_/g, ' ').replace(/;/g, ', '),
    phone: t.phone ?? t['contact:phone'],
    website: t.website ?? t['contact:website'],
    openingHours: t.opening_hours,
    serviceTimes: t.service_times,
    muslimOwned: null,
    details,
    possible,
    sources: isFood
      ? [
          ...(certifier
            ? [
                {
                  id: `osmcert-${el.type}-${el.id}`,
                  type: 'certifier' as const,
                  certifier,
                  note: 'Certifier recorded on OpenStreetMap by a mapper. Check the certificate on site.',
                  createdAt: new Date(0).toISOString(),
                },
              ]
            : []),
          {
            id: `import-${el.type}-${el.id}`,
            type: 'import',
            certifier: 'OpenStreetMap',
            note: certifier
              ? `OpenStreetMap mappers say this place is certified by ${certifier}. Not checked by us.`
              : possible === 'name'
                ? 'Not tagged as halal on OpenStreetMap. Listed because its name mentions halal. Please confirm if you visit.'
                : possible === 'description'
                  ? 'Not tagged as halal on OpenStreetMap. Listed because its description mentions halal. Please confirm if you visit.'
                  : possible === 'cuisine'
                    ? `Not tagged as halal on OpenStreetMap. Listed because ${t.cuisine?.replace(/_/g, ' ').replace(/;/g, ', ')} food is often halal. Ask the staff before ordering.`
                    : halalTag === 'only'
                ? 'OpenStreetMap mappers tagged this place as fully halal. Not checked by us.'
                : 'OpenStreetMap mappers tagged this place as having halal options. Not checked by us.',
            createdAt: new Date(0).toISOString(),
          },
        ]
      : [],
  };
}

export type GeoResult = { label: string; lat: number; lon: number; countryCode?: string };

export async function searchCity(query: string): Promise<GeoResult[]> {
  const res = await fetch(`${NOMINATIM}/search?format=jsonv2&limit=6&addressdetails=1&q=${encodeURIComponent(query)}`, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) return [];
  const json = (await res.json()) as any[];
  return json.map((r) => ({
    label: r.display_name as string,
    lat: Number(r.lat),
    lon: Number(r.lon),
    countryCode: r.address?.country_code?.toUpperCase(),
  }));
}

export async function reverseGeocode(p: LatLon): Promise<{ label: string; countryCode?: string } | null> {
  try {
    const res = await fetch(`${NOMINATIM}/reverse?format=jsonv2&zoom=10&lat=${p.lat}&lon=${p.lon}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const r = await res.json();
    const a = r.address ?? {};
    const city = a.city ?? a.town ?? a.village ?? a.county ?? a.state;
    return { label: [city, a.country].filter(Boolean).join(', '), countryCode: a.country_code?.toUpperCase() };
  } catch {
    return null;
  }
}
