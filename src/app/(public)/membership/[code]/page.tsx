import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PaymentNotice } from '@/components/site/payment-notice';
import { PlanCard } from '@/components/site/plan-card';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { ButtonLink } from '@/components/ui/button';
import { CheckCircleIcon } from '@/components/ui/icons';
import { membershipState, primaryMembership } from '@/lib/access/membership';
import { formatDate, formatPlanLength, formatPrice } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { getStudentContext } from '@/server/auth/session';
import { getPublicPlan } from '@/server/db/plans';
import { listMyMemberships } from '@/server/db/student';

type Params = { params: Promise<{ code: string }> };

async function load(code: string) {
  return slugSchema.safeParse(code).success ? getPublicPlan(code) : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const plan = await load((await params).code);
  return { title: plan ? `${plan.name} membership` : 'Plan not found' };
}

/**
 * Plan selection review. Shows exactly what the plan is and what happens next.
 * There is no checkout: payment arrives in Phase 4 and nothing is simulated.
 */
export default async function PlanPage({ params }: Params) {
  const plan = await load((await params).code);
  if (!plan) notFound();
  const ctx = await getStudentContext();
  const now = new Date();
  const current = ctx ? primaryMembership(await listMyMemberships(ctx.userId), now) : null;
  const currentActive = current && membershipState(current, now) === 'active' ? current : null;
  const next = encodeURIComponent(`/membership/${plan.code}`);

  const steps = [
    { done: Boolean(ctx), title: 'Sign in to your account', body: ctx ? `Signed in as ${ctx.email}.` : 'You need an account to hold a membership.' },
    { done: true, title: 'Choose your plan', body: `${plan.name}: ${formatPrice(plan.priceMinor, plan.currency)} for ${formatPlanLength(plan.durationDays)}.` },
    { done: false, title: 'Pay securely online', body: 'Coming in an upcoming update. Until then the school activates memberships on request.' },
  ];

  return (
    <div className="page-container flex flex-col gap-8 py-10">
      <Breadcrumbs items={[{ label: 'Membership', href: '/membership' }, { label: plan.name }]} />
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_420px]">
        <div className="flex flex-col gap-6">
          <div>
            <p className="text-sm font-semibold tracking-wide text-brand uppercase">Your selection</p>
            <h1 className="mt-2 text-4xl text-ink">{plan.name}</h1>
            {plan.description ? <p className="mt-3 max-w-2xl text-lg text-ink-muted">{plan.description}</p> : null}
          </div>

          {currentActive ? (
            <p className="rounded-xl border border-success/25 bg-success-soft px-4 py-3 text-sm text-ink">
              You already have an active membership ({currentActive.plan?.name ?? 'Membership'}) until{' '}
              {formatDate(currentActive.currentPeriodEnd)}.
            </p>
          ) : null}

          <ol className="flex flex-col gap-3" aria-label="Steps to join">
            {steps.map((s, i) => (
              <li key={s.title} className="flex items-start gap-4 rounded-2xl border border-line bg-surface-raised p-5 shadow-soft">
                <span
                  className={`flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${s.done ? 'bg-success-soft text-success' : 'bg-surface-sunken text-ink-muted'}`}
                >
                  {s.done ? <CheckCircleIcon className="size-5" /> : i + 1}
                </span>
                <div>
                  <p className="font-semibold text-ink">
                    {s.title}
                    {s.done ? <span className="sr-only"> (done)</span> : null}
                  </p>
                  <p className="text-sm text-ink-muted">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>

          <PaymentNotice />

          <div className="flex flex-wrap gap-3">
            {ctx ? null : (
              <>
                <ButtonLink href={`/register?next=${next}`}>Create an account</ButtonLink>
                <ButtonLink href={`/login?next=${next}`} variant="secondary">
                  Sign in
                </ButtonLink>
              </>
            )}
            <ButtonLink href="/contact" variant={ctx ? 'primary' : 'ghost'}>
              Contact the school to join
            </ButtonLink>
            <ButtonLink href="/membership" variant="ghost">
              Compare other plans
            </ButtonLink>
          </div>
        </div>
        <div>
          <PlanCard plan={plan} courseLimit={20} />
        </div>
      </div>
    </div>
  );
}
