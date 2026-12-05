/**
 * Environment values that are safe in the browser (NEXT_PUBLIC_*). Next.js inlines
 * them at build time, so each one must be read as a literal `process.env.NAME`.
 * Never add a secret here; the ESLint config rejects NEXT_PUBLIC_*SECRET* names.
 */
import { z } from 'zod';

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SITE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE: z
    .string()
    .regex(/^[a-z0-9]{6,64}$/i)
    .optional(),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;

let cached: PublicEnv | undefined;

/** Validated on first use (not at import), so builds without a .env still work. */
export function getPublicEnv(): PublicEnv {
  cached ??= publicEnvSchema.parse({
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE: process.env.NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE || undefined,
  });
  return cached;
}
