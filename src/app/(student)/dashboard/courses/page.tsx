import type { Metadata } from 'next';
import { CourseCard } from '@/components/course/course-card';
import { EnrollForm } from '@/components/course/enroll-form';
import { EnrollmentBadge } from '@/components/dashboard/enrollment-status';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { BookOpenIcon, CompassIcon } from '@/components/ui/icons';
import { membershipState } from '@/lib/access/membership';
import { formatDate } from '@/lib/utils/format';
import { requireStudent } from '@/server/auth/session';
import { listCourseCards, type CourseCard as CourseCardData } from '@/server/db/catalog';
import { listMyEnrollments, listMyMemberships } from '@/server/db/student';

export const metadata: Metadata = { title: 'My courses' };

export default async function MyCoursesPage() {
  const ctx = await requireStudent('/dashboard/courses');
  const [enrollments, memberships] = await Promise.all([listMyEnrollments(ctx.userId), listMyMemberships(ctx.userId)]);
  const now = new Date();
  const enrolledIds = new Set(enrollments.map((e) => e.courseId));
  const activePlans = memberships.filter((m) => membershipState(m, now) === 'active' && m.plan);

  // Courses the student could open now but has not enrolled in yet.
  const grantsAll = activePlans.some((m) => m.plan?.grantsAllCourses);
  const memberCourseIds = [...new Set(activePlans.flatMap((m) => m.planCourseIds))];
  const [memberCourses, freeCourses] = await Promise.all([
    grantsAll ? listCourseCards({ limit: 50 }) : listCourseCards({ ids: memberCourseIds }),
    listCourseCards({ freeOnly: true, limit: 24 }),
  ]);
  const seen = new Set<string>();
  const available: Array<{ course: CourseCardData; via: 'membership' | 'free' }> = [];
  for (const c of memberCourses) {
    if (!enrolledIds.has(c.id) && !seen.has(c.id)) {
      seen.add(c.id);
      available.push({ course: c, via: c.isFree ? 'free' : 'membership' });
    }
  }
  for (const c of freeCourses) {
    if (!enrolledIds.has(c.id) && !seen.has(c.id)) {
      seen.add(c.id);
      available.push({ course: c, via: 'free' });
    }
  }
  const visible = enrollments.filter((e) => e.course);
  const unpublished = enrollments.length - visible.length;

  return (
    <div className="flex flex-col gap-10">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl text-ink sm:text-4xl">My courses</h1>
        <p className="text-ink-muted">Courses you are enrolled in, and courses you can join right now.</p>
      </header>

      <section aria-labelledby="enrolled-title" className="flex flex-col gap-4">
        <h2 id="enrolled-title" className="text-xl text-ink">
          Enrolled
        </h2>
        {visible.length > 0 ? (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {visible.map((e) =>
              e.course ? (
                <li key={e.id}>
                  <CourseCard
                    course={e.course}
                    href={e.hasAccess ? `/dashboard/courses/${e.course.slug}` : `/courses/${e.course.slug}`}
                    footer={
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <EnrollmentBadge enrollment={e} />
                        <span className="text-ink-muted">Since {formatDate(e.enrolledAt)}</span>
                      </div>
                    }
                  />
                </li>
              ) : null,
            )}
          </ul>
        ) : (
          <EmptyState
            icon={<BookOpenIcon className="size-6" />}
            title="No courses yet"
            action={
              <ButtonLink href="/courses">
                <CompassIcon className="size-4" />
                Browse courses
              </ButtonLink>
            }
          >
            When you enroll in a course it appears here.
          </EmptyState>
        )}
        {unpublished > 0 ? (
          <p className="text-sm text-ink-muted">
            {unpublished === 1 ? 'One course you enrolled in is' : `${unpublished} courses you enrolled in are`} not published at the moment.
          </p>
        ) : null}
      </section>

      {available.length > 0 ? (
        <section aria-labelledby="available-title" className="flex flex-col gap-4">
          <div>
            <h2 id="available-title" className="text-xl text-ink">
              Available to you
            </h2>
            <p className="text-sm text-ink-muted">Free courses{activePlans.length > 0 ? ' and courses your membership includes' : ''}. Enroll to add them to your list.</p>
          </div>
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
            {available.map(({ course, via }) => (
              <li key={course.id}>
                <CourseCard
                  course={course}
                  footer={
                    <EnrollForm
                      courseId={course.id}
                      courseSlug={course.slug}
                      label={via === 'free' ? 'Enroll for free' : 'Enroll with my membership'}
                    />
                  }
                />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
