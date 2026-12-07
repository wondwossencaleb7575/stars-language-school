import type { Metadata } from 'next';
import Link from 'next/link';
import { AuthHeading } from '@/components/auth/auth-card';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { Alert } from '@/components/ui/alert';

export const metadata: Metadata = { title: 'Reset your password' };

type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function ForgotPasswordPage({ searchParams }: Search) {
  const { notice } = await searchParams;
  return (
    <>
      <AuthHeading title="Forgot your password?" description="Enter your email address and we will send you a link to choose a new one." />
      <div className="flex flex-col gap-6">
        {notice === 'link-invalid' ? (
          <Alert tone="warning" title="That reset link did not work">
            It may have expired or been used already. Ask for a new one below.
          </Alert>
        ) : null}
        <ForgotPasswordForm />
        <p className="text-center text-sm text-ink-muted">
          Remembered it?{' '}
          <Link href="/login" className="font-semibold text-brand hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </>
  );
}
