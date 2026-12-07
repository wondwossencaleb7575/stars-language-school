/**
 * Email link landing (sign-up confirmation, password recovery, email change).
 *
 * The project's email templates (supabase/templates, docs/AUTHENTICATION.md) link
 * here with ?token_hash=...&type=..., which works on any device or browser.
 * A ?code=... link (Supabase's default template, PKCE) is accepted as well.
 * On success the session cookies are set and the student continues; otherwise
 * they are sent to sign in with a fixed, non-technical notice.
 */
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { safeRedirectPath } from '@/lib/validation/common';

const typeSchema = z.enum(['email', 'signup', 'recovery', 'email_change', 'invite', 'magiclink']);

const DEFAULT_NEXT: Record<z.infer<typeof typeSchema>, string> = {
  email: '/dashboard?welcome=1',
  signup: '/dashboard?welcome=1',
  invite: '/dashboard?welcome=1',
  magiclink: '/dashboard',
  recovery: '/reset-password',
  email_change: '/dashboard/profile?notice=email-changed',
};

export async function GET(request: NextRequest) {
  const url = request.nextUrl;
  const tokenHash = url.searchParams.get('token_hash');
  const type = typeSchema.safeParse(url.searchParams.get('type'));
  const code = url.searchParams.get('code');
  const requestedNext = url.searchParams.get('next');
  const supabase = await createSupabaseServerClient();

  const to = (path: string) => NextResponse.redirect(new URL(path, url.origin));

  if (tokenHash && /^[A-Za-z0-9_-]{10,200}$/.test(tokenHash) && type.success) {
    const { error } = await supabase.auth.verifyOtp({ type: type.data, token_hash: tokenHash });
    if (!error) {
      // Recovery always continues to the reset form, whatever "next" says.
      const next = type.data === 'recovery' ? '/reset-password' : safeRedirectPath(requestedNext, DEFAULT_NEXT[type.data]);
      return to(next);
    }
    return to(type.data === 'recovery' ? '/forgot-password?notice=link-invalid' : '/login?notice=link-invalid');
  }

  if (code && /^[A-Za-z0-9_-]{10,200}$/.test(code)) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return to(safeRedirectPath(requestedNext, '/dashboard'));
  }

  return to('/login?notice=link-invalid');
}
