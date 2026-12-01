import 'react-native-url-polyfill/auto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type Session } from '@supabase/supabase-js';
import { Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '../config';
import type { CommunityInfo, HalalDetails, HalalSource, Place, PlaceKind, User } from '../types';
import { signInWithOAuthFlow } from './oauth';
import type { Backend } from './types';

export const supabase = createClient(SUPABASE_URL || 'http://localhost', SUPABASE_ANON_KEY || 'missing', {
  auth: {
    storage: Platform.OS === 'web' ? undefined : AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
    flowType: 'pkce',
  },
});

const DETAIL_COLS =
  'id,key,kind,name,lat,lon,address,cuisine,phone,website,opening_hours,muslim_owned,halal_level,halal_meats,alcohol_served,pork_served,details_note';

async function toUser(session: Session | null): Promise<User | null> {
  if (!session) return null;
  const u = session.user;
  const { data } = await supabase.from('profiles').select('display_name,plan').eq('id', u.id).maybeSingle();
  return {
    id: u.id,
    name: data?.display_name ?? u.user_metadata?.name ?? u.email?.split('@')[0] ?? 'Traveller',
    email: u.email,
    plan: (data?.plan as User['plan']) ?? 'free',
  };
}

async function requireUid() {
  const { data } = await supabase.auth.getSession();
  const id = data.session?.user.id;
  if (!id) throw new Error('Please sign in first.');
  return id;
}

function publicUrl(bucket: string, path: string | null | undefined) {
  if (!path) return null;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}

function rowDetails(r: any): HalalDetails | null {
  if (!r) return null;
  if (r.halal_level === 'unknown' && !r.halal_meats?.length && r.alcohol_served == null && r.pork_served == null) return null;
  return {
    level: r.halal_level,
    halalMeats: r.halal_meats ?? [],
    alcoholServed: r.alcohol_served,
    porkServed: r.pork_served,
    note: r.details_note,
  };
}

function rowSource(s: any): HalalSource {
  return {
    id: s.id,
    type: s.type,
    certifier: s.certifier,
    certificateNumber: s.certificate_number,
    validUntil: s.valid_until,
    documentUrl: publicUrl('certificates', s.document_path),
    note: s.note,
    submittedBy: s.profiles?.display_name ?? null,
    createdAt: s.created_at,
  };
}

function rowPlace(r: any, stats?: any): Place {
  return {
    key: r.key,
    kind: r.kind as PlaceKind,
    name: r.name,
    lat: r.lat,
    lon: r.lon,
    address: r.address ?? undefined,
    cuisine: r.cuisine ?? undefined,
    phone: r.phone ?? undefined,
    website: r.website ?? undefined,
    openingHours: r.opening_hours ?? undefined,
    muslimOwned: r.muslim_owned,
    details: rowDetails(r) ?? { level: 'unknown', halalMeats: [], alcoholServed: null, porkServed: null },
    sources: (r.halal_sources ?? []).map(rowSource),
    stats: statsOf(stats),
  };
}

function statsOf(s: any) {
  return {
    rating: s?.rating ?? null,
    reviewCount: s?.review_count ?? 0,
    confirmCount: s?.confirm_count ?? 0,
    disputeCount: s?.dispute_count ?? 0,
    lastConfirmedAt: s?.last_confirmed_at ?? null,
  };
}

async function placeId(place: Place): Promise<string> {
  await requireUid();
  const { data, error } = await supabase.rpc('ensure_place', {
    p_key: place.key,
    p_kind: place.kind,
    p_name: place.name,
    p_lat: place.lat,
    p_lon: place.lon,
    p_address: place.address ?? null,
    p_cuisine: place.cuisine ?? null,
  });
  if (error) throw error;
  return data as string;
}

async function upload(bucket: 'photos' | 'certificates', uri: string): Promise<string> {
  const uid = await requireUid();
  const res = await fetch(uri);
  const blob = await res.arrayBuffer();
  const type = res.headers.get('content-type') ?? 'image/jpeg';
  const ext = type.includes('pdf') ? 'pdf' : type.includes('png') ? 'png' : 'jpg';
  const path = `${uid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(bucket).upload(path, blob, { contentType: type });
  if (error) throw error;
  return path;
}

const chunk = <T,>(a: T[], n: number) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));

export const supabaseBackend: Backend = {
  mode: 'supabase',

  async getUser() {
    const { data } = await supabase.auth.getSession();
    return toUser(data.session);
  },
  onAuthChange(cb) {
    const { data } = supabase.auth.onAuthStateChange((_e, session) => {
      // Defer: calling Supabase inside this callback can deadlock.
      setTimeout(() => toUser(session).then(cb), 0);
    });
    return () => data.subscription.unsubscribe();
  },
  async signInWithEmail(email, password) {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  },
  async signUpWithEmail(email, password, name) {
    const { data, error } = await supabase.auth.signUp({ email, password, options: { data: { name } } });
    if (error) throw error;
    return { needsConfirmation: !data.session };
  },
  async signInWithProvider(p) {
    await signInWithOAuthFlow(supabase, p);
  },
  async signOut() {
    await supabase.auth.signOut();
  },

  async getCommunity(keys) {
    const out: Record<string, CommunityInfo> = {};
    for (const part of chunk(keys, 80)) {
      const [{ data: rows }, { data: stats }] = await Promise.all([
        supabase
          .from('places')
          .select(`${DETAIL_COLS},halal_sources(*,profiles:submitted_by(display_name))`)
          .in('key', part),
        supabase.from('place_stats').select('*').in('key', part),
      ]);
      const byKey = new Map((stats ?? []).map((s: any) => [s.key, s]));
      for (const r of rows ?? []) {
        out[r.key] = {
          muslimOwned: r.muslim_owned,
          details: rowDetails(r),
          sources: (r.halal_sources ?? []).map(rowSource),
          stats: statsOf(byKey.get(r.key)),
        };
      }
    }
    return out;
  },

  async getExtras(key) {
    const { data: p } = await supabase.from('places').select('id').eq('key', key).maybeSingle();
    if (!p) return { confirmations: [], reviews: [], photos: [], jummah: [] };
    const name = '*,profiles:user_id(display_name)';
    const [c, r, ph, j] = await Promise.all([
      supabase.from('confirmations').select(name).eq('place_id', p.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('reviews').select(name).eq('place_id', p.id).order('created_at', { ascending: false }).limit(50),
      supabase.from('photos').select(name).eq('place_id', p.id).order('created_at', { ascending: false }).limit(30),
      supabase.from('jummah_times').select('*').eq('place_id', p.id).order('updated_at', { ascending: false }),
    ]);
    const who = (x: any) => x.profiles?.display_name ?? 'Traveller';
    return {
      confirmations: (c.data ?? []).map((x: any) => ({ id: x.id, verdict: x.verdict, note: x.note, userName: who(x), createdAt: x.created_at })),
      reviews: (r.data ?? []).map((x: any) => ({ id: x.id, rating: x.rating, body: x.body, userName: who(x), createdAt: x.created_at })),
      photos: (ph.data ?? []).map((x: any) => ({ id: x.id, url: publicUrl('photos', x.storage_path)!, caption: x.caption, userName: who(x) })),
      jummah: (j.data ?? []).map((x: any) => ({ id: x.id, khutbah: x.khutbah, iqamah: x.iqamah, language: x.language, note: x.note, updatedAt: x.updated_at })),
    };
  },

  async getUserPlaces(center, radiusM) {
    const dLat = radiusM / 111320;
    const dLon = radiusM / (111320 * Math.cos((center.lat * Math.PI) / 180));
    const { data } = await supabase
      .from('places')
      .select(`${DETAIL_COLS},halal_sources(*,profiles:submitted_by(display_name))`)
      .like('key', 'c/%')
      .gte('lat', center.lat - dLat)
      .lte('lat', center.lat + dLat)
      .gte('lon', center.lon - dLon)
      .lte('lon', center.lon + dLon)
      .limit(300);
    const keys = (data ?? []).map((r: any) => r.key);
    const { data: stats } = keys.length ? await supabase.from('place_stats').select('*').in('key', keys) : { data: [] };
    const byKey = new Map((stats ?? []).map((s: any) => [s.key, s]));
    return (data ?? []).map((r: any) => rowPlace(r, byKey.get(r.key)));
  },

  async getPlace(key) {
    const { data } = await supabase
      .from('places')
      .select(`${DETAIL_COLS},halal_sources(*,profiles:submitted_by(display_name))`)
      .eq('key', key)
      .maybeSingle();
    if (!data) return null;
    const { data: s } = await supabase.from('place_stats').select('*').eq('key', key).maybeSingle();
    return rowPlace(data, s);
  },

  async addPlace(p) {
    const uid = await requireUid();
    const key = 'c/' + (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}${Math.random().toString(36).slice(2)}`);
    const { data, error } = await supabase
      .from('places')
      .insert({
        key,
        kind: p.kind,
        name: p.name,
        lat: p.lat,
        lon: p.lon,
        address: p.address ?? null,
        cuisine: p.cuisine ?? null,
        phone: p.phone ?? null,
        website: p.website ?? null,
        muslim_owned: p.muslimOwned,
        halal_level: p.details.level,
        halal_meats: p.details.halalMeats,
        alcohol_served: p.details.alcoholServed,
        pork_served: p.details.porkServed,
        details_note: p.details.note ?? null,
        created_by: uid,
      })
      .select('id')
      .single();
    if (error) throw error;
    const place = { ...p, key, sources: [] } as Place;
    if (p.source) await this.addSource(place, p.source);
    void data;
    return (await this.getPlace(key)) ?? place;
  },

  async confirm(place, verdict, note) {
    const id = await placeId(place);
    const { error } = await supabase.from('confirmations').insert({ place_id: id, verdict, note });
    if (error) throw error;
  },
  async addReview(place, rating, body) {
    const id = await placeId(place);
    const uid = await requireUid();
    const { error } = await supabase.from('reviews').upsert({ place_id: id, user_id: uid, rating, body }, { onConflict: 'place_id,user_id' });
    if (error) throw error;
  },
  async addSource(place, s) {
    const id = await placeId(place);
    const uid = await requireUid();
    const document_path = s.documentUri ? await upload('certificates', s.documentUri) : null;
    const { error } = await supabase.from('halal_sources').insert({
      place_id: id,
      type: s.type,
      certifier: s.certifier ?? null,
      certificate_number: s.certificateNumber ?? null,
      valid_until: s.validUntil || null,
      document_path,
      note: s.note ?? null,
      submitted_by: uid,
    });
    if (error) throw error;
  },
  async setDetails(place, d, muslimOwned) {
    const id = await placeId(place);
    const { error } = await supabase
      .from('places')
      .update({
        halal_level: d.level,
        halal_meats: d.halalMeats,
        alcohol_served: d.alcoholServed,
        pork_served: d.porkServed,
        details_note: d.note ?? null,
        muslim_owned: muslimOwned,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw error;
  },
  async addPhoto(place, uri, caption) {
    const id = await placeId(place);
    const storage_path = await upload('photos', uri);
    const { error } = await supabase.from('photos').insert({ place_id: id, storage_path, caption });
    if (error) throw error;
  },
  async addJummah(place, j) {
    const id = await placeId(place);
    const { error } = await supabase
      .from('jummah_times')
      .insert({ place_id: id, khutbah: j.khutbah, iqamah: j.iqamah, language: j.language, note: j.note });
    if (error) throw error;
  },

  async listSaved() {
    const uid = await requireUid();
    const { data } = await supabase
      .from('saved_places')
      .select(`places(${DETAIL_COLS},halal_sources(*))`)
      .eq('user_id', uid)
      .order('created_at', { ascending: false });
    return (data ?? []).map((r: any) => rowPlace(r.places));
  },
  async isSaved(key) {
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) return false;
    const { data } = await supabase.from('places').select('id,saved_places!inner(user_id)').eq('key', key).eq('saved_places.user_id', s.session.user.id).maybeSingle();
    return !!data;
  },
  async setSaved(place, saved) {
    const id = await placeId(place);
    const uid = await requireUid();
    if (saved) {
      const { error } = await supabase.from('saved_places').upsert({ user_id: uid, place_id: id });
      if (error) throw error;
    } else {
      await supabase.from('saved_places').delete().eq('user_id', uid).eq('place_id', id);
    }
  },
};
