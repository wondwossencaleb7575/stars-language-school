import Link from 'next/link';
import { ChevronLeftIcon, ChevronRightIcon } from './icons';
import { cn } from '@/lib/utils/cn';

export function Pagination({ page, pageCount, hrefFor }: { page: number; pageCount: number; hrefFor: (page: number) => string }) {
  if (pageCount <= 1) return null;
  const pages = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === pageCount || Math.abs(p - page) <= 1,
  );
  const item = 'inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg px-3 text-sm font-semibold';
  return (
    <nav aria-label="Pages" className="flex items-center justify-center gap-1.5">
      {page > 1 ? (
        <Link href={hrefFor(page - 1)} className={cn(item, 'gap-1 text-ink hover:bg-surface-sunken')} rel="prev">
          <ChevronLeftIcon className="size-4" />
          Previous
        </Link>
      ) : null}
      <ul className="flex items-center gap-1">
        {pages.map((p, i) => (
          <li key={p} className="flex items-center gap-1">
            {i > 0 && p - (pages[i - 1] ?? p) > 1 ? <span className="px-1 text-ink-subtle">…</span> : null}
            <Link
              href={hrefFor(p)}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`Page ${p}`}
              className={cn(item, p === page ? 'bg-brand text-on-brand' : 'text-ink hover:bg-surface-sunken')}
            >
              {p}
            </Link>
          </li>
        ))}
      </ul>
      {page < pageCount ? (
        <Link href={hrefFor(page + 1)} className={cn(item, 'gap-1 text-ink hover:bg-surface-sunken')} rel="next">
          Next
          <ChevronRightIcon className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
