import PlacesExplorer, { type Category, type Filter } from '@/components/PlacesExplorer';
import { activeCertifier, trustOf } from '@/lib/halal';

const isShop = (k: string) => k === 'butcher' || k === 'shop';

const CATEGORIES: Category[] = [
  { id: 'restaurants', label: 'Restaurants', test: (p) => !isShop(p.kind), providerType: 'restaurants' },
  {
    id: 'meat',
    label: 'Halal meat shops',
    test: (p) => isShop(p.kind),
    providerType: 'meat',
    empty: 'No halal butchers or grocers found here yet. Try a bigger distance, or add one you know.',
  },
];

const FILTERS: Filter[] = [
  { id: 'certified', label: 'Certified', test: (p) => !!activeCertifier(p) },
  { id: 'owner', label: 'Owner says', test: (p) => p.sources.some((s) => s.type === 'owner') },
  { id: 'confirmed', label: 'User confirmed', test: (p) => (p.stats?.confirmCount ?? 0) > 0 },
  { id: 'muslim', label: 'Muslim-owned', test: (p) => p.muslimOwned === true },
  { id: 'fully', label: 'Fully halal', test: (p) => p.details.level === 'fully_halal' },
  { id: 'options', label: 'Halal options', test: (p) => p.details.level === 'halal_options' },
  { id: 'noalcohol', label: 'No alcohol', test: (p) => p.details.alcoholServed === false },
  { id: 'tagged', label: 'Hide "maybe halal"', test: (p) => trustOf(p) !== 'possible' },
];

export default function FoodScreen() {
  return (
    <PlacesExplorer
      kind="food"
      categories={CATEGORIES}
      filters={FILTERS}
      empty="No halal places found here yet. Try a bigger distance, another city, or add one you know."
      filterHint="Certificates and Muslim-owned details are added by owners and travellers, so many places don't have them yet. Open a place to add what you know."
    />
  );
}
