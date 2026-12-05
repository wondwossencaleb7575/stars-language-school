/**
 * Shared input validation (zod). Every server action, route handler and webhook
 * validates its input with a schema before doing anything else; the database
 * CHECK constraints repeat the critical rules as a second line of defence.
 */
import { z } from 'zod';

export const uuidSchema = z.uuid();

export const slugSchema = z
  .string()
  .max(100)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and single hyphens.');

export const emailSchema = z.string().trim().toLowerCase().max(254).pipe(z.email());

/**
 * Length-based password rule (NIST SP 800-63B style: no forced composition rules).
 * Keep in step with Supabase Auth → Providers → Email → minimum password length.
 */
export const passwordSchema = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(128, 'Use at most 128 characters.');

/** Our payment reference sent to providers (matches payments.tx_ref CHECK). */
export const txRefSchema = z.string().regex(/^[A-Za-z0-9._-]{8,64}$/);

/**
 * A same-site path for post-login redirects ("?next=/dashboard"). Rejects
 * absolute URLs, protocol-relative "//host" and "/\host" tricks: no open redirects.
 */
export const internalPathSchema = z
  .string()
  .max(500)
  .refine((p) => p.startsWith('/') && !p.startsWith('//') && !p.startsWith('/\\') && !/[\u0000-\u001f]/.test(p), {
    message: 'Must be a path on this site.',
  });

/** Returns a safe internal path, or the fallback. */
export function safeRedirectPath(candidate: unknown, fallback = '/'): string {
  const parsed = internalPathSchema.safeParse(candidate);
  return parsed.success ? parsed.data : fallback;
}
