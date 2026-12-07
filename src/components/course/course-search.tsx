import { SearchIcon } from '@/components/ui/icons';
import { controlClasses } from '@/components/ui/field';
import { buttonClasses } from '@/components/ui/button';
import { cn } from '@/lib/utils/cn';

/** Plain GET form: works without JavaScript, and results are shareable URLs. */
export function CourseSearch({ query, category }: { query: string; category: string | null }) {
  return (
    <form action="/courses" method="get" role="search" aria-label="Search courses" className="flex w-full max-w-2xl gap-2">
      <label htmlFor="course-search" className="sr-only">
        Search courses
      </label>
      <div className="relative flex-1">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 size-5 -translate-y-1/2 text-ink-subtle" />
        <input
          id="course-search"
          type="search"
          name="q"
          defaultValue={query}
          maxLength={100}
          placeholder="Search by title, topic, level or instructor"
          className={cn(controlClasses, 'min-h-12 pl-11')}
          autoComplete="off"
          enterKeyHint="search"
        />
      </div>
      {category ? <input type="hidden" name="category" value={category} /> : null}
      <button type="submit" className={buttonClasses({ size: 'lg' })}>
        Search
      </button>
    </form>
  );
}
