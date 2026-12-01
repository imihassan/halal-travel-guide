// Downloads halal food places and mosques worldwide from OpenStreetMap and
// writes them as small 1°×1° tile files, so the app can load an area instantly
// instead of waiting for a live query. Run by .github/workflows/update-map-data.yml.
//
//   node scripts/build-osm-data.mjs <outDir>

import fs from 'node:fs/promises';
import path from 'node:path';

const OUT = process.argv[2] ?? 'osm-data';
const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];
const BOX = 20; // degrees; boxes that fail are split into four smaller ones

const FOOD_AMENITY = 'restaurant|fast_food|cafe|food_court|ice_cream';
const FOOD_SHOP = 'butcher|supermarket|convenience|deli|bakery|greengrocer|confectionery';
// Keep in sync with foodStatements() in lib/osm.ts.
const HALAL_WORDS = 'halal|helal|halaal|hallal|حلال|zabiha|zabihah';
const LIKELY_HALAL_CUISINE =
  'kebab|doner|döner|shawarma|falafel|turkish|lebanese|syrian|afghan|pakistani|bangladeshi|persian|iranian|arab|middle_eastern|iraqi|yemeni|somali|egyptian|moroccan|palestinian|jordanian|uzbek|kurdish|sudanese|malaysian|indonesian|mandi|biryani|halal';
const QUERIES = {
  food: (b) => `[out:json][timeout:600][maxsize:1073741824][bbox:${b}];
(
  nwr["diet:halal"~"^(yes|only)$"]["amenity"~"^(${FOOD_AMENITY})$"];
  nwr["diet:halal"~"^(yes|only)$"]["shop"~"^(${FOOD_SHOP})$"];
  nwr["halal"~"^(yes|only)$"]["amenity"~"^(${FOOD_AMENITY})$"];
  nwr["halal"~"^(yes|only)$"]["shop"~"^(${FOOD_SHOP})$"];
  nwr["amenity"~"^(${FOOD_AMENITY})$"]["name"~"${HALAL_WORDS}",i];
  nwr["shop"~"^(${FOOD_SHOP})$"]["name"~"${HALAL_WORDS}",i];
  nwr["amenity"~"^(${FOOD_AMENITY})$"]["description"~"halal",i];
  nwr["amenity"~"^(restaurant|fast_food|food_court)$"]["cuisine"~"${LIKELY_HALAL_CUISINE}",i];
);
out center tags;`,
  mosques: (b) => `[out:json][timeout:600][maxsize:1073741824][bbox:${b}];
(
  nwr["amenity"="place_of_worship"]["religion"="muslim"];
  nwr["amenity"="place_of_worship"]["religion"="multifaith"];
);
out center tags;`,
};

// Only the tags the app uses are kept, to keep files small.
const KEEP = new Set([
  'name', 'name:en', 'amenity', 'shop', 'diet:halal', 'halal', 'cuisine',
  'addr:housenumber', 'addr:street', 'addr:city', 'phone', 'contact:phone',
  'website', 'contact:website', 'opening_hours', 'service_times', 'drink:alcohol',
  'alcohol', 'diet:pork', 'halal:certification', 'certification:halal',
  'diet:halal:certification', 'diet:halal:description', 'religion', 'building',
  'level', 'indoor', 'description',
]);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let turn = 0;

async function query(q) {
  let lastErr;
  for (let attempt = 0; attempt < ENDPOINTS.length * 2; attempt++) {
    const url = ENDPOINTS[turn++ % ENDPOINTS.length];
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'halal-travel-guide-data/1.0 (github.com/imihassan/halal-travel-guide)' },
        body: 'data=' + encodeURIComponent(q),
        signal: AbortSignal.timeout(660_000),
      });
      const text = await res.text();
      if (!res.ok) throw new Error(`${url} ${res.status}`);
      const json = JSON.parse(text);
      if (json.remark && /runtime error|timed out|out of memory/i.test(json.remark)) throw new Error(json.remark);
      return json.elements;
    } catch (e) {
      lastErr = e;
      await sleep(10_000 * (attempt + 1));
    }
  }
  throw lastErr;
}

async function collect(kind, s, w, n, e, depth = 0) {
  const b = `${s},${w},${n},${e}`;
  try {
    const els = await query(QUERIES[kind](b));
    console.log(`${kind} ${b}: ${els.length}`);
    return els;
  } catch (err) {
    if (depth >= 3) {
      console.error(`${kind} ${b}: giving up (${err.message})`);
      return [];
    }
    console.log(`${kind} ${b}: splitting (${err.message})`);
    const ms = (s + n) / 2, mw = (w + e) / 2;
    return [
      ...(await collect(kind, s, w, ms, mw, depth + 1)),
      ...(await collect(kind, s, mw, ms, e, depth + 1)),
      ...(await collect(kind, ms, w, n, mw, depth + 1)),
      ...(await collect(kind, ms, mw, n, e, depth + 1)),
    ];
  }
}

async function build(kind) {
  const tiles = new Map();
  const seen = new Set();
  for (let s = -60; s < 80; s += BOX) {
    for (let w = -180; w < 180; w += BOX) {
      const els = await collect(kind, s, w, Math.min(s + BOX, 80), w + BOX);
      for (const el of els) {
        const id = el.type[0] + el.id;
        if (seen.has(id)) continue;
        seen.add(id);
        const lat = el.lat ?? el.center?.lat;
        const lon = el.lon ?? el.center?.lon;
        if (lat == null || lon == null) continue;
        const tags = {};
        for (const [k, v] of Object.entries(el.tags ?? {})) if (KEEP.has(k)) tags[k] = v;
        const key = `${Math.floor(lat)}_${Math.floor(lon)}`;
        if (!tiles.has(key)) tiles.set(key, []);
        tiles.get(key).push([el.type, el.id, +lat.toFixed(6), +lon.toFixed(6), tags]);
      }
      await sleep(2000);
    }
  }
  await fs.mkdir(path.join(OUT, kind), { recursive: true });
  for (const [key, list] of tiles) await fs.writeFile(path.join(OUT, kind, `${key}.json`), JSON.stringify(list));
  console.log(`${kind}: ${seen.size} places in ${tiles.size} tiles`);
  return { count: seen.size, tiles: [...tiles.keys()].sort() };
}

const index = { generatedAt: new Date().toISOString(), food: await build('food'), mosques: await build('mosques') };
await fs.writeFile(path.join(OUT, 'index.json'), JSON.stringify(index));
console.log('done');
