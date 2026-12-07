import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { AccessPanel, AccessRoutes } from '@/components/course/access-panel';
import { Curriculum } from '@/components/course/curriculum';
import { InstructorCard } from '@/components/course/instructor-card';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { BookOpenIcon, CheckIcon, ClockIcon, GlobeIcon, GraduationIcon } from '@/components/ui/icons';
import { PendingContent } from '@/components/ui/pending-content';
import { TextBlocks } from '@/components/ui/text-blocks';
import { formatMinutes, formatSeconds, pluralize } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { resolveCourseViewer } from '@/server/course-viewer';
import { getCourseDetail } from '@/server/db/catalog';
import { plansIncludingCourse } from '@/server/db/plans';
import { getSiteSettings } from '@/server/db/site';

type Params = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  if (!slugSchema.safeParse(slug).success) return null;
  return getCourseDetail(slug);
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const course = await load((await params).slug);
  if (!course) return { title: 'Course not found' };
  return { title: course.title, description: course.summary ?? undefined };
}

export default async function CoursePage({ params }: Params) {
  const { slug } = await params;
  const course = await load(slug);
  if (!course) notFound();
  const [plans, settings] = await Promise.all([plansIncludingCourse(course.slug), getSiteSettings()]);
  const viewer = await resolveCourseViewer(course, plans);
  const placeholders = settings.showContentPlaceholders;
  const duration = course.estimatedMinutes
    ? formatMinutes(course.estimatedMinutes)
    : course.totalLessonSeconds
      ? formatSeconds(course.totalLessonSeconds)
      : null;

  const facts = [
    { icon: BookOpenIcon, label: 'Lessons', value: pluralize(course.lessonCount, 'lesson') },
    duration && { icon: ClockIcon, label: 'Duration', value: duration },
    course.level && { icon: GraduationIcon, label: 'Level', value: course.level },
    course.targetLanguage && { icon: GlobeIcon, label: 'Language', value: course.targetLanguage },
  ].filter((f): f is { icon: typeof BookOpenIcon; label: string; value: string } => Boolean(f));

  return (
    <>
      <header className="bg-hero border-b border-line">
        <div className="page-container grid grid-cols-1 items-start gap-10 py-10 lg:grid-cols-[1fr_380px] lg:py-14">
          <div className="flex flex-col gap-5">
            <Breadcrumbs
              items={[
                { label: 'Courses', href: '/courses' },
                ...(course.category ? [{ label: course.category.name, href: `/courses?category=${course.category.slug}` }] : []),
                { label: course.title },
              ]}
            />
            <div className="flex flex-wrap gap-2">
              {course.isFree ? <Badge tone="success">Free</Badge> : null}
              {plans.length > 0 && !course.isFree ? <Badge tone="brand">Included in membership</Badge> : null}
              {viewer.unlocked ? <Badge tone="success">Enrolled</Badge> : null}
            </div>
            <h1 className="text-4xl text-ink sm:text-5xl">{course.title}</h1>
            {course.summary ? <p className="max-w-2xl text-lg leading-relaxed text-ink-muted">{course.summary}</p> : null}
            <dl className="flex flex-wrap gap-x-6 gap-y-3 pt-1">
              {facts.map((f) => (
                <div key={f.label} className="flex items-center gap-2 text-sm">
                  <f.icon className="size-5 text-brand" />
                  <dt className="sr-only">{f.label}</dt>
                  <dd className="font-medium text-ink">{f.value}</dd>
                </div>
              ))}
            </dl>
            {course.instructorsDetailed.length > 0 ? (
              <p className="text-sm text-ink-muted">
                Taught by{' '}
                {course.instructorsDetailed.map((i, idx) => (
                  <span key={i.slug}>
                    {idx > 0 ? ', ' : ''}
                    <a href={`/instructors/${i.slug}`} className="font-semibold text-ink underline-offset-2 hover:text-brand hover:underline">
                      {i.name}
                    </a>
                  </span>
                ))}
              </p>
            ) : null}
          </div>
          {/* On wide screens the panel overlaps the content below (whose right column is empty). */}
          <div className="relative z-10 lg:-mb-56">
            <AccessPanel course={course} cta={viewer.cta} plans={plans} />
          </div>
        </div>
      </header>

      {/* Same left column as the header, so the text lines up under the title. */}
      <div className="page-container py-12 lg:pr-[calc(380px+4.5rem)]">
        <div className="flex min-w-0 flex-col gap-12">
          {course.learningObjectives.length > 0 ? (
            <section aria-labelledby="objectives-title" className="rounded-2xl border border-line bg-surface-raised p-6 shadow-soft sm:p-8">
              <h2 id="objectives-title" className="text-2xl text-ink">
                What you will learn
              </h2>
              <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {course.learningObjectives.map((o) => (
                  <li key={o} className="flex items-start gap-3 text-ink">
                    <CheckIcon className="mt-0.5 size-5 shrink-0 text-success" />
                    <span>{o}</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : placeholders ? (
            <PendingContent label="learning objectives for this course" />
          ) : null}

          {course.description ? (
            <section aria-labelledby="about-title" className="flex flex-col gap-4">
              <h2 id="about-title" className="text-2xl text-ink">
                About this course
              </h2>
              <TextBlocks text={course.description} className="reading flex flex-col gap-4 text-ink-muted" />
            </section>
          ) : null}

          <section aria-labelledby="curriculum-title" className="flex flex-col gap-4">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <h2 id="curriculum-title" className="text-2xl text-ink">
                Curriculum
              </h2>
              <p className="text-sm text-ink-muted">
                {pluralize(course.lessonCount, 'lesson')}
                {course.totalLessonSeconds ? ` · ${formatSeconds(course.totalLessonSeconds)} of lessons` : ''}
              </p>
            </div>
            {course.curriculum.length > 0 ? (
              <Curriculum courseSlug={course.slug} modules={course.curriculum} unlocked={viewer.unlocked} />
            ) : (
              <p className="rounded-2xl border border-dashed border-line-strong p-6 text-center text-ink-muted">
                Lessons for this course will be published soon.
              </p>
            )}
          </section>

          {course.requirements.length > 0 ? (
            <section aria-labelledby="requirements-title" className="flex flex-col gap-4">
              <h2 id="requirements-title" className="text-2xl text-ink">
                Requirements
              </h2>
              <ul className="flex list-disc flex-col gap-2 pl-5 text-ink-muted marker:text-brand">
                {course.requirements.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          ) : placeholders ? (
            <PendingContent label="course requirements (or confirmation that there are none)" />
          ) : null}

          <section aria-labelledby="access-title" className="flex flex-col gap-4">
            <h2 id="access-title" className="text-2xl text-ink">
              How to get access
            </h2>
            <AccessRoutes course={course} plans={plans} />
          </section>

          {course.instructorsDetailed.length > 0 ? (
            <section aria-labelledby="instructors-title" className="flex flex-col gap-4">
              <h2 id="instructors-title" className="text-2xl text-ink">
                {course.instructorsDetailed.length === 1 ? 'Your instructor' : 'Your instructors'}
              </h2>
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {course.instructorsDetailed.map((i) => (
                  <li key={i.slug}>
                    <InstructorCard instructor={i} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
