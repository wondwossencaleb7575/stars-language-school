import type { Metadata } from 'next';
import type { ComponentType, SVGProps } from 'react';
import { InstructorCard } from '@/components/course/instructor-card';
import { ContactDetails } from '@/components/site/contact-details';
import { ButtonLink } from '@/components/ui/button';
import { CompassIcon, GraduationIcon, LightbulbIcon, TargetIcon } from '@/components/ui/icons';
import { PendingContent } from '@/components/ui/pending-content';
import { PageHeader } from '@/components/ui/section';
import { TextBlocks } from '@/components/ui/text-blocks';
import { pluralize } from '@/lib/utils/format';
import { listInstructors } from '@/server/db/catalog';
import { getSiteSettings } from '@/server/db/site';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return { title: 'About', description: `About ${settings.organizationName}.` };
}

/**
 * Every section is configurable (platform settings content.about.*) and
 * shows only what the school has supplied. Nothing on this page is invented.
 */
export default async function AboutPage() {
  const [settings, instructors] = await Promise.all([getSiteSettings(), listInstructors()]);
  const { about } = settings;
  const placeholders = settings.showContentPlaceholders;
  const pillars: Array<{ key: string; title: string; text: string | null; icon: ComponentType<SVGProps<SVGSVGElement>> }> = [
    { key: 'mission', title: 'Our mission', text: about.mission, icon: TargetIcon },
    { key: 'vision', title: 'Our vision', text: about.vision, icon: CompassIcon },
    { key: 'philosophy', title: 'Our philosophy', text: about.philosophy, icon: LightbulbIcon },
  ];
  const shownPillars = pillars.filter((p) => p.text || placeholders);

  return (
    <>
      <PageHeader eyebrow="About" title={`About ${settings.organizationName}`}>
        {about.introduction ? (
          <TextBlocks text={about.introduction} className="flex max-w-3xl flex-col gap-4 text-lg leading-relaxed text-ink-muted" />
        ) : placeholders ? (
          <PendingContent label="introduction to the school" className="max-w-3xl" />
        ) : null}
      </PageHeader>

      {shownPillars.length > 0 ? (
        <section aria-label="Mission, vision and philosophy" className="page-container py-14">
          <ul className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {shownPillars.map((p) => (
              <li key={p.key} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface-raised p-6 shadow-soft">
                <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                  <p.icon className="size-5" />
                </span>
                <h2 className="text-xl text-ink">{p.title}</h2>
                {p.text ? (
                  <TextBlocks text={p.text} className="flex flex-col gap-3 leading-relaxed text-ink-muted" />
                ) : (
                  <PendingContent label={p.title.toLowerCase().replace('our ', '')} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {about.teachingApproach || placeholders ? (
        <section aria-labelledby="approach-title" className="border-y border-line bg-surface-sunken/50 py-14">
          <div className="page-container grid grid-cols-1 gap-8 lg:grid-cols-[0.8fr_1.2fr]">
            <div className="flex flex-col gap-3">
              <span className="flex size-11 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <GraduationIcon className="size-5" />
              </span>
              <h2 id="approach-title" className="text-3xl text-ink">
                Our teaching approach
              </h2>
            </div>
            {about.teachingApproach ? (
              <TextBlocks text={about.teachingApproach} className="reading flex flex-col gap-4 text-ink-muted" />
            ) : (
              <PendingContent label="teaching approach" />
            )}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="team-title" className="page-container flex flex-col gap-8 py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 id="team-title" className="text-3xl text-ink">
              Instructors
            </h2>
            {instructors.length > 0 ? <p className="mt-2 text-ink-muted">{pluralize(instructors.length, 'instructor')} teach on the platform.</p> : null}
          </div>
          {instructors.length > 0 ? (
            <ButtonLink href="/instructors" variant="secondary">
              All instructors
            </ButtonLink>
          ) : null}
        </div>
        {instructors.length > 0 ? (
          <ul className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {instructors.slice(0, 6).map((i) => (
              <li key={i.slug}>
                <InstructorCard instructor={i} meta={pluralize(i.courseCount, 'course')} />
              </li>
            ))}
          </ul>
        ) : placeholders ? (
          <PendingContent label="instructor profiles">Instructor profiles are added by administrators (Phase 3).</PendingContent>
        ) : (
          <p className="text-ink-muted">Instructor profiles will appear here soon.</p>
        )}
      </section>

      <section aria-labelledby="about-contact-title" className="page-container pb-16">
        <div className="grid grid-cols-1 gap-8 rounded-3xl border border-line bg-surface-raised p-6 shadow-soft sm:p-10 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-4">
            <h2 id="about-contact-title" className="text-3xl text-ink">
              Contact the school
            </h2>
            <p className="text-ink-muted">Questions about learning with us? We are happy to help.</p>
            <div>
              <ButtonLink href="/contact">Send a message</ButtonLink>
            </div>
          </div>
          <ContactDetails settings={settings} />
        </div>
      </section>
    </>
  );
}
