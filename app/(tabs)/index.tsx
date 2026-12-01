import PlacesExplorer, { type Filter } from '@/components/PlacesExplorer';
import { activeCertifier, trustOf } from '@/lib/halal';

const FILTERS: Filter[] = [
  { id: 'tagged', label: 'Hide "maybe halal"', test: (p) => trustOf(p) !== 'possible' },
  { id: 'certified', label: 'Certified', test: (p) => !!activeCertifier(p) },
  { id: 'muslim', label: 'Muslim-owned', test: (p) => p.muslimOwned === true },
  { id: 'fully', label: 'Fully halal', test: (p) => p.details.level === 'fully_halal' },
  { id: 'options', label: 'Halal options', test: (p) => p.details.level === 'halal_options' },
  { id: 'noalcohol', label: 'No alcohol', test: (p) => p.details.alcoholServed === false },
  { id: 'confirmed', label: 'Confirmed by users', test: (p) => (p.stats?.confirmCount ?? 0) > 0 },
];

export default function FoodScreen() {
  return (
    <PlacesExplorer
      kind="food"
      filters={FILTERS}
      empty="No halal places found here yet. Try a bigger distance, another city, or add one you know."
      filterHint="Certificates and Muslim-owned details are added by owners and travellers, so many places don't have them yet. Open a place to add what you know."
    />
  );
}
