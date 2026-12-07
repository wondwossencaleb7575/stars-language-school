import type { ReactNode } from 'react';
import type { PlanSummary } from '@/server/db/plans';
import { Badge } from '@/components/ui/badge';
import { CheckIcon, LayersIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils/cn';
import { formatPerLength, formatPrice } from '@/lib/utils/format';

/** Membership plan as stored in the database: price, length, benefits and included courses. */
export function PlanCard({
  plan,
  action,
  highlight = false,
  headingLevel: H = 'h3',
  courseLimit = 5,
}: {
  plan: PlanSummary;
  action?: ReactNode;
  highlight?: boolean;
  headingLevel?: 'h2' | 'h3';
  courseLimit?: number;
}) {
  const shown = plan.courses.slice(0, courseLimit);
  const more = plan.courses.length - shown.length;
  return (
    <article
      className={cn(
        'relative flex h-full flex-col gap-6 rounded-2xl border bg-surface-raised p-6 shadow-soft sm:p-7',
        highlight ? 'border-brand/40 shadow-card ring-1 ring-brand/20' : 'border-line',
      )}
    >
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <H className="text-2xl text-ink">{plan.name}</H>
          {plan.grantsAllCourses ? <Badge tone="brand">All courses</Badge> : null}
        </div>
        <p className="flex items-baseline gap-2">
          <span className="font-heading text-4xl font-semibold tracking-tight text-ink">
            {formatPrice(plan.priceMinor, plan.currency)}
          </span>
          <span className="text-sm text-ink-muted">{formatPerLength(plan.durationDays)}</span>
        </p>
        {plan.description ? <p className="leading-relaxed text-ink-muted">{plan.description}</p> : null}
      </div>

      {plan.benefits.length > 0 ? (
        <ul className="flex flex-col gap-2.5" aria-label={`${plan.name} benefits`}>
          {plan.benefits.map((b) => (
            <li key={b} className="flex items-start gap-2.5 text-[0.9375rem] text-ink">
              <CheckIcon className="mt-0.5 size-5 shrink-0 text-success" />
              <span>{b}</span>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="rounded-xl bg-surface-sunken/70 p-4 text-sm">
        <p className="flex items-center gap-2 font-semibold text-ink">
          <LayersIcon className="size-4 text-brand" />
          Course access
        </p>
        {plan.grantsAllCourses ? (
          <p className="mt-1.5 text-ink-muted">Every published course on the platform while the membership is active.</p>
        ) : plan.courses.length === 0 ? (
          <p className="mt-1.5 text-ink-muted">The courses for this plan have not been published yet.</p>
        ) : (
          <ul className="mt-1.5 flex flex-col gap-1 text-ink-muted">
            {shown.map((c) => (
              <li key={c.slug}>{c.title}</li>
            ))}
            {more > 0 ? <li className="font-medium text-ink">and {more} more</li> : null}
          </ul>
        )}
      </div>

      {action ? <div className="mt-auto">{action}</div> : null}
    </article>
  );
}
