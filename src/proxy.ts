/**
 * Runs before every page request (Next.js 16 "proxy", formerly middleware).
 *
 * 1. Keeps the Supabase session fresh: an expired access token is refreshed and
 *    the new HttpOnly cookies are written to the response.
 * 2. Convenience redirects: visitors away from /dashboard to sign in, signed-in
 *    students away from the sign-in and registration pages.
 *
 * This is NOT the security boundary: every protected page and Server Action
 * checks the session again on the server, and the database enforces RLS.
 * Requests without a Supabase session cookie skip the Auth call entirely, so
 * public pages stay fast for visitors.
 */
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { sessionCookieOptions } from '@/lib/supabase/cookie-options';
import { safeRedirectPath } from '@/lib/validation/common';

const PROTECTED_PREFIXES = ['/dashboard'];
const GUEST_ONLY = ['/login', '/register'];

function isProtected(path: string) {
  return PROTECTED_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`));
}

function hasSessionCookie(request: NextRequest) {
  return request.cookies.getAll().some((c) => c.name.startsWith('sb-') && c.name.includes('-auth-token'));
}

function redirectTo(request: NextRequest, pathname: string, from: NextResponse, params?: Record<string, string>) {
  const target = request.nextUrl.clone();
  target.pathname = pathname;
  target.search = '';
  for (const [k, v] of Object.entries(params ?? {})) target.searchParams.set(k, v);
  const response = NextResponse.redirect(target);
  // keep any refreshed session cookies and their no-store headers
  for (const cookie of from.cookies.getAll()) response.cookies.set(cookie);
  const cacheControl = from.headers.get('cache-control');
  if (cacheControl) response.headers.set('cache-control', cacheControl);
  return response;
}

export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  let response = NextResponse.next({ request });

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!hasSessionCookie(request) || !url || !key) {
    if (isProtected(path)) {
      return redirectTo(request, '/login', response, { next: `${path}${request.nextUrl.search}` });
    }
    return response;
  }

  const supabase = createServerClient(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        for (const [k, v] of Object.entries(headers)) response.headers.set(k, v);
      },
    },
  });

  // Verifies the access token (locally with asymmetric signing keys, otherwise
  // with the Auth server) and refreshes it when needed.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims?.sub);

  if (!signedIn && isProtected(path)) {
    return redirectTo(request, '/login', response, { next: `${path}${request.nextUrl.search}` });
  }
  if (signedIn && GUEST_ONLY.includes(path)) {
    const next = new URL(safeRedirectPath(request.nextUrl.searchParams.get('next'), '/dashboard'), request.nextUrl.origin);
    return redirectTo(request, next.pathname, response, Object.fromEntries(next.searchParams));
  }
  return response;
}

export const config = {
  matcher: [
    // Everything except static assets and image optimisation.
    '/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|woff2?)$).*)',
  ],
};
