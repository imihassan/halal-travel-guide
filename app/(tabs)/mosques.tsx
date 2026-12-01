import PlacesExplorer, { type Filter } from '@/components/PlacesExplorer';

const FILTERS: Filter[] = [
  { id: 'mosque', label: 'Mosques', test: (p) => p.kind === 'mosque' },
  { id: 'room', label: 'Prayer rooms', test: (p) => p.kind === 'prayer_room' },
  { id: 'jummah', label: 'Has Jummah times', test: (p) => !!p.serviceTimes },
];

export default function MosquesScreen() {
  return (
    <PlacesExplorer
      kind="mosques"
      filters={FILTERS}
      markerColor={(p) => (p.kind === 'mosque' ? '#0f6b4f' : '#b7791f')}
      empty="No mosques or prayer rooms found here yet. Try a bigger distance, or add one you know."
    />
  );
}
