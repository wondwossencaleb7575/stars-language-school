/**
 * Supabase client for Server Components, Server Actions and Route Handlers,
 * acting AS THE SIGNED-IN USER (their session cookie). Row Level Security applies,
 * so this is the default client for everything a user does, administrators included.
 *
 * Session refresh on navigation happens in src/proxy.ts. Server Components cannot
 * write cookies, so a refresh there is ignored and the proxy handles it.
 */
import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getPublicEnv } from '@/lib/env/public';
import type { Database } from '@/types/database';
import { sessionCookieOptions } from './cookie-options';

export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy
          // refreshes the session cookie on the next request instead.
        }
      },
    },
  });
}
