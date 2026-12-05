/**
 * HTTP security headers for every response (applied in next.config.ts).
 *
 * Phase 1 baseline. The Content-Security-Policy allows 'unsafe-inline' scripts
 * because Next.js injects inline bootstrap scripts; Phase 6 replaces it with a
 * per-request nonce issued by proxy.ts (see docs/SECURITY_ARCHITECTURE.md §B.8).
 *
 * This module is imported by next.config.ts, so it must not use the "@/" alias
 * or any server-only module.
 */

export interface SecurityHeaderOptions {
  /** `next dev` needs 'unsafe-eval' for fast refresh and must not send HSTS. */
  isDev: boolean;
  /** NEXT_PUBLIC_SUPABASE_URL: Auth, REST and Storage calls from the browser. */
  supabaseUrl?: string | undefined;
  /** NEXT_PUBLIC_CLOUDFLARE_STREAM_CUSTOMER_CODE: the protected video player and thumbnails. */
  streamCustomerCode?: string | undefined;
}

export interface Header {
  key: string;
  value: string;
}

/** Returns `https://host[:port]` for a valid https URL (http allowed for localhost), else null. */
export function safeOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.protocol === 'https:' || (local && u.protocol === 'http:')) return u.origin;
    return null;
  } catch {
    return null;
  }
}

/** Cloudflare Stream customer subdomain, only if the code is a plain identifier. */
export function streamOrigin(customerCode: string | undefined): string | null {
  if (!customerCode || !/^[a-z0-9]{6,64}$/i.test(customerCode)) return null;
  return `https://customer-${customerCode.toLowerCase()}.cloudflarestream.com`;
}

export function buildContentSecurityPolicy(options: SecurityHeaderOptions): string {
  const supabase = safeOrigin(options.supabaseUrl);
  const supabaseRealtime = supabase ? supabase.replace(/^http/, 'ws') : null;
  const stream = streamOrigin(options.streamCustomerCode);

  const directives: Record<string, Array<string | null>> = {
    'default-src': ["'self'"],
    'script-src': ["'self'", "'unsafe-inline'", options.isDev ? "'unsafe-eval'" : null],
    'style-src': ["'self'", "'unsafe-inline'"],
    'img-src': ["'self'", 'data:', 'blob:', supabase, stream],
    'font-src': ["'self'"],
    'connect-src': ["'self'", supabase, supabaseRealtime],
    'media-src': ["'self'", 'blob:', stream],
    'frame-src': stream ? [stream] : ["'none'"],
    'worker-src': ["'self'", 'blob:'],
    'object-src': ["'none'"],
    'base-uri': ["'self'"],
    'form-action': ["'self'"],
    'frame-ancestors': ["'none'"],
  };

  const parts = Object.entries(directives).map(
    ([name, values]) => `${name} ${values.filter((v): v is string => Boolean(v)).join(' ')}`,
  );
  if (!options.isDev) parts.push('upgrade-insecure-requests');
  return parts.join('; ');
}

export function securityHeaders(options: SecurityHeaderOptions): Header[] {
  const headers: Header[] = [
    { key: 'Content-Security-Policy', value: buildContentSecurityPolicy(options) },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'X-Frame-Options', value: 'DENY' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
    },
  ];
  if (!options.isDev) {
    // Two years. "preload" is a separate, hard-to-undo decision for the production domain.
    headers.push({ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' });
  }
  return headers;
}
