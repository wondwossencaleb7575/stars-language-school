/**
 * Anonymous, cookie-less Supabase client for PUBLIC catalog data (courses, plans,
 * FAQ, public settings). It never carries a user session, so its results are the
 * same for everyone and can be cached safely (see src/server/db/*). Row Level
 * Security applies exactly as for a visitor.
 */
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getPublicEnv } from '@/lib/env/public';
import type { Database } from '@/types/database';

export function createSupabasePublicClient() {
  const env = getPublicEnv();
  return createClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
