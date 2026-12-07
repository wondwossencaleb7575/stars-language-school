import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CourseCard } from '@/components/course/course-card';
import { Avatar } from '@/components/ui/avatar';
import { Breadcrumbs } from '@/components/ui/breadcrumbs';
import { TextBlocks } from '@/components/ui/text-blocks';
import { pluralize } from '@/lib/utils/format';
import { slugSchema } from '@/lib/validation/common';
import { getInstructorProfile } from '@/server/db/catalog';

type Params = { params: Promise<{ slug: string }> };

async function load(slug: string) {
  return slugSchema.safeParse(slug).success ? getInstructorProfile(slug) : null;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const instructor = await load((await params).slug);
  return { title: instructor ? instructor.name : 'Instructor not found' };
}

export default async function InstructorPage({ params }: Params) {
  const instructor = await load((await params).slug);
  if (!instructor) notFound();
  return (
    <>
      <header className="bg-hero border-b border-line">
        <div className="page-container flex flex-col gap-6 py-12">
          <Breadcrumbs items={[{ label: 'Instructors', href: '/instructors' }, { label: instructor.name }]} />
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <Avatar name={instructor.name} src={instructor.photoUrl} size="xl" />
            <div className="flex flex-col gap-2">
              <h1 className="text-4xl text-ink">{instructor.name}</h1>
              <p className="text-ink-muted">{pluralize(instructor.courses.length, 'published course')}</p>
            </div>
          </div>
          {instructor.bio ? <TextBlocks text={instructor.bio} className="reading flex flex-col gap-4 text-ink-muted" /> : null}
        </div>
      </header>
      <section aria-labelledby="instructor-courses" className="page-container flex flex-col gap-6 py-12">
        <h2 id="instructor-courses" className="text-2xl text-ink">
          Courses
        </h2>
        {instructor.courses.length > 0 ? (
          <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {instructor.courses.map((c) => (
              <li key={c.id}>
                <CourseCard course={c} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-ink-muted">No published course yet.</p>
        )}
      </section>
    </>
  );
}
