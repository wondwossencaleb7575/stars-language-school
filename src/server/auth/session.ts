/**
 * Who is signed in, checked on the server.
 *
 * getUser() validates the session with Supabase Auth (never just the decoded
 * cookie). React cache() makes it run once per request however many components
 * ask. Every protected page and every Server Action calls requireStudent() /
 * getCurrentUser() itself: the proxy's redirect is only a convenience.
 */
import 'server-only';
import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { AccountStatus, StoredRole } from '@/types/domain';

export const getCurrentUser = cache(async () => {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  return data.user;
});

export interface StudentProfile {
  id: string;
  email: string | null;
  fullName: string | null;
  displayName: string | null;
  phone: string | null;
  avatarPath: string | null;
  accountStatus: AccountStatus;
  createdAt: string;
  termsVersion: string | null;
  termsAcceptedAt: string | null;
}

export interface StudentContext {
  userId: string;
  email: string;
  emailConfirmedAt: string | null;
  profile: StudentProfile;
  roles: StoredRole[];
}

export const getStudentContext = cache(async (): Promise<StudentContext | null> => {
  const user = await getCurrentUser();
  if (!user) return null;
  const supabase = await createSupabaseServerClient();
  const [profileResult, rolesResult] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, email, full_name, display_name, phone, avatar_path, account_status, created_at, terms_version, terms_accepted_at')
      .eq('id', user.id)
      .maybeSingle(),
    supabase.from('user_roles').select('role_code').eq('user_id', user.id),
  ]);
  if (profileResult.error) throw new Error(`Could not load your profile: ${profileResult.error.message}`);
  const p = profileResult.data;
  if (!p) return null;
  return {
    userId: user.id,
    email: user.email ?? p.email ?? '',
    emailConfirmedAt: user.email_confirmed_at ?? null,
    profile: {
      id: p.id,
      email: p.email,
      fullName: p.full_name,
      displayName: p.display_name,
      phone: p.phone,
      avatarPath: p.avatar_path,
      accountStatus: p.account_status as AccountStatus,
      createdAt: p.created_at,
      termsVersion: p.terms_version,
      termsAcceptedAt: p.terms_accepted_at,
    },
    roles: (rolesResult.data ?? []).map((r) => r.role_code as StoredRole),
  };
});

/** For pages and actions of the student area. Redirects visitors to sign in. */
export async function requireStudent(nextPath: string): Promise<StudentContext> {
  const ctx = await getStudentContext();
  if (!ctx) {
    // Signed in but without a profile row (should not happen: a trigger creates it).
    // Sending them to /login would bounce straight back here, so explain instead.
    if (await getCurrentUser()) redirect('/account-unavailable');
    redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  }
  if (ctx.profile.accountStatus !== 'active') redirect('/account-unavailable');
  return ctx;
}

/** Signed URL for the student's own profile picture (private bucket, 1 hour). */
export const getAvatarUrl = cache(async (path: string | null): Promise<string | null> => {
  if (!path) return null;
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.storage.from('avatars').createSignedUrl(path, 3600);
  return data?.signedUrl ?? null;
});

export function displayNameOf(ctx: Pick<StudentContext, 'email' | 'profile'>): string {
  return ctx.profile.displayName ?? ctx.profile.fullName ?? ctx.email.split('@')[0] ?? 'Student';
}
