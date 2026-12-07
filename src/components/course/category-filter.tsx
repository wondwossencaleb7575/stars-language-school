import Link from 'next/link';
import type { CategorySummary } from '@/server/db/catalog';
import { cn } from '@/lib/utils/cn';

function hrefFor(query: string, category: string | null): string {
  const params = new URLSearchParams();
  if (query) params.set('q', query);
  if (category) params.set('category', category);
  const qs = params.toString();
  return qs ? `/courses?${qs}` : '/courses';
}

export function CategoryFilter({
  categories,
  active,
  query,
}: {
  categories: CategorySummary[];
  active: string | null;
  query: string;
}) {
  if (categories.length === 0) return null;
  const chip = (selected: boolean) =>
    cn(
      'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold whitespace-nowrap transition-colors',
      selected
        ? 'border-brand bg-brand text-on-brand shadow-soft'
        : 'border-line-strong bg-surface-raised text-ink hover:border-brand/40 hover:bg-brand-soft',
    );
  return (
    <nav aria-label="Filter by category" className="-mx-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      <ul className="flex gap-2 sm:flex-wrap">
        <li>
          <Link href={hrefFor(query, null)} className={chip(active === null)} aria-current={active === null ? 'page' : undefined}>
            All courses
          </Link>
        </li>
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={hrefFor(query, c.slug)}
              className={chip(active === c.slug)}
              aria-current={active === c.slug ? 'page' : undefined}
            >
              {c.name}
              <span className={cn('text-xs', active === c.slug ? 'text-on-brand/80' : 'text-ink-muted')}>{c.courseCount}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export { hrefFor as courseListHref };
