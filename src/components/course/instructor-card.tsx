import Link from 'next/link';
import { Avatar } from '@/components/ui/avatar';
import { ArrowRightIcon } from '@/components/ui/icons';

export function InstructorCard({
  instructor,
  meta,
}: {
  instructor: { slug: string; name: string; photoUrl: string | null; bio: string | null };
  meta?: string;
}) {
  return (
    <article className="group relative flex h-full flex-col gap-4 rounded-2xl border border-line bg-surface-raised p-6 shadow-soft transition hover:border-brand/30 hover:shadow-card">
      <div className="flex items-center gap-4">
        <Avatar name={instructor.name} src={instructor.photoUrl} size="lg" />
        <div className="min-w-0">
          <h3 className="text-lg text-ink">
            <Link href={`/instructors/${instructor.slug}`} className="after:absolute after:inset-0 after:content-['']">
              {instructor.name}
            </Link>
          </h3>
          {meta ? <p className="text-sm text-ink-muted">{meta}</p> : null}
        </div>
      </div>
      {instructor.bio ? <p className="line-clamp-4 text-[0.9375rem] leading-relaxed text-ink-muted">{instructor.bio}</p> : null}
      <span className="mt-auto inline-flex items-center gap-1 text-sm font-semibold text-brand">
        View profile
        <ArrowRightIcon className="size-4 transition group-hover:translate-x-0.5" />
      </span>
    </article>
  );
}
