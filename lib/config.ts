/**
 * App configuration. Values come from environment variables at build time
 * (see .env.example). When Supabase is not configured the app runs in
 * "demo mode": everything works, but contributions are saved on this device only.
 */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const HAS_SUPABASE = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

/** Search radius for nearby places, metres. */
export const DEFAULT_RADIUS_M = 5000;

/** Fallback when location permission is refused: London. */
export const FALLBACK_LOCATION = { lat: 51.5074, lon: -0.1278, label: 'London (default)' };

/** Public OpenStreetMap query servers. They are asked at the same time and the fastest answer wins. */
export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
export const NOMINATIM = 'https://nominatim.openstreetmap.org';

/**
 * Map tiles. OpenStreetMap's own tile server is fine for testing, but its usage
 * policy asks heavy users (published apps) to use a tile provider such as
 * MapTiler, Stadia Maps or Thunderforest. Put that provider's URL here.
 */
export const TILE_URL = process.env.EXPO_PUBLIC_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** Pre-downloaded OpenStreetMap tiles published with the website (scripts/build-osm-data.mjs). */
export const OSM_DATA_URL = process.env.EXPO_PUBLIC_OSM_DATA_URL || 'https://imihassan.github.io/halal-travel-guide/osm';

/** Our server that searches Google, Foursquare and Yelp (functions/api/places.ts on Cloudflare Pages). */
export const PLACES_API_URL = process.env.EXPO_PUBLIC_PLACES_API_URL ?? 'https://halal-travel-guide.pages.dev/api/places';
