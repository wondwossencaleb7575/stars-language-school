import type { Metadata } from 'next';
import { InstructorCard } from '@/components/course/instructor-card';
import { EmptyState } from '@/components/ui/empty-state';
import { UsersIcon } from '@/components/ui/icons';
import { PageHeader } from '@/components/ui/section';
import { pluralize } from '@/lib/utils/format';
import { listInstructors } from '@/server/db/catalog';

export const metadata: Metadata = { title: 'Instructors', description: 'The instructors who teach on the platform.' };

export default async function InstructorsPage() {
  const instructors = await listInstructors();
  return (
    <>
      <PageHeader eyebrow="Instructors" title="Meet the instructors" description="The people behind the courses." />
      <div className="page-container py-12">
        {instructors.length > 0 ? (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {instructors.map((i) => (
              <li key={i.slug}>
                <InstructorCard instructor={i} meta={pluralize(i.courseCount, 'course')} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState icon={<UsersIcon className="size-6" />} title="No instructor profiles yet">
            Instructor profiles will be published soon.
          </EmptyState>
        )}
      </div>
    </>
  );
}
