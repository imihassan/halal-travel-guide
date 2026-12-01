import type {
  CommunityInfo,
  Confirmation,
  HalalDetails,
  HalalSource,
  JummahTime,
  LatLon,
  Photo,
  Place,
  PlaceExtras,
  Review,
  User,
} from '../types';

export type NewSource = Omit<HalalSource, 'id' | 'createdAt' | 'submittedBy'> & { documentUri?: string | null };
export type NewPlace = Omit<Place, 'key' | 'sources' | 'stats'> & { source?: NewSource | null };

export type OAuthProvider = 'google' | 'apple';

export interface Backend {
  mode: 'supabase' | 'local';

  // ---- auth ----
  getUser(): Promise<User | null>;
  onAuthChange(cb: (u: User | null) => void): () => void;
  signInWithEmail(email: string, password: string): Promise<void>;
  signUpWithEmail(email: string, password: string, name: string): Promise<{ needsConfirmation: boolean }>;
  signInWithProvider(p: OAuthProvider): Promise<void>;
  signOut(): Promise<void>;

  // ---- reading ----
  /** Community data for many places at once, keyed by place key. */
  getCommunity(keys: string[]): Promise<Record<string, CommunityInfo>>;
  getExtras(key: string): Promise<PlaceExtras>;
  /** Places added by users in the app (not in OpenStreetMap). */
  getUserPlaces(center: LatLon, radiusM: number): Promise<Place[]>;
  getPlace(key: string): Promise<Place | null>;

  // ---- writing (sign-in required) ----
  addPlace(p: NewPlace): Promise<Place>;
  confirm(place: Place, verdict: Confirmation['verdict'], note: string): Promise<void>;
  addReview(place: Place, rating: number, body: string): Promise<void>;
  addSource(place: Place, s: NewSource): Promise<void>;
  setDetails(place: Place, d: HalalDetails, muslimOwned: boolean | null): Promise<void>;
  addPhoto(place: Place, uri: string, caption: string): Promise<void>;
  addJummah(place: Place, j: Omit<JummahTime, 'id' | 'updatedAt'>): Promise<void>;

  // ---- saved places ----
  listSaved(): Promise<Place[]>;
  isSaved(key: string): Promise<boolean>;
  setSaved(place: Place, saved: boolean): Promise<void>;
}

export type { Photo, Review };
