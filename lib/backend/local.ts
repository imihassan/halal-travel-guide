/**
 * Demo backend: keeps everything on this device. Used when Supabase is not configured,
 * so the whole app can be tried without any server.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { distanceM } from '../geo';
import type { CommunityInfo, HalalDetails, HalalSource, Place, PlaceExtras, User } from '../types';
import type { Backend, NewPlace, NewSource } from './types';

type PlaceData = {
  place?: Place; // only for places added in the app
  muslimOwned: boolean | null;
  details: HalalDetails | null;
  sources: HalalSource[];
  extras: PlaceExtras;
};
type DB = { user: User | null; places: Record<string, PlaceData>; saved: Record<string, Place> };

const KEY = 'htg.local.db.v1';
let cache: DB | null = null;
const listeners = new Set<(u: User | null) => void>();

const uid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
const now = () => new Date().toISOString();

async function load(): Promise<DB> {
  if (cache) return cache;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    cache = raw ? JSON.parse(raw) : null;
  } catch {}
  cache ??= { user: null, places: {}, saved: {} };
  return cache;
}
async function save() {
  try {
    await AsyncStorage.setItem(KEY, JSON.stringify(cache));
  } catch {}
}
function entry(db: DB, key: string): PlaceData {
  return (db.places[key] ??= {
    muslimOwned: null,
    details: null,
    sources: [],
    extras: { confirmations: [], reviews: [], photos: [], jummah: [] },
  });
}
function requireUser(db: DB): User {
  if (!db.user) throw new Error('Please sign in first.');
  return db.user;
}
function info(d: PlaceData): CommunityInfo {
  const rs = d.extras.reviews;
  const cs = d.extras.confirmations.filter((c) => c.verdict === 'halal');
  return {
    muslimOwned: d.muslimOwned,
    details: d.details,
    sources: d.sources,
    stats: {
      rating: rs.length ? rs.reduce((a, r) => a + r.rating, 0) / rs.length : null,
      reviewCount: rs.length,
      confirmCount: cs.length,
      disputeCount: d.extras.confirmations.length - cs.length,
      lastConfirmedAt: cs.at(-1)?.createdAt ?? null,
    },
  };
}

export const localBackend: Backend = {
  mode: 'local',

  async getUser() {
    return (await load()).user;
  },
  onAuthChange(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  },
  async signInWithEmail(email) {
    const db = await load();
    db.user = { id: 'local-' + email, name: email.split('@')[0], email, plan: 'free' };
    await save();
    listeners.forEach((l) => l(db.user));
  },
  async signUpWithEmail(email, _pw, name) {
    const db = await load();
    db.user = { id: 'local-' + email, name: name || email.split('@')[0], email, plan: 'free' };
    await save();
    listeners.forEach((l) => l(db.user));
    return { needsConfirmation: false };
  },
  async signInWithProvider(p) {
    const db = await load();
    db.user = { id: 'local-' + p, name: p === 'google' ? 'Google user (demo)' : 'Apple user (demo)', plan: 'free' };
    await save();
    listeners.forEach((l) => l(db.user));
  },
  async signOut() {
    const db = await load();
    db.user = null;
    await save();
    listeners.forEach((l) => l(null));
  },

  async getCommunity(keys) {
    const db = await load();
    const out: Record<string, CommunityInfo> = {};
    for (const k of keys) if (db.places[k]) out[k] = info(db.places[k]);
    return out;
  },
  async getExtras(key) {
    const db = await load();
    const e = db.places[key]?.extras;
    return e
      ? { ...e, reviews: [...e.reviews].reverse(), confirmations: [...e.confirmations].reverse() }
      : { confirmations: [], reviews: [], photos: [], jummah: [] };
  },
  async getUserPlaces(center, radiusM) {
    const db = await load();
    return Object.values(db.places)
      .filter((d) => d.place && distanceM(center, d.place) <= radiusM)
      .map((d) => ({ ...d.place!, ...merge(d) }));
  },
  async getPlace(key) {
    const db = await load();
    const d = db.places[key];
    return d?.place ? { ...d.place, ...merge(d) } : null;
  },

  async addPlace(p: NewPlace) {
    const db = await load();
    const u = requireUser(db);
    const key = 'c/' + uid();
    const { source, ...rest } = p;
    const place: Place = { ...rest, key, sources: [] };
    const d = entry(db, key);
    d.place = place;
    d.details = p.details;
    d.muslimOwned = p.muslimOwned;
    if (source) d.sources.push(toSource(source, u));
    await save();
    return { ...place, ...merge(d) };
  },
  async confirm(place, verdict, note) {
    const db = await load();
    const u = requireUser(db);
    entry(db, place.key).extras.confirmations.push({ id: uid(), verdict, note, userName: u.name, createdAt: now() });
    await save();
  },
  async addReview(place, rating, body) {
    const db = await load();
    const u = requireUser(db);
    const e = entry(db, place.key).extras;
    e.reviews = e.reviews.filter((r) => r.userName !== u.name);
    e.reviews.push({ id: uid(), rating, body, userName: u.name, createdAt: now() });
    await save();
  },
  async addSource(place, s) {
    const db = await load();
    const u = requireUser(db);
    entry(db, place.key).sources.push(toSource(s, u));
    await save();
  },
  async setDetails(place, details, muslimOwned) {
    const db = await load();
    requireUser(db);
    const d = entry(db, place.key);
    d.details = details;
    d.muslimOwned = muslimOwned;
    await save();
  },
  async addPhoto(place, uri, caption) {
    const db = await load();
    const u = requireUser(db);
    entry(db, place.key).extras.photos.push({ id: uid(), url: uri, caption, userName: u.name });
    await save();
  },
  async addJummah(place, j) {
    const db = await load();
    requireUser(db);
    entry(db, place.key).extras.jummah.push({ ...j, id: uid(), updatedAt: now() });
    await save();
  },

  async listSaved() {
    return Object.values((await load()).saved);
  },
  async isSaved(key) {
    return !!(await load()).saved[key];
  },
  async setSaved(place, saved) {
    const db = await load();
    requireUser(db);
    if (saved) db.saved[place.key] = place;
    else delete db.saved[place.key];
    await save();
  },
};

function merge(d: PlaceData) {
  const i = info(d);
  return { sources: i.sources, stats: i.stats, ...(d.details ? { details: d.details } : {}), muslimOwned: d.muslimOwned };
}

function toSource(s: NewSource, u: User): HalalSource {
  const { documentUri, ...rest } = s;
  return { ...rest, documentUrl: documentUri ?? rest.documentUrl ?? null, id: uid(), submittedBy: u.name, createdAt: now() };
}
