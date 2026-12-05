'use client';
/**
 * Supabase client for Client Components. Uses only the public URL and publishable
 * key; every query is limited by Row Level Security to what the signed-in user
 * (or a visitor) may see. Never import secrets or the admin client here.
 */
import { createBrowserClient } from '@supabase/ssr';
import { getPublicEnv } from '@/lib/env/public';

export function createSupabaseBrowserClient() {
  const env = getPublicEnv();
  return createBrowserClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY);
}
