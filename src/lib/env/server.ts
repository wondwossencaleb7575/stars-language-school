/**
 * Server-only secrets. Importing this file from a Client Component fails the build
 * (`server-only`). Values are validated on first use; an integration whose keys
 * are absent reports itself as "not configured" instead of pretending to work.
 */
import 'server-only';
import { z } from 'zod';

const optionalSecret = z
  .string()
  .min(1)
  .optional()
  .or(z.literal('').transform(() => undefined));

const serverEnvSchema = z.object({
  SUPABASE_SECRET_KEY: z.string().min(20),

  // Phase 4: payments
  CHAPA_SECRET_KEY: optionalSecret,
  CHAPA_WEBHOOK_SECRET: optionalSecret,

  // Phase 5: video
  CLOUDFLARE_ACCOUNT_ID: optionalSecret,
  CLOUDFLARE_STREAM_API_TOKEN: optionalSecret,
  CLOUDFLARE_STREAM_SIGNING_KEY_ID: optionalSecret,
  CLOUDFLARE_STREAM_SIGNING_KEY_JWK: optionalSecret,
  CLOUDFLARE_STREAM_WEBHOOK_SECRET: optionalSecret,

  // Scheduled jobs (Vercel Cron sends "Authorization: Bearer $CRON_SECRET")
  CRON_SECRET: optionalSecret,
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

let cached: ServerEnv | undefined;

export function getServerEnv(): ServerEnv {
  cached ??= serverEnvSchema.parse(process.env);
  return cached;
}

export const integrations = {
  chapaConfigured: () => Boolean(getServerEnv().CHAPA_SECRET_KEY && getServerEnv().CHAPA_WEBHOOK_SECRET),
  streamConfigured: () => {
    const env = getServerEnv();
    return Boolean(
      env.CLOUDFLARE_ACCOUNT_ID &&
        env.CLOUDFLARE_STREAM_API_TOKEN &&
        env.CLOUDFLARE_STREAM_SIGNING_KEY_ID &&
        env.CLOUDFLARE_STREAM_SIGNING_KEY_JWK,
    );
  },
};
