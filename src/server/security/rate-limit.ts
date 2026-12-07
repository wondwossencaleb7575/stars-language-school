/**
 * Application rate limits (docs/SECURITY_ARCHITECTURE.md §B.6, decision T8):
 * fixed-window counters in PostgreSQL (public.consume_rate_limit, callable only
 * with the secret key). Subjects (IP addresses, emails, user ids) are hashed
 * before they leave this server, so the database never stores them in clear.
 *
 * Fails OPEN on an infrastructure error (logged): Supabase Auth's own limits
 * still protect the auth endpoints, and an outage must not lock every student out.
 */
import 'server-only';
import { createHash } from 'node:crypto';
import { headers } from 'next/headers';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export const LIMITS = {
  signInPerIp: { action: 'sign_in_ip', limit: 20, windowSeconds: 600 },
  signInPerEmail: { action: 'sign_in_email', limit: 8, windowSeconds: 600 },
  registerPerIp: { action: 'register_ip', limit: 6, windowSeconds: 3600 },
  recoveryPerIp: { action: 'recovery_ip', limit: 6, windowSeconds: 3600 },
  recoveryPerEmail: { action: 'recovery_email', limit: 3, windowSeconds: 3600 },
  resendPerEmail: { action: 'resend_email', limit: 3, windowSeconds: 3600 },
  contactPerIp: { action: 'contact_ip', limit: 5, windowSeconds: 3600 },
  passwordChangePerUser: { action: 'password_user', limit: 5, windowSeconds: 900 },
  avatarPerUser: { action: 'avatar_user', limit: 10, windowSeconds: 3600 },
  enrollPerUser: { action: 'enroll_user', limit: 30, windowSeconds: 600 },
} as const;

export type LimitName = keyof typeof LIMITS;

export function rateLimitBucket(action: string, subject: string): string {
  const digest = createHash('sha256').update(`${action}\u0000${subject.toLowerCase()}`).digest('base64url');
  return `${action}:${digest}`;
}

/** The client's IP as reported by the hosting platform's edge (Vercel sets x-forwarded-for). */
export async function clientIp(): Promise<string> {
  const h = await headers();
  return h.get('x-real-ip')?.trim() || h.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

/** Counts one attempt. Returns false when the limit for this window is used up. */
export async function consume(name: LimitName, subject: string): Promise<boolean> {
  const { action, limit, windowSeconds } = LIMITS[name];
  try {
    const { data, error } = await createSupabaseAdminClient().rpc('consume_rate_limit', {
      p_bucket: rateLimitBucket(action, subject),
      p_limit: limit,
      p_window_seconds: windowSeconds,
    });
    if (error) {
      console.error(`[rate-limit] ${action} check failed (${error.code ?? 'unknown'}); allowing`);
      return true;
    }
    return data === true;
  } catch (err) {
    console.error(`[rate-limit] ${action} check failed (${err instanceof Error ? err.name : 'error'}); allowing`);
    return true;
  }
}

/** Consumes every limit; all are counted, and the attempt is allowed only if all pass. */
export async function consumeAll(checks: Array<[LimitName, string]>): Promise<boolean> {
  const results = await Promise.all(checks.map(([name, subject]) => consume(name, subject)));
  return results.every(Boolean);
}
