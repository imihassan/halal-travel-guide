import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PrayerTimes, Qibla } from 'adhan';
import type { LatLon } from './types';

export const PRAYERS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerName = (typeof PRAYERS)[number];
export const PRAYER_LABEL: Record<PrayerName, string> = {
  fajr: 'Fajr',
  sunrise: 'Sunrise',
  dhuhr: 'Dhuhr',
  asr: 'Asr',
  maghrib: 'Maghrib',
  isha: 'Isha',
};

export const METHODS = {
  auto: 'Automatic for this country',
  MuslimWorldLeague: 'Muslim World League',
  NorthAmerica: 'ISNA (North America)',
  Egyptian: 'Egyptian General Authority',
  Karachi: 'University of Islamic Sciences, Karachi',
  UmmAlQura: 'Umm al-Qura, Makkah',
  Dubai: 'Dubai',
  Qatar: 'Qatar',
  Kuwait: 'Kuwait',
  Singapore: 'Singapore / Malaysia / Indonesia',
  Turkey: 'Diyanet, Turkey',
  Tehran: 'Tehran',
  MoonsightingCommittee: 'Moonsighting Committee',
} as const;
export type MethodKey = keyof typeof METHODS;

/** Common local convention by country code. */
const COUNTRY_METHOD: Record<string, Exclude<MethodKey, 'auto'>> = {
  US: 'NorthAmerica', CA: 'NorthAmerica',
  GB: 'MoonsightingCommittee', IE: 'MoonsightingCommittee',
  SA: 'UmmAlQura', YE: 'UmmAlQura', BH: 'UmmAlQura',
  AE: 'Dubai', OM: 'Dubai', QA: 'Qatar', KW: 'Kuwait',
  EG: 'Egyptian', SD: 'Egyptian', LY: 'Egyptian', SY: 'Egyptian', LB: 'Egyptian', IQ: 'Egyptian', JO: 'Egyptian', MA: 'Egyptian', DZ: 'Egyptian', TN: 'Egyptian',
  PK: 'Karachi', IN: 'Karachi', BD: 'Karachi', AF: 'Karachi',
  MY: 'Singapore', SG: 'Singapore', ID: 'Singapore', BN: 'Singapore',
  TR: 'Turkey', IR: 'Tehran',
};

/** Countries where Hanafi Asr is the usual default. */
const HANAFI_DEFAULT = new Set(['PK', 'IN', 'BD', 'AF', 'TR']);

export type PrayerSettings = { method: MethodKey; madhab: 'auto' | 'shafi' | 'hanafi' };

export function resolveMethod(s: PrayerSettings, countryCode?: string) {
  const method = s.method === 'auto' ? (countryCode && COUNTRY_METHOD[countryCode]) || 'MuslimWorldLeague' : s.method;
  const madhab = s.madhab === 'auto' ? (countryCode && HANAFI_DEFAULT.has(countryCode) ? 'hanafi' : 'shafi') : s.madhab;
  return { method, madhab } as const;
}

export function prayerTimes(p: LatLon, date: Date, s: PrayerSettings, countryCode?: string) {
  const coords = new Coordinates(p.lat, p.lon);
  const r = resolveMethod(s, countryCode);
  const params = CalculationMethod[r.method]();
  params.madhab = r.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = HighLatitudeRule.recommended(coords);
  const t = new PrayerTimes(coords, date, params);
  return {
    times: { fajr: t.fajr, sunrise: t.sunrise, dhuhr: t.dhuhr, asr: t.asr, maghrib: t.maghrib, isha: t.isha } as Record<PrayerName, Date>,
    method: r.method,
    madhab: r.madhab,
  };
}

/** Next prayer from now (rolls over to tomorrow's Fajr after Isha). */
export function nextPrayer(p: LatLon, s: PrayerSettings, countryCode?: string, now = new Date()) {
  const today = prayerTimes(p, now, s, countryCode).times;
  for (const name of PRAYERS) {
    if (name === 'sunrise') continue;
    if (today[name] > now) return { name, at: today[name] };
  }
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return { name: 'fajr' as PrayerName, at: prayerTimes(p, tomorrow, s, countryCode).times.fajr };
}

export function qiblaBearing(p: LatLon) {
  return Qibla(new Coordinates(p.lat, p.lon));
}

export function formatTime(d: Date) {
  return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function formatCountdown(ms: number) {
  const m = Math.max(0, Math.round(ms / 60000));
  const h = Math.floor(m / 60);
  return h ? `${h} h ${m % 60} min` : `${m} min`;
}

/** Hijri date using the device calendar (Umm al-Qura where supported). */
export function hijriDate(d = new Date()) {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric' }).format(d);
  } catch {
    return '';
  }
}
