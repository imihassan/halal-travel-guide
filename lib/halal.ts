import type { HalalSource, Place } from './types';

export type Trust = 'certified' | 'owner' | 'community' | 'unverified' | 'possible' | 'disputed';

export const TRUST_LABEL: Record<Trust, string> = {
  certified: 'Certified',
  owner: 'Owner declared',
  community: 'Community confirmed',
  unverified: 'Unverified',
  possible: 'Maybe halal',
  disputed: 'Disputed',
};

export const TRUST_COLOR: Record<Trust, string> = {
  certified: '#0f7b4a',
  owner: '#0b7285',
  community: '#3858c4',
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
  return place.possible ? 'possible' : 'unverified';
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

export const KNOWN_CERTIFIERS = [
  'HMC (UK)',
  'HFA (UK)',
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
