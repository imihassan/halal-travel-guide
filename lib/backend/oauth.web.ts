import type { SupabaseClient } from '@supabase/supabase-js';
import type { OAuthProvider } from './types';

/** Web sign-in: redirect to Google/Apple and come back to this page. */
export async function signInWithOAuthFlow(supabase: SupabaseClient, provider: OAuthProvider) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: window.location.href.split(/[?#]/)[0] },
  });
  if (error) throw error;
}
