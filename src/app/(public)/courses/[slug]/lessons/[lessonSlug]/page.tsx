import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Curriculum } from '@/components/course/curriculum';
import { VideoPlaceholder } from '@/components/course/video-placeholder';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { ButtonLink } from '@/components/ui/button';
import { ArrowRightIcon, LockIcon } from '@/components/ui/icons';
import { TextBlocks } from '@/components/ui/text-blocks';
import { formatSeconds } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { resolveCourseViewer } from '@/server/course-viewer';
import { getCourseDetail, getPreviewLessonBody } from '@/server/db/catalog';
import { plansIncludingCourse } from '@/server/db/plans';

type Params = { params: Promise<{ slug: string; lessonSlug: string }> };

async function load(slug: string, lessonSlug: string) {
  if (!slugSchema.safeParse(slug).success || !slugSchema.safeParse(lessonSlug).success) return null;
  const course = await getCourseDetail(slug);
  if (!course) return null;
  const lesson = course.curriculum.flatMap((m) => m.lessons).find((l) => l.slug === lessonSlug);
  return lesson ? { course, lesson } : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug, lessonSlug } = await params;
  const found = await load(slug, lessonSlug);
  if (!found) return { title: 'Lesson not found' };
  return { title: `${found.lesson.title} · ${found.course.title}` };
}

/**
 * Public lesson page. Preview lessons show their text to everyone; any other
 * lesson shows only its outline and a lock. The protected text is never read
 * here (Row Level Security would not return it to a visitor anyway).
 */
export default async function LessonPreviewPage({ params }: Params) {
  const { slug, lessonSlug } = await params;
  const found = await load(slug, lessonSlug);
  if (!found) notFound();
  const { course, lesson } = found;
  const plans = await plansIncludingCourse(course.slug);
  const viewer = await resolveCourseViewer(course, plans);
  const body = lesson.isPreview ? await getPreviewLessonBody(lesson.id) : null;
  const next = encodeURIComponent(`/courses/${course.slug}/lessons/${lesson.slug}`);

  return (
    <div className="page-container grid grid-cols-1 gap-10 py-10 lg:grid-cols-[1fr_340px]">
      <article className="flex min-w-0 flex-col gap-6">
        <Breadcrumbs
          items={[
            { label: 'Courses', href: '/courses' },
            { label: course.title, href: `/courses/${course.slug}` },
            { label: lesson.title },
          ]}
        />
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {lesson.isPreview ? <Badge tone="success">Free preview</Badge> : <Badge icon={<LockIcon className="size-3.5" />}>Enrolled students</Badge>}
            {lesson.durationSeconds ? <Badge>{formatSeconds(lesson.durationSeconds)}</Badge> : null}
          </div>
          <h1 className="text-3xl text-ink sm:text-4xl">{lesson.title}</h1>
          {lesson.summary ? <p className="text-lg text-ink-muted">{lesson.summary}</p> : null}
        </header>

        {viewer.unlocked ? (
          <Alert tone="success" title="You are enrolled in this course">
            <a href={`/dashboard/courses/${course.slug}/lessons/${lesson.slug}`}>Open this lesson in your dashboard</a> to
            follow the whole course.
          </Alert>
        ) : null}

        {lesson.isPreview ? (
          <>
            {lesson.hasVideo ? <VideoPlaceholder /> : null}
            {body ? (
              <TextBlocks text={body} className="reading flex flex-col gap-4" />
            ) : !lesson.hasVideo ? (
              <p className="text-ink-muted">This preview has no notes yet.</p>
            ) : null}
            {!viewer.unlocked ? (
              <div className="flex flex-col items-start gap-4 rounded-2xl border border-line bg-brand-soft/60 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-heading text-lg font-semibold text-ink">Enjoying the preview?</p>
                  <p className="text-sm text-ink-muted">See how to get access to every lesson of {course.title}.</p>
                </div>
                <ButtonLink href={`/courses/${course.slug}`}>
                  View course
                  <ArrowRightIcon className="size-4" />
                </ButtonLink>
              </div>
            ) : null}
          </>
        ) : (
          <div className="flex flex-col items-center gap-4 rounded-2xl border border-line bg-surface-raised px-6 py-14 text-center shadow-soft">
            <span className="flex size-14 items-center justify-center rounded-full bg-surface-sunken text-ink-muted">
              <LockIcon className="size-7" />
            </span>
            <h2 className="text-2xl text-ink">This lesson is locked</h2>
            <p className="max-w-md text-ink-muted">
              {viewer.unlocked
                ? 'Open it from your dashboard to continue.'
                : 'Lessons open to students enrolled in the course. Free preview lessons are open to everyone.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {viewer.unlocked ? (
                <ButtonLink href={`/dashboard/courses/${course.slug}/lessons/${lesson.slug}`}>Open lesson</ButtonLink>
              ) : (
                <>
                  <ButtonLink href={`/courses/${course.slug}`}>How to get access</ButtonLink>
                  {!viewer.signedIn ? (
                    <ButtonLink href={`/login?next=${next}`} variant="secondary">
                      Sign in
                    </ButtonLink>
                  ) : null}
                </>
              )}
            </div>
          </div>
        )}
      </article>

      <aside aria-labelledby="lesson-list-title" className="flex flex-col gap-3">
        <h2 id="lesson-list-title" className="text-lg text-ink">
          Course lessons
        </h2>
        <Curriculum courseSlug={course.slug} modules={course.curriculum} unlocked={viewer.unlocked} currentLessonSlug={lesson.slug} compact />
      </aside>
    </div>
  );
}
