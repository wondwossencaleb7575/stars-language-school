import type { Metadata } from 'next';
import { AuthHeading } from '@/components/auth/auth-card';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { Alert } from '@/components/ui/alert';
import { getCurrentUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Choose a new password' };

/** Reached from the recovery email: /auth/confirm verifies the link and signs the user in first. */
export default async function ResetPasswordPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <>
        <AuthHeading title="Choose a new password" />
        <Alert tone="warning" title="This page needs a valid reset link">
          Open the link from your password reset email, or <a href="/forgot-password">ask for a new link</a>.
        </Alert>
      </>
    );
  }
  return (
    <>
      <AuthHeading title="Choose a new password" description={`For ${user.email ?? 'your account'}. Other devices will be signed out.`} />
      <ResetPasswordForm />
    </>
  );
}
