import type { ReactNode } from 'react';
import type { CourseCta } from '@/lib/access/course-cta';
import type { CourseDetail } from '@/server/db/catalog';
import type { PlanSummary } from '@/server/db/plans';
import { Alert } from '@/components/ui/alert';
import { ButtonLink } from '@/components/ui/button';
import { ArrowRightIcon, CheckCircleIcon, InfoIcon, LockIcon } from '@/components/ui/icons';
import { formatPerLength, formatPrice } from '@/lib/utils/format';
import { CourseCover } from './course-cover';
import { EnrollForm } from './enroll-form';

/**
 * The course page's access box. It only offers what really exists today:
 * free enrollment and enrollment through an active membership. Online payment
 * arrives in Phase 4, so paid routes explain that instead of faking a checkout.
 */
export function AccessPanel({ course, cta, plans }: { course: CourseDetail; cta: CourseCta; plans: PlanSummary[] }) {
  const next = encodeURIComponent(`/courses/${course.slug}`);
  let headline: string;
  if (course.isFree) headline = 'Free';
  else if (plans.length > 0) headline = 'Included in membership';
  else if (course.price) headline = formatPrice(course.price.minor, course.price.currency);
  else headline = 'Access by arrangement';

  return (
    <div className="overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-card">
      <CourseCover title={course.title} slug={course.slug} coverUrl={course.coverUrl} priority sizes="(min-width: 1024px) 380px, 100vw" />
      <div className="flex flex-col gap-5 p-6">
        <div>
          <p className="font-heading text-3xl font-semibold text-ink">{headline}</p>
          {!course.isFree && course.price && plans.length > 0 ? (
            <p className="mt-1 text-sm text-ink-muted">
              or {formatPrice(course.price.minor, course.price.currency)} on its own
              {course.purchaseAccessDays ? ` for ${course.purchaseAccessDays} days` : ''}
            </p>
          ) : null}
          {!course.isFree && course.price && plans.length === 0 && course.purchaseAccessDays ? (
            <p className="mt-1 text-sm text-ink-muted">{course.purchaseAccessDays} days of access</p>
          ) : null}
        </div>
        <PanelAction course={course} cta={cta} next={next} />
      </div>
    </div>
  );
}

