import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { CourseCover } from '@/components/course/course-cover';
import { Curriculum } from '@/components/course/curriculum';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { ButtonLink } from '@/components/ui/button';
import { ArrowRightIcon, BookOpenIcon, ClockIcon } from '@/components/ui/icons';
import { formatMinutes, formatSeconds, pluralize } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { requireStudent } from '@/server/auth/session';
import { getCourseDetail } from '@/server/db/catalog';
import { getMyCourseAccess } from '@/server/db/student';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const course = slugSchema.safeParse(slug).success ? await getCourseDetail(slug) : null;
  return { title: course?.title ?? 'Course' };
}

/** The enrolled student's course home. Without access, the public course page explains the options. */
export default async function LearnCoursePage({ params }: Params) {
  const { slug } = await params;
  await requireStudent(`/dashboard/courses/${slug}`);
  if (!slugSchema.safeParse(slug).success) notFound();
  const course = await getCourseDetail(slug);
  if (!course) notFound();
  const access = await getMyCourseAccess([course.id]);
  if (!access.get(course.id)) redirect(`/courses/${course.slug}`);

  const lessons = course.curriculum.flatMap((m) => m.lessons);
  const first = lessons[0];
  const duration = course.estimatedMinutes
    ? formatMinutes(course.estimatedMinutes)
    : course.totalLessonSeconds
      ? formatSeconds(course.totalLessonSeconds)
      : null;

  return (
    <div className="flex flex-col gap-8">
      <Breadcrumbs items={[{ label: 'My courses', href: '/dashboard/courses' }, { label: course.title }]} />
      <header className="grid grid-cols-1 gap-6 overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-soft md:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4 p-6 sm:p-8">
          <h1 className="text-3xl text-ink sm:text-4xl">{course.title}</h1>
          {course.summary ? <p className="text-ink-muted">{course.summary}</p> : null}
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-muted">
            <li className="flex items-center gap-1.5">
              <BookOpenIcon className="size-4 text-brand" />
              {pluralize(lessons.length, 'lesson')}
            </li>
            {duration ? (
              <li className="flex items-center gap-1.5">
                <ClockIcon className="size-4 text-brand" />
                {duration}
              </li>
            ) : null}
          </ul>
          <div className="rounded-xl bg-surface-sunken/70 p-4 text-sm text-ink-muted">
            Your progress through the lessons will be shown here once progress tracking is switched on in an upcoming update.
          </div>
          {first ? (
            <div>
              <ButtonLink href={`/dashboard/courses/${course.slug}/lessons/${first.slug}`} size="lg">
                Start with lesson 1
                <ArrowRightIcon className="size-5" />
              </ButtonLink>
            </div>
          ) : null}
        </div>
        <CourseCover title={course.title} slug={course.slug} coverUrl={course.coverUrl} className="hidden h-full md:block md:aspect-auto" sizes="300px" />
      </header>

      <section aria-labelledby="lessons-title" className="flex flex-col gap-4">
        <h2 id="lessons-title" className="text-2xl text-ink">
          Lessons
        </h2>
        {course.curriculum.length > 0 ? (
          <Curriculum courseSlug={course.slug} modules={course.curriculum} unlocked />
        ) : (
          <p className="text-ink-muted">Lessons for this course will be published soon.</p>
        )}
      </section>
    </div>
  );
}
