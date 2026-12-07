import type { Metadata } from 'next';
import { AuthHeading } from '@/components/auth/auth-card';
import { ButtonLink } from '@/components/ui/button';
import { SubmitButton } from '@/components/ui/submit-button';
import { signOutAction } from '@/server/actions/auth';
import { getCurrentUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Account unavailable' };

/** Shown to a signed-in user whose account is suspended or not set up correctly. */
export default async function AccountUnavailablePage() {
  const user = await getCurrentUser();
  return (
    <>
      <AuthHeading
        title="Your account is not available"
        description="Your account has been paused, so the student area cannot be opened right now."
      />
      <div className="flex flex-col gap-4">
        <p className="text-ink-muted">If you think this is a mistake, please contact the school. Your courses and progress are kept.</p>
        <div className="flex flex-wrap gap-3">
          <ButtonLink href="/contact">Contact the school</ButtonLink>
          {user ? (
            <form action={signOutAction}>
              <SubmitButton variant="secondary" pendingLabel="Signing out…">
                Sign out
              </SubmitButton>
            </form>
          ) : (
            <ButtonLink href="/login" variant="secondary">
              Sign in
            </ButtonLink>
          )}
        </div>
      </div>
    </>
  );
}
