import { HAS_SUPABASE } from '../config';
import { localBackend } from './local';
import type { Backend } from './types';

// Supabase is only loaded when configured, so demo mode has no server dependency.
export const backend: Backend = HAS_SUPABASE ? require('./supabase').supabaseBackend : localBackend;
export type { Backend, NewPlace, NewSource } from './types';
