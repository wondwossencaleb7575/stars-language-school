import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthHeading } from '@/components/auth/auth-card';
import { RegisterForm } from '@/components/auth/register-form';
import { safeRedirectPath } from '@/lib/validation/common';

export const metadata: Metadata = { title: 'Create an account' };

type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

/** Student self-registration. Staff accounts are never created here (roles are assigned by administrators). */
export default async function RegisterPage({ searchParams }: Search) {
  const params = await searchParams;
  const next = typeof params.next === 'string' ? safeRedirectPath(params.next, '/dashboard') : null;
  return (
    <>
      <AuthHeading title="Create your account" description="Free to join. You only need a name, an email address and a password." />
      <div className="flex flex-col gap-6">
        <RegisterForm next={next} />
        <p className="text-center text-sm text-ink-muted">
          Already have an account?{' '}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : '/login'} className="font-semibold text-brand hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </>
  );
}
