import type { Metadata } from 'next';
import { PaymentNotice } from '@/components/site/payment-notice';
import { PlanCard } from '@/components/site/plan-card';
import { Badge } from '@/components/ui/badge';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { CalendarIcon, LayersIcon, ShieldIcon, SparkleIcon } from '@/components/ui/icons';
import { PageHeader } from '@/components/ui/section';
import { daysRemaining, membershipState, primaryMembership } from '@/lib/access/membership';
import { formatDate } from '@/lib/utils/format';
import { getStudentContext } from '@/server/auth/session';
import { listPublicPlans } from '@/server/db/plans';
import { listMyMemberships } from '@/server/db/student';

export const metadata: Metadata = {
  title: 'Membership plans',
  description: 'Compare membership plans and the courses each one includes.',
};

const howItWorks = [
  { icon: LayersIcon, title: 'Courses included', body: 'Each plan lists the courses it opens. Some plans include every course.' },
  { icon: CalendarIcon, title: 'Fixed length', body: 'A membership runs for the period shown on its plan, from the day it starts.' },
  { icon: ShieldIcon, title: 'Access while active', body: 'Courses you enroll in through a membership stay open while it is active.' },
];

export default async function MembershipPage() {
  const [plans, ctx] = await Promise.all([listPublicPlans(), getStudentContext()]);
  const memberships = ctx ? await listMyMemberships(ctx.userId) : [];
  const now = new Date();
  const current = primaryMembership(memberships, now);
  const currentActive = current && membershipState(current, now) === 'active' ? current : null;

  return (
    <>
      <PageHeader
        eyebrow="Membership"
        title="Choose a membership plan"
        description="Plans, prices and included courses come straight from the school's catalog."
      />
      <div className="page-container flex flex-col gap-10 py-12">
        {currentActive ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-success/25 bg-success-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-ink">
              <span className="font-semibold">Your membership: {currentActive.plan?.name ?? 'Membership'}</span> is active until{' '}
              {formatDate(currentActive.currentPeriodEnd)} ({daysRemaining(currentActive, now)} days left).
            </p>
            <ButtonLink href="/dashboard/membership" variant="secondary" size="sm">
              View in dashboard
            </ButtonLink>
          </div>
        ) : null}

        <PaymentNotice />

        {plans.length > 0 ? (
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((p) => {
              const isCurrent = currentActive?.plan?.id === p.id;
              return (
                <li key={p.id}>
                  <PlanCard
                    plan={p}
                    headingLevel="h2"
                    highlight={isCurrent}
                    action={
                      <div className="flex flex-col gap-2">
                        {isCurrent ? (
                          <Badge tone="success" className="self-start">
                            Your current plan
                          </Badge>
                        ) : null}
                        <ButtonLink href={`/membership/${p.code}`} className="w-full" variant={isCurrent ? 'secondary' : 'primary'}>
                          {isCurrent ? 'View plan' : 'Select this plan'}
                        </ButtonLink>
                      </div>
                    }
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyState icon={<SparkleIcon className="size-6" />} title="No membership plans yet" action={<ButtonLink href="/courses">Browse courses</ButtonLink>}>
            The school has not published membership plans yet. Free courses are open to every registered student.
          </EmptyState>
        )}

        <section aria-labelledby="how-membership-works" className="flex flex-col gap-6 pt-4">
          <h2 id="how-membership-works" className="text-2xl text-ink">
            How membership works
          </h2>
          <ul className="grid grid-cols-1 gap-5 md:grid-cols-3">
            {howItWorks.map((h) => (
              <li key={h.title} className="flex gap-4 rounded-2xl border border-line bg-surface-raised p-5 shadow-soft">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <h.icon className="size-5" />
                </span>
                <div>
                  <h3 className="text-lg text-ink">{h.title}</h3>
                  <p className="text-sm leading-relaxed text-ink-muted">{h.body}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
