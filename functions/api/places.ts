/**
 * Cloudflare Pages Function: GET /api/places?lat=..&lon=..&radius=..&type=restaurants|meat
 *
 * Searches Google Places, Foursquare and Yelp for halal places near a point.
 * The API keys live only here, as Cloudflare secrets, and never reach the browser.
 * A provider is skipped when its key is not set.
 */

type Env = {
  GOOGLE_PLACES_KEY?: string;
  FOURSQUARE_KEY?: string;
  YELP_KEY?: string;
};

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

const ALLOWED_ORIGINS = [
  'https://imihassan.github.io',
  'https://halal-travel-guide.pages.dev',
  'http://localhost:8081',
  'http://localhost:19006',
];

const QUERY = {
  restaurants: { google: 'halal restaurant', text: 'halal', yelpCategories: 'restaurants,food' },
  meat: { google: 'halal meat shop butcher', text: 'halal meat', yelpCategories: 'butcher,meats,grocery,intlgrocery' },
} as const;

export async function onRequestGet({ request, env }: { request: Request; env: Env }): Promise<Response> {
  const url = new URL(request.url);
  const origin = request.headers.get('Origin');
  const cors: Record<string, string> = {
    'Access-Control-Allow-Origin': origin && isAllowed(origin) ? origin : ALLOWED_ORIGINS[0],
    Vary: 'Origin',
  };
  // Browsers from other websites may not use this (apps send no Origin header).
  if (origin && !isAllowed(origin)) return json({ error: 'origin not allowed' }, 403, cors);

  const lat = Number(url.searchParams.get('lat'));
  const lon = Number(url.searchParams.get('lon'));
  const radius = Math.min(Math.max(Number(url.searchParams.get('radius')) || 5000, 500), 25000);
  const type = url.searchParams.get('type') === 'meat' ? 'meat' : 'restaurants';
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180)
    return json({ error: 'lat and lon are required' }, 400, cors);

  const jobs: Promise<Listing[]>[] = [];
  const providers: string[] = [];
  if (env.GOOGLE_PLACES_KEY) providers.push('google'), jobs.push(google(env.GOOGLE_PLACES_KEY, lat, lon, radius, type));
  if (env.FOURSQUARE_KEY) providers.push('foursquare'), jobs.push(foursquare(env.FOURSQUARE_KEY, lat, lon, radius, type));
  if (env.YELP_KEY) providers.push('yelp'), jobs.push(yelp(env.YELP_KEY, lat, lon, radius, type));

  const results = await Promise.allSettled(jobs);
  const listings = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  const errors = results.flatMap((r, i) => (r.status === 'rejected' ? [`${providers[i]}: ${String(r.reason).slice(0, 200)}`] : []));
  return json({ providers, listings, errors }, 200, { ...cors, 'Cache-Control': 'public, max-age=600' });
}

export async function onRequestOptions({ request }: { request: Request }) {
  const origin = request.headers.get('Origin') ?? '';
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': isAllowed(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Max-Age': '86400',
    },
  });
}

function isAllowed(origin: string) {
  return ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.halal-travel-guide\.pages\.dev$/.test(origin);
}

function json(body: unknown, status: number, headers: Record<string, string>) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
}

async function google(key: string, lat: number, lon: number, radius: number, type: keyof typeof QUERY): Promise<Listing[]> {
  const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      // Only basic fields, to stay on the cheaper price tier.
      'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.formattedAddress,places.primaryTypeDisplayName,places.googleMapsUri',
    },
    body: JSON.stringify({
      textQuery: QUERY[type].google,
      maxResultCount: 20,
      locationBias: { circle: { center: { latitude: lat, longitude: lon }, radius } },
    }),
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const data: any = await res.json();
  return (data.places ?? []).map((p: any) => ({
    provider: 'google',
    id: p.id,
    name: p.displayName?.text ?? 'Unnamed',
    lat: p.location?.latitude,
    lon: p.location?.longitude,
    address: p.formattedAddress,
    category: p.primaryTypeDisplayName?.text,
    url: p.googleMapsUri,
  }));
}

async function foursquare(key: string, lat: number, lon: number, radius: number, type: keyof typeof QUERY): Promise<Listing[]> {
  const q = new URLSearchParams({ ll: `${lat},${lon}`, radius: String(radius), query: QUERY[type].text, limit: '50' });
  const res = await fetch(`https://places-api.foursquare.com/places/search?${q}`, {
    headers: { Authorization: `Bearer ${key}`, 'X-Places-Api-Version': '2025-06-17', Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const data: any = await res.json();
  return (data.results ?? []).map((p: any) => ({
    provider: 'foursquare',
    id: p.fsq_place_id ?? p.fsq_id,
    name: p.name,
    lat: p.latitude ?? p.geocodes?.main?.latitude,
    lon: p.longitude ?? p.geocodes?.main?.longitude,
    address: p.location?.formatted_address,
    category: p.categories?.[0]?.name,
    phone: p.tel,
    website: p.website,
    url: p.link ? `https://foursquare.com${p.link}` : undefined,
  }));
}

async function yelp(key: string, lat: number, lon: number, radius: number, type: keyof typeof QUERY): Promise<Listing[]> {
  const q = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    radius: String(Math.min(radius, 40000)),
    term: QUERY[type].text,
    categories: QUERY[type].yelpCategories,
    limit: '50',
    sort_by: 'distance',
  });
  const res = await fetch(`https://api.yelp.com/v3/businesses/search?${q}`, {
    headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' },
  });
  if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
  const data: any = await res.json();
  return (data.businesses ?? []).map((b: any) => ({
    provider: 'yelp',
    id: b.id,
    name: b.name,
    lat: b.coordinates?.latitude,
    lon: b.coordinates?.longitude,
    address: (b.location?.display_address ?? []).join(', '),
    category: b.categories?.[0]?.title,
    phone: b.display_phone,
    url: b.url,
    rating: b.rating,
    reviewCount: b.review_count,
  }));
}
