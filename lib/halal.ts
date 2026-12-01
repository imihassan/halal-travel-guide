import type { HalalSource, Place } from './types';

export type Trust = 'certified' | 'owner' | 'community' | 'listed' | 'unverified' | 'possible' | 'disputed';

export const PROVIDERS = ['Google', 'Foursquare', 'Yelp'];

export const TRUST_LABEL: Record<Trust, string> = {
  certified: 'Certified',
  owner: 'Owner declared',
  community: 'User confirmed',
  listed: 'Listed online',
  unverified: 'Unverified',
  possible: 'Maybe halal',
  disputed: 'Disputed',
};

export const TRUST_COLOR: Record<Trust, string> = {
  certified: '#0f7b4a',
  owner: '#0b7285',
  community: '#3858c4',
  listed: '#6b5bd2',
  unverified: '#7a7f87',
  possible: '#b7791f',
  disputed: '#c0392b',
};

export function isExpired(s: HalalSource, today = new Date()) {
  if (!s.validUntil) return false;
  return new Date(s.validUntil + 'T23:59:59') < today;
}

export function activeCertifier(place: Place): HalalSource | undefined {
  return place.sources.find((s) => s.type === 'certifier' && !isExpired(s));
}

/** The strongest evidence wins. */
export function trustOf(place: Place): Trust {
  const notHalal = place.stats?.disputeCount ?? 0;
  if (activeCertifier(place)) return 'certified';
  if (place.sources.some((s) => s.type === 'owner')) return 'owner';
  const confirms = place.stats?.confirmCount ?? 0;
  if (notHalal > 0 && notHalal >= confirms) return 'disputed';
  if (confirms > 0) return 'community';
  const tagged = place.details.level !== 'unknown' && place.sources.some((s) => s.type === 'import' && s.certifier === 'OpenStreetMap');
  if (!tagged && place.sources.some((s) => s.type === 'import' && PROVIDERS.includes(s.certifier ?? ''))) return 'listed';
  return place.possible ? 'possible' : 'unverified';
}

/** Badge text: like TRUST_LABEL, but names the website for listings ("From Google"). */
export function trustLabel(place: Place): string {
  const t = trustOf(place);
  if (t === 'listed') {
    const p = place.sources.find((s) => PROVIDERS.includes(s.certifier ?? ''));
    return `From ${p?.certifier}`;
  }
  return TRUST_LABEL[t];
}

export function trustSummary(place: Place): string {
  const t = trustOf(place);
  const cert = activeCertifier(place);
  if (t === 'certified' && cert) return `Certified by ${cert.certifier}`;
  if (t === 'owner') return 'Owner says halal';
  if (t === 'community') {
    const n = place.stats?.confirmCount ?? 0;
    return `${n} ${n === 1 ? 'person confirms' : 'people confirm'} halal`;
  }
  if (t === 'disputed') return 'Users disagree, check before eating';
  if (t === 'listed') {
    const names = [...new Set(place.sources.filter((s) => PROVIDERS.includes(s.certifier ?? '')).map((s) => s.certifier))];
    return `Found searching "halal" on ${names.join(' and ')}. Not confirmed yet`;
  }
  if (t === 'possible')
    return place.possible === 'name'
      ? 'Name mentions halal, not confirmed yet'
      : place.possible === 'description'
        ? 'Description mentions halal, not confirmed yet'
        : `${place.cuisine ? place.cuisine[0].toUpperCase() + place.cuisine.slice(1) : 'This'} food is often halal. Ask before ordering`;
  const imp = place.sources.find((s) => s.type === 'import');
  return imp ? `From ${imp.certifier}, not checked yet` : 'Not checked yet';
}

export function whatIsHalal(place: Place): string[] {
  const d = place.details;
  const out: string[] = [];
  if (d.level === 'fully_halal') out.push('Fully halal menu');
  if (d.level === 'halal_options') out.push('Some halal options');
  if (d.halalMeats.length) out.push(`Halal meat: ${d.halalMeats.join(', ')}`);
  if (d.alcoholServed === true) out.push('Alcohol served');
  if (d.alcoholServed === false) out.push('No alcohol');
  if (d.porkServed === true) out.push('Pork served');
  if (d.porkServed === false) out.push('No pork');
  return out;
}

/** Certifier websites, so people can check a certificate themselves. */
export const CERTIFIER_SITES: Record<string, string> = {
  HMC: 'https://halalhmc.org',
  HFA: 'https://www.hfauk.org',
  IFANCA: 'https://www.ifanca.org',
  HMA: 'https://www.hmacanada.org',
  JAKIM: 'https://www.halal.gov.my',
  MUIS: 'https://www.muis.gov.sg',
};
export function certifierSite(name?: string | null) {
  if (!name) return null;
  const k = Object.keys(CERTIFIER_SITES).find((c) => name.toUpperCase().includes(c));
  return k ? { name: k, url: CERTIFIER_SITES[k] } : null;
}

export const KNOWN_CERTIFIERS = [
  'HMC (UK)',
  'HFA (UK)',
  'HMA (Canada)',
  'IFANCA (USA)',
  'ISNA Halal (USA/Canada)',
  'JAKIM (Malaysia)',
  'MUIS (Singapore)',
  'MUI / BPJPH (Indonesia)',
  'ESMA (UAE)',
  'SFDA (Saudi Arabia)',
  'AFIC (Australia)',
  'HIC (Canada)',
  'Other',
];
