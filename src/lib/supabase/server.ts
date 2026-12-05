/**
 * Supabase client for Server Components, Server Actions and Route Handlers,
 * acting AS THE SIGNED-IN USER (their session cookie). Row Level Security applies,
 * so this is the default client for everything a user does, administrators included.
 *
 * Session refresh on navigation is added with proxy.ts in Phase 2 (authentication).
 */
import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getPublicEnv } from '@/lib/env/public';

export async function createSupabaseServerClient() {
  const env = getPublicEnv();
  const cookieStore = await cookies();

  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Called from a Server Component, where cookies are read-only. The proxy
          // (Phase 2) refreshes the session cookie on the next request instead.
        }
      },
    },
  });
}
