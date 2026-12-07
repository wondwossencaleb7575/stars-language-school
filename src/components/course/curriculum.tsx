import Link from 'next/link';
import type { CourseModuleOutline } from '@/server/db/catalog';
import { Badge } from '@/components/ui/badge';
import { ChevronDownIcon, FileTextIcon, LockIcon, PlayCircleIcon } from '@/components/ui/icons';
import { cn } from '@/lib/utils/cn';
import { formatSeconds, pluralize } from '@/lib/utils/format';

/**
 * Course curriculum. Lesson outlines are public; what a row links to depends on
 * access: a preview lesson opens its public preview, an unlocked course opens
 * the lesson in the student area, and everything else shows a lock.
 */
export function Curriculum({
  courseSlug,
  modules,
  unlocked,
  currentLessonSlug,
  compact = false,
}: {
  courseSlug: string;
  modules: CourseModuleOutline[];
  /** The viewer has access to every lesson (enrolled with access). */
  unlocked: boolean;
  currentLessonSlug?: string;
  compact?: boolean;
}) {
  // Lesson numbers run across modules (1, 2, 3 ... not restarting per module).
  const offsets = modules.map((_, i) => modules.slice(0, i).reduce((n, m) => n + m.lessons.length, 0));
  return (
    <div className="flex flex-col gap-3">
      {modules.map((m, mi) => {
        const seconds = m.lessons.every((l) => l.durationSeconds !== null)
          ? m.lessons.reduce((s, l) => s + (l.durationSeconds ?? 0), 0)
          : null;
        const containsCurrent = m.lessons.some((l) => l.slug === currentLessonSlug);
        return (
          <details
            key={m.id ?? `loose-${mi}`}
            open={compact ? containsCurrent || mi === 0 : mi < 2}
            className="group overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-soft"
          >
            <summary className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-surface-sunken/50">
              <span className="flex min-w-0 flex-col">
                <span className="font-heading text-lg font-semibold text-ink">{m.title ?? 'Lessons'}</span>
                <span className="text-sm text-ink-muted">
                  {pluralize(m.lessons.length, 'lesson')}
                  {seconds ? ` · ${formatSeconds(seconds)}` : ''}
                </span>
              </span>
              <ChevronDownIcon className="size-5 shrink-0 text-ink-muted transition-transform group-open:rotate-180" />
            </summary>
            {m.summary && !compact ? <p className="px-5 pb-3 text-sm text-ink-muted">{m.summary}</p> : null}
            <ol className="divide-y divide-line border-t border-line">
              {m.lessons.map((l, li) => {
                const number = (offsets[mi] ?? 0) + li + 1;
                const href = unlocked
                  ? `/dashboard/courses/${courseSlug}/lessons/${l.slug}`
                  : l.isPreview
                    ? `/courses/${courseSlug}/lessons/${l.slug}`
                    : null;
                const current = l.slug === currentLessonSlug;
                const content = (
                  <>
                    <span
                      className={cn(
                        'flex size-8 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                        current ? 'bg-brand text-on-brand' : 'bg-surface-sunken text-ink-muted',
                      )}
                      aria-hidden="true"
                    >
                      {number}
                    </span>
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className={cn('font-medium', href ? 'text-ink' : 'text-ink-muted')}>{l.title}</span>
                      {l.summary && !compact ? <span className="line-clamp-2 text-sm text-ink-muted">{l.summary}</span> : null}
                    </span>
                    <span className="flex shrink-0 items-center gap-2 text-sm text-ink-muted">
                      {l.isPreview && !unlocked ? <Badge tone="success">Preview</Badge> : null}
                      {l.durationSeconds ? <span className="hidden sm:inline">{formatSeconds(l.durationSeconds)}</span> : null}
                      {href ? (
                        l.hasVideo ? (
                          <PlayCircleIcon className="size-5 text-brand" />
                        ) : (
                          <FileTextIcon className="size-5 text-brand" />
                        )
                      ) : (
                        <>
                          <LockIcon className="size-4.5 text-ink-subtle" />
                          <span className="sr-only">Locked</span>
                        </>
                      )}
                    </span>
                  </>
                );
                return (
                  <li key={l.id}>
                    {href ? (
                      <Link
                        href={href}
                        aria-current={current ? 'page' : undefined}
                        className={cn(
                          'flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-soft/60',
                          current && 'bg-brand-soft',
                        )}
                      >
                        {content}
                      </Link>
                    ) : (
                      <div className="flex items-center gap-3 px-5 py-3.5">{content}</div>
                    )}
                  </li>
                );
              })}
            </ol>
          </details>
        );
      })}
    </div>
  );
}
