import type { Metadata } from 'next';
import Link from 'next/link';
import { CourseCover } from '@/components/course/course-cover';
import { EnrollmentBadge } from '@/components/dashboard/enrollment-status';
import { MembershipStatusBadge } from '@/components/dashboard/membership-status';
import { Alert } from '@/components/ui/alert';
import { Avatar } from '@/components/ui/avatar';
import { ButtonLink } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { EmptyState } from '@/components/ui/empty-state';
import { ArrowRightIcon, BookOpenIcon, CardIcon, ClockIcon, CompassIcon, HelpIcon, SparkleIcon, UserIcon } from '@/components/ui/icons';
import { daysRemaining, membershipState, primaryMembership } from '@/lib/access/membership';
import { formatDate, pluralize } from '@/lib/utils/format';
import { displayNameOf, getAvatarUrl, requireStudent } from '@/server/auth/session';
import { listMyEnrollments, listMyMemberships, listRecentLessons } from '@/server/db/student';

export const metadata: Metadata = { title: 'Overview' };

type Search = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function DashboardOverview({ searchParams }: Search) {
  const ctx = await requireStudent('/dashboard');
  const [{ welcome }, enrollments, memberships, recent, avatarUrl] = await Promise.all([
    searchParams,
    listMyEnrollments(ctx.userId),
    listMyMemberships(ctx.userId),
    listRecentLessons(ctx.userId),
    getAvatarUrl(ctx.profile.avatarPath),
  ]);
  const now = new Date();
  const name = displayNameOf(ctx);
  const firstName = (ctx.profile.displayName ?? ctx.profile.fullName ?? name).split(/\s+/)[0] ?? name;
  const membership = primaryMembership(memberships, now);
  const state = membership ? membershipState(membership, now) : null;
  const active = enrollments.filter((e) => e.hasAccess && e.course);
  const continueList = active.slice(0, 3);

  return (
    <div className="flex flex-col gap-8">
      <header className="flex flex-col gap-2">
        <p className="text-sm font-semibold text-brand">{formatDate(now)}</p>
        <h1 className="text-3xl text-ink sm:text-4xl">{welcome === '1' ? `Welcome, ${firstName}!` : `Welcome back, ${firstName}`}</h1>
        <p className="text-ink-muted">Here is an overview of your learning.</p>
      </header>

      {welcome === '1' ? (
        <Alert tone="success" title="Your account is ready">
          Your email address is confirmed. Start with a free course, or <Link href="/membership">look at the membership plans</Link>.
        </Alert>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardBody className="flex flex-col gap-4">
            <div className="flex items-center gap-4">
              <Avatar name={name} src={avatarUrl} size="lg" />
              <div className="min-w-0">
                <p className="truncate font-heading text-lg font-semibold text-ink">{ctx.profile.fullName ?? name}</p>
                <p className="truncate text-sm text-ink-muted">{ctx.email}</p>
              </div>
            </div>
            <p className="text-sm text-ink-muted">Member since {formatDate(ctx.profile.createdAt)}</p>
            <ButtonLink href="/dashboard/profile" variant="secondary" size="sm" className="self-start">
              <UserIcon className="size-4" />
              Edit profile
            </ButtonLink>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex h-full flex-col gap-3">
            <div className="flex items-center justify-between">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
                <BookOpenIcon className="size-4 text-brand" />
                My courses
              </p>
            </div>
            <p className="font-heading text-4xl font-semibold text-ink">{active.length}</p>
            <p className="text-sm text-ink-muted">
              {active.length === 1 ? 'course you can open' : 'courses you can open'}
              {enrollments.length > active.length ? ` · ${enrollments.length - active.length} with access ended or paused` : ''}
            </p>
            <Link href="/dashboard/courses" className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              View my courses <ArrowRightIcon className="size-4" />
            </Link>
          </CardBody>
        </Card>

        <Card>
          <CardBody className="flex h-full flex-col gap-3">
            <p className="flex items-center gap-2 text-sm font-semibold text-ink-muted">
              <CardIcon className="size-4 text-brand" />
              Membership
            </p>
            {membership && state ? (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-heading text-2xl font-semibold text-ink">{membership.plan?.name ?? 'Membership'}</p>
                  <MembershipStatusBadge state={state} />
                </div>
                <p className="text-sm text-ink-muted">
                  {state === 'active'
                    ? `${pluralize(daysRemaining(membership, now), 'day')} left · until ${formatDate(membership.currentPeriodEnd)}`
                    : state === 'scheduled'
                      ? `Starts on ${formatDate(membership.currentPeriodStart)}`
                      : `Ended on ${formatDate(membership.currentPeriodEnd)}`}
                </p>
              </>
            ) : (
              <>
                <p className="font-heading text-2xl font-semibold text-ink">No membership</p>
                <p className="text-sm text-ink-muted">Free courses are open to you. A membership opens more.</p>
              </>
            )}
            <Link href={membership ? '/dashboard/membership' : '/membership'} className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand hover:underline">
              {membership ? 'Membership details' : 'See plans'} <ArrowRightIcon className="size-4" />
            </Link>
          </CardBody>
        </Card>
      </div>

      <section aria-labelledby="continue-title" className="flex flex-col gap-4">
        <div className="flex items-end justify-between gap-4">
          <h2 id="continue-title" className="text-2xl text-ink">
            Continue learning
          </h2>
          {active.length > 3 ? (
            <Link href="/dashboard/courses" className="text-sm font-semibold text-brand hover:underline">
              All my courses
            </Link>
          ) : null}
        </div>
        {continueList.length > 0 ? (
          <ul className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {continueList.map((e) =>
              e.course ? (
                <li key={e.id}>
                  <Link
                    href={`/dashboard/courses/${e.course.slug}`}
                    className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-soft transition hover:-translate-y-0.5 hover:shadow-card"
                  >
                    <CourseCover title={e.course.title} slug={e.course.slug} coverUrl={e.course.coverUrl} className="aspect-[21/9]" sizes="(min-width: 1280px) 33vw, 50vw" />
                    <div className="flex flex-1 flex-col gap-2 p-5">
                      <EnrollmentBadge enrollment={e} className="self-start" />
                      <p className="font-heading text-lg font-semibold text-ink group-hover:text-brand">{e.course.title}</p>
                      <p className="text-sm text-ink-muted">{pluralize(e.course.lessonCount, 'lesson')}</p>
                      <span className="mt-auto inline-flex items-center gap-1 pt-2 text-sm font-semibold text-brand">
                        Open course <ArrowRightIcon className="size-4 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                </li>
              ) : null,
            )}
          </ul>
        ) : (
          <EmptyState
            icon={<SparkleIcon className="size-6" />}
            title="You have not started a course yet"
            action={
              <ButtonLink href="/courses">
                <CompassIcon className="size-4" />
                Browse courses
              </ButtonLink>
            }
          >
            Find a course in the catalog and enroll. Free courses open straight away.
          </EmptyState>
        )}
      </section>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1.4fr_1fr]">
        <section aria-labelledby="activity-title">
          <Card className="h-full">
            <CardBody className="flex flex-col gap-4">
              <h2 id="activity-title" className="text-xl text-ink">
                Recent activity
              </h2>
              {recent.length > 0 ? (
                <ul className="divide-y divide-line">
                  {recent.map((r) => (
                    <li key={`${r.courseSlug}/${r.lessonSlug}`}>
                      <Link href={`/dashboard/courses/${r.courseSlug}/lessons/${r.lessonSlug}`} className="flex items-center justify-between gap-3 py-3 hover:text-brand">
                        <span className="min-w-0">
                          <span className="block truncate font-medium text-ink">{r.lessonTitle}</span>
                          <span className="block truncate text-sm text-ink-muted">{r.courseTitle}</span>
                        </span>
                        <span className="shrink-0 text-sm text-ink-muted">{r.status === 'completed' ? 'Completed' : `${Math.round(r.progressPct)}%`}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="flex items-start gap-3 rounded-xl bg-surface-sunken/70 p-4 text-sm text-ink-muted">
                  <ClockIcon className="mt-0.5 size-5 shrink-0 text-ink-subtle" />
                  <p>Lessons you work on will be listed here once lesson progress tracking is switched on in an upcoming update.</p>
                </div>
              )}
              {enrollments.length > 0 ? (
                <ul className="flex flex-col gap-2 text-sm text-ink-muted">
                  {enrollments.slice(0, 3).map((e) => (
                    <li key={e.id} className="flex items-center gap-2">
                      <BookOpenIcon className="size-4 shrink-0 text-brand" />
                      <span className="min-w-0 truncate">
                        Enrolled in <span className="font-medium text-ink">{e.course?.title ?? 'a course that is no longer published'}</span> on {formatDate(e.enrolledAt)}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </CardBody>
          </Card>
        </section>

        <section aria-labelledby="actions-title">
          <Card className="h-full">
            <CardBody className="flex flex-col gap-3">
              <h2 id="actions-title" className="text-xl text-ink">
                Quick actions
              </h2>
              {[
                { href: '/courses', label: 'Browse the course catalog', icon: CompassIcon },
                { href: '/membership', label: 'Compare membership plans', icon: CardIcon },
                { href: '/dashboard/profile', label: 'Update your profile or password', icon: UserIcon },
                { href: '/dashboard/help', label: 'Get help', icon: HelpIcon },
              ].map((a) => (
                <Link key={a.href} href={a.href} className="group flex items-center gap-3 rounded-xl border border-line px-4 py-3 font-medium text-ink transition hover:border-brand/30 hover:bg-brand-soft/50">
                  <a.icon className="size-5 text-brand" />
                  <span className="flex-1">{a.label}</span>
                  <ArrowRightIcon className="size-4 text-ink-subtle transition group-hover:translate-x-0.5 group-hover:text-brand" />
                </Link>
              ))}
            </CardBody>
          </Card>
        </section>
      </div>
    </div>
  );
}
