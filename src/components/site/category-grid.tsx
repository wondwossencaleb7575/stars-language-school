import Link from 'next/link';
import type { CategorySummary } from '@/server/db/catalog';
import { ArrowRightIcon } from '@/components/ui/icons';
import { pluralize } from '@/lib/utils/format';

export function CategoryGrid({ categories }: { categories: CategorySummary[] }) {
  return (
    <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {categories.map((c) => (
        <li key={c.id}>
          <Link
            href={`/courses?category=${encodeURIComponent(c.slug)}`}
            className="group flex h-full flex-col gap-2 rounded-2xl border border-line bg-surface-raised p-5 shadow-soft transition hover:-translate-y-0.5 hover:border-brand/30 hover:shadow-card"
          >
            <span className="flex items-center justify-between gap-3">
              <span className="font-heading text-lg font-semibold text-ink">{c.name}</span>
              <ArrowRightIcon className="size-5 text-ink-subtle transition group-hover:translate-x-0.5 group-hover:text-brand" />
            </span>
            {c.description ? <span className="line-clamp-2 text-sm leading-relaxed text-ink-muted">{c.description}</span> : null}
            <span className="mt-auto pt-1 text-sm font-medium text-brand">{pluralize(c.courseCount, 'course')}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