function PanelAction({ course, cta, next }: { course: CourseDetail; cta: CourseCta; next: string }) {
  switch (cta.kind) {
    case 'continue':
      return (
        <div className="flex flex-col gap-3">
          <p className="flex items-center gap-2 text-sm font-medium text-success">
            <CheckCircleIcon className="size-5" />
            You are enrolled in this course.
          </p>
          <ButtonLink href={`/dashboard/courses/${course.slug}`} size="lg" className="w-full">
            Go to course
            <ArrowRightIcon className="size-5" />
          </ButtonLink>
        </div>
      );
    case 'enroll_free':
      return <EnrollForm courseId={course.id} courseSlug={course.slug} label="Enroll for free" />;
    case 'enroll_with_membership':
      return (
        <div className="flex flex-col gap-3">
          <p className="text-sm text-ink-muted">Your membership includes this course.</p>
          <EnrollForm courseId={course.id} courseSlug={course.slug} label="Enroll with my membership" />
        </div>
      );
    case 'sign_in':
      return (
        <div className="flex flex-col gap-3">
          <p className="text-sm leading-relaxed text-ink-muted">
            {cta.access === 'free'
              ? 'Create a free account or sign in to enroll.'
              : cta.access === 'membership'
                ? 'Sign in to enroll if your membership includes this course, or compare the plans that do.'
                : cta.access === 'purchase'
                  ? 'Online purchase opens soon. Sign in to keep track of the course, or contact the school for access.'
                  : 'This course is not open for online enrollment yet. Contact the school for access.'}
          </p>
          {cta.access === 'free' ? (
            <ButtonLink href={`/register?next=${next}`} size="lg" className="w-full">
              Create a free account
            </ButtonLink>
          ) : null}
          <ButtonLink href={`/login?next=${next}`} variant={cta.access === 'free' ? 'secondary' : 'primary'} size="lg" className="w-full">
            Sign in to enroll
          </ButtonLink>
          {cta.access === 'membership' ? (
            <ButtonLink href="/membership" variant="secondary" className="w-full">
              Compare membership plans
            </ButtonLink>
          ) : null}
          {cta.access === 'purchase' || cta.access === 'unavailable' ? (
            <ButtonLink href="/contact" variant="secondary" className="w-full">
              Contact the school
            </ButtonLink>
          ) : null}
        </div>
      );
    case 'membership_required':
      return (
        <div className="flex flex-col gap-3">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-ink-muted">
            <LockIcon className="mt-0.5 size-4 shrink-0" />
            {cta.renewing
              ? 'Your access to this course ended with your membership. An active membership that includes it opens it again.'
              : 'This course is included in a membership plan. Online payment for memberships arrives soon.'}
          </p>
          <ButtonLink href="/membership" size="lg" className="w-full">
            See membership plans
          </ButtonLink>
        </div>
      );
    case 'purchase_unavailable':
      return (
        <div className="flex flex-col gap-3">
          <Alert tone="info" title="Online payment is coming soon">
            This course is sold on its own. Online purchase will open in a later update. Until then, contact the school
            to arrange access.
          </Alert>
          <ButtonLink href="/contact" variant="secondary" size="lg" className="w-full">
            Contact the school
          </ButtonLink>
        </div>
      );
    case 'not_available_online':
      return (
        <div className="flex flex-col gap-3">
          <p className="flex items-start gap-2 text-sm text-ink-muted">
            <InfoIcon className="mt-0.5 size-4 shrink-0" />
            This course is not open for online enrollment yet.
          </p>
          <ButtonLink href="/contact" variant="secondary" size="lg" className="w-full">
            Contact the school
          </ButtonLink>
        </div>
      );
    case 'account_inactive':
      return (
        <Alert tone="warning" title="Your account is not active">
          You cannot enroll while your account is inactive. <a href="/contact">Contact the school</a> for help.
        </Alert>
      );
    case 'enrollment_blocked':
      return (
        <Alert tone="warning" title="Access paused">
          Your access to this course has been paused. <a href="/contact">Contact the school</a> for help.
        </Alert>
      );
  }
}

/** Plain-language "how do I get access" list for the course page. */
export function AccessRoutes({ course, plans }: { course: CourseDetail; plans: PlanSummary[] }) {
  const routes: Array<{ title: string; body: ReactNode }> = [];
  if (course.isFree) {
    routes.push({ title: 'Free with an account', body: 'Create an account, confirm your email address and enroll.' });
  }
  if (!course.isFree && plans.length > 0) {
    routes.push({
      title: 'With a membership',
      body: (
        <>
          An active membership on one of these plans:{' '}
          {plans.map((p, i) => (
            <span key={p.id}>
              {i > 0 ? ', ' : ''}
              <a href={`/membership/${p.code}`} className="font-medium text-brand underline-offset-2 hover:underline">
                {p.name}
              </a>{' '}
              ({formatPrice(p.priceMinor, p.currency)} {formatPerLength(p.durationDays)})
            </span>
          ))}
          .
        </>
      ),
    });
  }
  if (!course.isFree && course.price) {
    routes.push({
      title: 'On its own',
      body: `${formatPrice(course.price.minor, course.price.currency)}${course.purchaseAccessDays ? ` for ${course.purchaseAccessDays} days of access` : ''}. Online payment opens in a later update.`,
    });
  }
  if (routes.length === 0) {
    routes.push({ title: 'By arrangement', body: 'This course is not open for online enrollment yet. Contact the school.' });
  }
  routes.push({ title: 'A confirmed account', body: 'Every enrollment needs a registered account with a confirmed email address.' });
  return (
    <ul className="flex flex-col gap-3">
      {routes.map((r) => (
        <li key={r.title} className="flex items-start gap-3 rounded-xl border border-line bg-surface-raised p-4">
          <CheckCircleIcon className="mt-0.5 size-5 shrink-0 text-brand" />
          <div>
            <p className="font-semibold text-ink">{r.title}</p>
            <p className="text-sm leading-relaxed text-ink-muted">{r.body}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
