import type { Metadata } from 'next';
import { AvatarForm, ChangePasswordForm, ProfileDetailsForm } from '@/components/dashboard/profile-forms';
import { Badge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { SubmitButton } from '@/components/ui/submit-button';
import { formatDate } from '@/lib/utils/format';
import { signOutEverywhereAction } from '@/server/actions/account';
import { displayNameOf, getAvatarUrl, requireStudent } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Profile & security' };

export default async function ProfilePage() {
  const ctx = await requireStudent('/dashboard/profile');
  const avatarUrl = await getAvatarUrl(ctx.profile.avatarPath);
  const name = displayNameOf(ctx);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl text-ink sm:text-4xl">Profile &amp; security</h1>
        <p className="text-ink-muted">Manage your personal details, picture and password.</p>
      </header>

      <Card>
        <CardHeader>
          <h2 className="text-xl text-ink">Personal details</h2>
        </CardHeader>
        <CardBody className="flex flex-col gap-8">
          <AvatarForm name={name} avatarUrl={avatarUrl} />
          <div className="border-t border-line pt-6">
            <ProfileDetailsForm
              defaults={{
                fullName: ctx.profile.fullName ?? '',
                displayName: ctx.profile.displayName ?? '',
                phone: ctx.profile.phone ?? '',
              }}
            />
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl text-ink">Account</h2>
        </CardHeader>
        <CardBody>
          <dl className="grid grid-cols-1 gap-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink-muted">Email address</dt>
              <dd className="mt-0.5 flex flex-wrap items-center gap-2 font-semibold text-ink">
                <span className="break-all">{ctx.email}</span>
                {ctx.emailConfirmedAt ? <Badge tone="success">Confirmed</Badge> : <Badge tone="warning">Not confirmed</Badge>}
              </dd>
              <dd className="mt-1 text-ink-muted">To change your email address, please contact the school.</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Account status</dt>
              <dd className="mt-0.5 font-semibold text-ink">{ctx.profile.accountStatus === 'active' ? 'Active' : ctx.profile.accountStatus}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Member since</dt>
              <dd className="mt-0.5 font-semibold text-ink">{formatDate(ctx.profile.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-ink-muted">Terms accepted</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {ctx.profile.termsAcceptedAt
                  ? `${formatDate(ctx.profile.termsAcceptedAt)} (version ${ctx.profile.termsVersion})`
                  : 'Not recorded'}
              </dd>
            </div>
          </dl>
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl text-ink">Password</h2>
          <p className="text-sm text-ink-muted">Changing your password signs you out on your other devices.</p>
        </CardHeader>
        <CardBody>
          <ChangePasswordForm />
        </CardBody>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-xl text-ink">Sessions</h2>
        </CardHeader>
        <CardBody className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-ink-muted">Signed in on a shared or lost device? Sign out everywhere, including here.</p>
          <form action={signOutEverywhereAction}>
            <SubmitButton variant="secondary" pendingLabel="Signing out…">
              Sign out on all devices
            </SubmitButton>
          </form>
        </CardBody>
      </Card>
    </div>
  );
}
