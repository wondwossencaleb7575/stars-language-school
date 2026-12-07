import { CourseCardSkeleton } from '@/components/course/course-card';
import { LoadingRegion, Skeleton } from '@/components/ui/skeleton';

export default function Loading() {
  return (
    <LoadingRegion label="Loading courses">
      <div className="bg-hero border-b border-line">
        <div className="page-container flex flex-col gap-4 py-12 sm:py-16">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-12 w-full max-w-xl" />
          <Skeleton className="h-6 w-full max-w-lg" />
          <Skeleton className="mt-2 h-12 w-full max-w-2xl" />
        </div>
      </div>
      <div className="page-container flex flex-col gap-8 py-10 sm:py-12">
        <div className="flex gap-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-10 w-28 rounded-full" />
          ))}
        </div>
        <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <li key={i}>
              <CourseCardSkeleton />
            </li>
          ))}
        </ul>
      </div>
    </LoadingRegion>
  );
}
