import type { Metadata } from 'next';
import Link from 'next/link';
import { MembershipStatusBadge } from '@/components/dashboard/membership-status';
import { PaymentNotice } from '@/components/site/payment-notice';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { CardIcon, CheckIcon } from '@/components/ui/icons';
import { daysRemaining, membershipState, primaryMembership } from '@/lib/access/membership';
import { formatDate, formatPerLength, formatPrice, pluralize } from '@/lib/utils/format';
import { requireStudent } from '@/server/auth/session';
import { listMyMemberships } from '@/server/db/student';

export const metadata: Metadata = { title: 'Membership' };

export default async function MyMembershipPage() {
  const ctx = await requireStudent('/dashboard/membership');
  const memberships = await listMyMemberships(ctx.userId);
  const now = new Date();
  const current = primaryMembership(memberships, now);
  const state = current ? membershipState(current, now) : null;
  const history = memberships.filter((m) => m.id !== current?.id);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl text-ink sm:text-4xl">Membership</h1>
        <p className="text-ink-muted">Your membership plan, its dates and the courses it includes.</p>
      </header>

      {current && state ? (
        <Card>
          <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl text-ink">{current.plan?.name ?? 'Membership'}</h2>
              <MembershipStatusBadge state={state} />
            </div>
            {current.plan ? (
              <p className="text-sm text-ink-muted">
                {formatPrice(current.plan.priceMinor, current.plan.currency)} {formatPerLength(current.plan.durationDays)}
              </p>
            ) : null}
          </CardHeader>
          <CardBody className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <dl className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-ink-muted">Started</dt>
                <dd className="font-semibold text-ink">{formatDate(current.currentPeriodStart)}</dd>
              </div>
              <div>
                <dt className="text-ink-muted">{state === 'active' || state === 'scheduled' ? 'Ends' : 'Ended'}</dt>
                <dd className="font-semibold text-ink">{formatDate(current.currentPeriodEnd)}</dd>
              </div>
              {state === 'active' ? (
                <div>
                  <dt className="text-ink-muted">Time left</dt>
                  <dd className="font-semibold text-ink">{pluralize(daysRemaining(current, now), 'day')}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-ink-muted">Activated by</dt>
                <dd className="font-semibold text-ink">{current.source === 'admin_grant' ? 'The school' : 'Online payment'}</dd>
              </div>
            </dl>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-semibold text-ink">Courses included</p>
              {current.plan?.grantsAllCourses ? (
                <p className="text-sm text-ink-muted">Every published course while the membership is active.</p>
              ) : current.plan && current.plan.courses.length > 0 ? (
                <ul className="flex flex-col gap-1.5 text-sm">
                  {current.plan.courses.map((c) => (
                    <li key={c.slug} className="flex items-center gap-2">
                      <CheckIcon className="size-4 text-success" />
                      <Link href={`/courses/${c.slug}`} className="text-ink hover:text-brand hover:underline">
                        {c.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-ink-muted">No published course is included yet.</p>
              )}
            </div>
            {state !== 'active' ? (
              <p className="text-sm text-ink-muted md:col-span-2">
                Courses opened through this membership are locked while it is not active. Your enrollments are kept and
                open again when a membership that includes them is active.
              </p>
            ) : null}
          </CardBody>
        </Card>
      ) : (
        <EmptyState
          icon={<CardIcon className="size-6" />}
          title="You do not have a membership"
          action={<ButtonLink href="/membership">Compare plans</ButtonLink>}
        >
          Free courses are open to you. A membership opens every course its plan includes.
        </EmptyState>
      )}

      <PaymentNotice />

      {history.length > 0 ? (
        <section aria-labelledby="history-title" className="flex flex-col gap-3">
          <h2 id="history-title" className="text-xl text-ink">
            Membership history
          </h2>
          <div className="overflow-x-auto rounded-2xl border border-line bg-surface-raised shadow-soft">
            <table className="w-full min-w-[480px] text-left text-sm">
              <thead className="border-b border-line bg-surface-sunken/60 text-ink-muted">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Plan</th>
                  <th scope="col" className="px-4 py-3 font-semibold">From</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Until</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {history.map((m) => (
                  <tr key={m.id}>
                    <td className="px-4 py-3 font-medium text-ink">{m.plan?.name ?? 'Membership'}</td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(m.currentPeriodStart)}</td>
                    <td className="px-4 py-3 text-ink-muted">{formatDate(m.currentPeriodEnd)}</td>
                    <td className="px-4 py-3">
                      <MembershipStatusBadge state={membershipState(m, now)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
