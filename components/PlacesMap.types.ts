import type { LatLon } from '@/lib/types';

export type MapMarker = { key: string; lat: number; lon: number; title: string; color: string };

export type PlacesMapProps = {
  center: LatLon;
  markers: MapMarker[];
  selectedKey?: string | null;
  onSelect?: (key: string) => void;
  /** Long-press / click on empty map, used to pick a location when adding a place. */
  onPick?: (p: LatLon) => void;
  you?: LatLon | null;
  zoom?: number;
};
