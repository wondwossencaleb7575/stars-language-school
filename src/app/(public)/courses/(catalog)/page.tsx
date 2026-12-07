import type { Metadata } from 'next';
import { z } from 'zod';
import { CategoryFilter, courseListHref } from '@/components/course/category-filter';
import { CourseCard } from '@/components/course/course-card';
import { CourseSearch } from '@/components/course/course-search';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { BookOpenIcon, SearchIcon } from '@/components/ui/icons';
import { Pagination } from '@/components/ui/pagination';
import { PageHeader } from '@/components/ui/section';
import { slugSchema } from '@/lib/validation/common';
import { listCategories, searchCourses } from '@/server/db/catalog';

export const metadata: Metadata = {
  title: 'Courses',
  description: 'Browse and search the published courses.',
};

const paramsSchema = z.object({
  q: z.string().trim().max(100).catch(''),
  category: slugSchema.nullable().catch(null),
  page: z.coerce.number().int().min(1).max(500).catch(1),
});

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function CoursesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const raw = await searchParams;
  const { q, category: requested, page } = paramsSchema.parse({
    q: first(raw.q) ?? '',
    category: first(raw.category) ?? null,
    page: first(raw.page) ?? 1,
  });
  const categories = await listCategories();
  const activeCategory = requested && categories.some((c) => c.slug === requested) ? requested : null;
  const unknownCategory = requested !== null && activeCategory === null;
  const result = await searchCourses({ query: q || null, categorySlug: activeCategory, page });
  const categoryName = categories.find((c) => c.slug === activeCategory)?.name;

  const pageHref = (p: number) => {
    const base = courseListHref(q, activeCategory);
    if (p === 1) return base;
    return `${base}${base.includes('?') ? '&' : '?'}page=${p}`;
  };

  let summary: string;
  if (q) summary = `${result.total} ${result.total === 1 ? 'result' : 'results'} for “${q}”${categoryName ? ` in ${categoryName}` : ''}`;
  else summary = `${result.total} ${result.total === 1 ? 'course' : 'courses'}${categoryName ? ` in ${categoryName}` : ''}`;

  return (
    <>
      <PageHeader
        eyebrow="Courses"
        title="Explore the course catalog"
        description="Search by topic, level or instructor, or narrow the list by category."
      >
        <div className="pt-2">
          <CourseSearch query={q} category={activeCategory} />
        </div>
      </PageHeader>

      <div className="page-container flex flex-col gap-8 py-10 sm:py-12">
        <CategoryFilter categories={categories} active={activeCategory} query={q} />

        {unknownCategory ? (
          <p className="text-sm text-ink-muted">That category does not exist, so all categories are shown.</p>
        ) : null}

        <p className="text-sm font-medium text-ink-muted" aria-live="polite">
          {summary}
        </p>

        {result.courses.length > 0 ? (
          <>
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {result.courses.map((c, i) => (
                <li key={c.id}>
                  <CourseCard course={c} priority={i < 3} />
                </li>
              ))}
            </ul>
            <Pagination page={result.page} pageCount={result.pageCount} hrefFor={pageHref} />
          </>
        ) : q || activeCategory ? (
          <EmptyState
            icon={<SearchIcon className="size-6" />}
            title="No courses match"
            action={
              <ButtonLink href="/courses" variant="secondary">
                Show all courses
              </ButtonLink>
            }
          >
            {q ? 'Try fewer or different words, check the spelling, or remove the category filter.' : 'This category has no published courses yet.'}
          </EmptyState>
        ) : page > 1 ? (
          <EmptyState
            icon={<BookOpenIcon className="size-6" />}
            title="This page is empty"
            action={
              <ButtonLink href="/courses" variant="secondary">
                Back to the first page
              </ButtonLink>
            }
          />
        ) : (
          <EmptyState icon={<BookOpenIcon className="size-6" />} title="No courses yet">
            The school has not published any course yet. Please check back soon.
          </EmptyState>
        )}
      </div>
    </>
  );
}
