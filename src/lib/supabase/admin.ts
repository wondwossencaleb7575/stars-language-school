/**
 * PRIVILEGED Supabase client (secret / service-role key). It BYPASSES Row Level
 * Security, so it is reserved for trusted system work that has already been
 * authorized on the server:
 *   - fulfilling a payment after server-to-server provider verification (Phase 4)
 *   - processing signed webhooks (Chapa, Cloudflare Stream)
 *   - scheduled jobs (membership expiry, reminders, reconciliation)
 *   - Auth admin actions (suspension bans, administrator provisioning)
 *
 * Never use it to serve a user's own reads or writes: use createSupabaseServerClient().
 * Every privileged mutation made on behalf of an administrator writes an
 * admin_audit_logs row naming that administrator.
 */
import 'server-only';
import { createClient } from '@supabase/supabase-js';
import { getPublicEnv } from '@/lib/env/public';
import { getServerEnv } from '@/lib/env/server';
import type { Database } from '@/types/database';

export function createSupabaseAdminClient() {
  return createClient<Database>(getPublicEnv().NEXT_PUBLIC_SUPABASE_URL, getServerEnv().SUPABASE_SECRET_KEY, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
