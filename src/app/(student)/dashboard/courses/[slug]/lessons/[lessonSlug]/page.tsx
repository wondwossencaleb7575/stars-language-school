import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { Curriculum } from '@/components/course/curriculum';
import { VideoPlaceholder } from '@/components/course/video-placeholder';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { ButtonLink } from '@/components/ui/button';
import { ArrowLeftIcon, ArrowRightIcon } from '@/components/ui/icons';
import { TextBlocks } from '@/components/ui/text-blocks';
import { formatSeconds } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { requireStudent } from '@/server/auth/session';
import { getCourseDetail } from '@/server/db/catalog';
import { getLessonBodyForStudent, getMyCourseAccess } from '@/server/db/student';

type Params = { params: Promise<{ slug: string; lessonSlug: string }> };

async function load(slug: string, lessonSlug: string) {
  if (!slugSchema.safeParse(slug).success || !slugSchema.safeParse(lessonSlug).success) return null;
  const course = await getCourseDetail(slug);
  if (!course) return null;
  const lessons = course.curriculum.flatMap((m) => m.lessons);
  const index = lessons.findIndex((l) => l.slug === lessonSlug);
  const lesson = lessons[index];
  if (!lesson) return null;
  return { course, lesson, previous: lessons[index - 1] ?? null, next: lessons[index + 1] ?? null, position: index + 1, total: lessons.length };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, lessonSlug } = await params;
  const found = await load(slug, lessonSlug);
  return { title: found ? found.lesson.title : 'Lesson' };
}

/**
 * Lesson view for enrolled students. The text is read with the student's own
 * session (Row Level Security decides); video playback arrives in Phase 5 and
 * no video identifier is sent to the browser.
 */
export default async function StudentLessonPage({ params }: Params) {
  const { slug, lessonSlug } = await params;
  await requireStudent(`/dashboard/courses/${slug}/lessons/${lessonSlug}`);
  const found = await load(slug, lessonSlug);
  if (!found) notFound();
  const { course, lesson, previous, next, position, total } = found;

  // Without access to the course, the public lesson page shows the preview or the lock.
  const access = await getMyCourseAccess([course.id]);
  if (!access.get(course.id)) redirect(`/courses/${course.slug}/lessons/${lesson.slug}`);
  // A lesson may have no written notes (no row), which reads the same as no access;
  // access was just confirmed by the database, so an empty result means no notes.
  const content = await getLessonBodyForStudent(lesson.id);
  const base = `/dashboard/courses/${course.slug}/lessons`;

  return (
    <div className="grid grid-cols-1 gap-8 xl:grid-cols-[1fr_320px]">
      <article className="flex min-w-0 flex-col gap-6">
        <Breadcrumbs
          items={[
            { label: 'My courses', href: '/dashboard/courses' },
            { label: course.title, href: `/dashboard/courses/${course.slug}` },
            { label: lesson.title },
          ]}
        />
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            <Badge tone="brand">
              Lesson {position} of {total}
            </Badge>
            {lesson.durationSeconds ? <Badge>{formatSeconds(lesson.durationSeconds)}</Badge> : null}
          </div>
          <h1 className="text-3xl text-ink sm:text-4xl">{lesson.title}</h1>
          {lesson.summary ? <p className="text-lg text-ink-muted">{lesson.summary}</p> : null}
        </header>
        {lesson.hasVideo ? <VideoPlaceholder /> : null}
        {content.body ? (
          <TextBlocks text={content.body} className="reading flex flex-col gap-4" />
        ) : (
          <p className="text-ink-muted">This lesson has no written notes.</p>
        )}
        <nav aria-label="Lesson navigation" className="mt-4 flex flex-col gap-3 border-t border-line pt-6 sm:flex-row sm:justify-between">
          {previous ? (
            <ButtonLink href={`${base}/${previous.slug}`} variant="secondary" className="justify-start">
              <ArrowLeftIcon className="size-4" />
              <span className="truncate">Previous: {previous.title}</span>
            </ButtonLink>
          ) : (
            <span />
          )}
          {next ? (
            <ButtonLink href={`${base}/${next.slug}`} className="justify-end">
              <span className="truncate">Next: {next.title}</span>
              <ArrowRightIcon className="size-4" />
            </ButtonLink>
          ) : (
            <ButtonLink href={`/dashboard/courses/${course.slug}`} variant="secondary">
              Back to course
            </ButtonLink>
          )}
        </nav>
      </article>
      <aside aria-labelledby="course-lessons" className="flex flex-col gap-3">
        <h2 id="course-lessons" className="text-lg text-ink">
          Course lessons
        </h2>
        <Curriculum courseSlug={course.slug} modules={course.curriculum} unlocked currentLessonSlug={lesson.slug} compact />
      </aside>
    </div>
  );
}
