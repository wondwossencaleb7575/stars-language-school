import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthHeading } from '@/components/auth/auth-card';
import { LoginForm } from '@/components/auth/login-form';
import { ResendConfirmationForm } from '@/components/auth/resend-confirmation-form';
import { Alert } from '@/components/ui/alert';
import { safeRedirectPath } from '@/lib/validation/common';

export const metadata: Metadata = { title: 'Sign in' };

type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LoginPage({ searchParams }: Search) {
  const params = await searchParams;
  const rawNext = typeof params.next === 'string' ? params.next : null;
  const next = rawNext ? safeRedirectPath(rawNext, '/dashboard') : null;
  const notice = typeof params.notice === 'string' ? params.notice : null;
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : '/register';

  return (
    <>
      <AuthHeading title="Welcome back" description="Sign in to continue to your courses." />
      <div className="flex flex-col gap-6">
        {notice === 'link-invalid' ? (
          <Alert tone="warning" title="That link did not work">
            It may have expired or been used already. Sign in below, or ask for a new confirmation link.
          </Alert>
        ) : null}
        {next?.startsWith('/dashboard') ? (
          <Alert tone="info">Please sign in to open your dashboard.</Alert>
        ) : null}
        <LoginForm next={next} />
        {notice === 'link-invalid' ? (
          <details className="rounded-xl border border-line bg-surface-raised p-4">
            <summary className="text-sm font-semibold text-ink">Need a new confirmation link?</summary>
            <div className="mt-4">
              <ResendConfirmationForm email="" showEmailField />
            </div>
          </details>
        ) : null}
        <p className="text-center text-sm text-ink-muted">
          New here?{' '}
          <Link href={registerHref} className="font-semibold text-brand hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </>
  );
}
