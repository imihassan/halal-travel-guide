export type LatLon = { lat: number; lon: number };

export type PlaceKind =
  | 'restaurant'
  | 'fast_food'
  | 'cafe'
  | 'shop'
  | 'butcher'
  | 'mosque'
  | 'prayer_room';

/** Who says a place is halal. Shown to users so they can judge for themselves. */
export type HalalSourceType = 'certifier' | 'owner' | 'community' | 'import';

export type HalalSource = {
  id: string;
  type: HalalSourceType;
  /** For certifier: body name such as HMC, IFANCA, JAKIM. For import: OpenStreetMap or Google. */
  certifier?: string | null;
  certificateNumber?: string | null;
  /** ISO date (YYYY-MM-DD) the certificate expires. */
  validUntil?: string | null;
  /** Public URL of an uploaded certificate image or PDF. */
  documentUrl?: string | null;
  note?: string | null;
  submittedBy?: string | null;
  /** Link to the listing on the provider's site (Google Maps, Foursquare, Yelp). */
  url?: string | null;
  createdAt: string;
};

export type HalalLevel = 'fully_halal' | 'halal_options' | 'unknown';

/** What exactly is halal at the place. */
export type HalalDetails = {
  level: HalalLevel;
  /** e.g. ['chicken'] for "chicken only". Empty means not stated. */
  halalMeats: string[];
  alcoholServed: boolean | null;
  porkServed: boolean | null;
  note?: string | null;
};

export type Confirmation = {
  id: string;
  verdict: 'halal' | 'not_halal' | 'changed';
  note?: string | null;
  userName: string;
  createdAt: string;
};

export type Review = {
  id: string;
  rating: number;
  body: string;
  userName: string;
  createdAt: string;
};

export type Photo = { id: string; url: string; caption?: string | null; userName: string };

export type JummahTime = {
  id: string;
  khutbah: string; // "13:15"
  iqamah?: string | null;
  language?: string | null;
  note?: string | null;
  updatedAt: string;
};

export type Place = {
  /** Stable key: "osm/node/123" for OpenStreetMap, "c/<uuid>" for places added in the app. */
  key: string;
  kind: PlaceKind;
  name: string;
  lat: number;
  lon: number;
  address?: string;
  cuisine?: string;
  phone?: string;
  website?: string;
  openingHours?: string;
  /** OSM service_times for mosques, raw. */
  serviceTimes?: string;
  muslimOwned: boolean | null;
  /** Not tagged halal, but likely: its name mentions halal, or its cuisine is usually halal. */
  possible?: 'name' | 'description' | 'cuisine';
  /** Found only on Google: their terms do not allow showing it on a non-Google map, so it is list-only. */
  listOnly?: boolean;
  details: HalalDetails;
  sources: HalalSource[];
  /** Community stats, filled in from the backend. */
  stats?: PlaceStats;
};

export type PlaceStats = {
  rating: number | null;
  reviewCount: number;
  confirmCount: number;
  /** People saying it is not halal (any more). */
  disputeCount: number;
  lastConfirmedAt: string | null;
};

export type PlaceExtras = {
  confirmations: Confirmation[];
  reviews: Review[];
  photos: Photo[];
  jummah: JummahTime[];
};

/** Community data merged on top of OpenStreetMap data. */
export type CommunityInfo = {
  muslimOwned: boolean | null;
  details: HalalDetails | null;
  sources: HalalSource[];
  stats: PlaceStats;
};

export type User = {
  id: string;
  name: string;
  email?: string | null;
  plan: 'free' | 'premium';
};
