import type { ReactNode } from 'react';
import Link from 'next/link';
import type { CourseCard as CourseCardData } from '@/server/db/catalog';
import { Badge } from '@/components/ui/badge';
import { BookOpenIcon, ClockIcon, UserIcon } from '@/components/ui/icons';
import { formatMinutes, formatPrice, pluralize } from '@/lib/utils/format';
import { CourseCover } from './course-cover';

/** Reusable course card: the whole card is one link (a single tab stop). */
export function CourseCard({
  course,
  href,
  footer,
  priority,
}: {
  course: CourseCardData;
  href?: string;
  footer?: ReactNode;
  priority?: boolean;
}) {
  const link = href ?? `/courses/${course.slug}`;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-soft transition duration-200 hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-card focus-within:shadow-card">
      <CourseCover title={course.title} slug={course.slug} coverUrl={course.coverUrl} label={course.category?.name} priority={priority} />
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap items-center gap-2">
          {course.isFree ? <Badge tone="success">Free</Badge> : null}
          {course.level ? <Badge tone="brand">{course.level}</Badge> : null}
          {!course.isFree && course.price ? <Badge tone="neutral">{formatPrice(course.price.minor, course.price.currency)}</Badge> : null}
        </div>
        <h3 className="text-xl leading-snug text-ink">
          <Link href={link} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none group-focus-within:underline">
            {course.title}
          </Link>
        </h3>
        {course.summary ? <p className="line-clamp-3 text-[0.9375rem] leading-relaxed text-ink-muted">{course.summary}</p> : null}
        <dl className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-1.5 pt-2 text-sm text-ink-muted">
          <div className="flex items-center gap-1.5">
            <dt className="sr-only">Lessons</dt>
            <BookOpenIcon className="size-4" />
            <dd>{pluralize(course.lessonCount, 'lesson')}</dd>
          </div>
          {course.estimatedMinutes ? (
            <div className="flex items-center gap-1.5">
              <dt className="sr-only">Duration</dt>
              <ClockIcon className="size-4" />
              <dd>{formatMinutes(course.estimatedMinutes)}</dd>
            </div>
          ) : null}
          {course.instructors[0] ? (
            <div className="flex min-w-0 items-center gap-1.5">
              <dt className="sr-only">Instructor</dt>
              <UserIcon className="size-4 shrink-0" />
              <dd className="truncate">{course.instructors.map((i) => i.name).join(', ')}</dd>
            </div>
          ) : null}
        </dl>
        {footer ? <div className="relative z-10 border-t border-line pt-3">{footer}</div> : null}
      </div>
    </article>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface-raised">
      <div className="skeleton aspect-[16/9]" />
      <div className="flex flex-col gap-3 p-5">
        <div className="skeleton h-5 w-16 rounded-full" />
        <div className="skeleton h-6 w-3/4 rounded" />
        <div className="skeleton h-4 w-full rounded" />
        <div className="skeleton h-4 w-2/3 rounded" />
      </div>
    </div>
  );
}
