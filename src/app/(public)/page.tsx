import type { Metadata } from 'next';
import { CourseCard } from '@/components/course/course-card';
import { CourseCover } from '@/components/course/course-cover';
import { CategoryGrid } from '@/components/site/category-grid';
import { FaqList } from '@/components/site/faq-list';
import { LearningJourney } from '@/components/site/learning-journey';
import { PlanCard } from '@/components/site/plan-card';
import { ButtonLink } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { ArrowRightIcon, BookOpenIcon, CheckCircleIcon, GraduationIcon, LayersIcon, UsersIcon } from '@/components/ui/icons';
import { PendingContent } from '@/components/ui/pending-content';
import { SectionHeader } from '@/components/ui/section';
import { TextBlocks } from '@/components/ui/text-blocks';
import { pluralize } from '@/lib/utils/format';
import { getCurrentUser } from '@/server/auth/session';
import { listCategories, listFeaturedCourses, listInstructors, searchCourses } from '@/server/db/catalog';
import { listPublicPlans } from '@/server/db/plans';
import { getSiteSettings, listFaqItems } from '@/server/db/site';

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();
  return {
    title: { absolute: settings.organizationName },
    description: settings.home.heroSubtitle ?? `Online courses and memberships from ${settings.organizationName}.`,
  };
}

export default async function HomePage() {
  const [settings, user, featured, categories, plans, faqs, catalog, instructors] = await Promise.all([
    getSiteSettings(),
    getCurrentUser(),
    listFeaturedCourses(6),
    listCategories(),
    listPublicPlans(),
    listFaqItems(),
    searchCourses({ query: null, categorySlug: null, page: 1 }),
    listInstructors(),
  ]);
  const org = settings.organizationName;
  const placeholders = settings.showContentPlaceholders;
  const stats = [
    { value: catalog.total, label: catalog.total === 1 ? 'course' : 'courses', icon: BookOpenIcon },
    { value: categories.length, label: categories.length === 1 ? 'category' : 'categories', icon: LayersIcon },
    { value: instructors.length, label: instructors.length === 1 ? 'instructor' : 'instructors', icon: UsersIcon },
  ].filter((s) => s.value > 0);
  const stack = featured.slice(0, 3);

  return (
    <>
      {/* Hero ------------------------------------------------------------ */}
      <section className="bg-hero relative overflow-hidden border-b border-line" aria-labelledby="hero-title">
        <div className="bg-dots pointer-events-none absolute inset-0 opacity-60 [mask-image:radial-gradient(ellipse_at_top_right,black,transparent_65%)]" />
        <div className="page-container relative grid grid-cols-1 items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.1fr_0.9fr] lg:py-24">
          <div className="animate-fade-up flex flex-col gap-6">
            <p className="inline-flex w-fit items-center gap-2 rounded-full border border-brand/15 bg-surface-raised/80 px-3 py-1 text-sm font-semibold text-brand shadow-soft backdrop-blur">
              <GraduationIcon className="size-4" />
              {org}
            </p>
            <h1 id="hero-title" className="text-4xl leading-[1.08] text-ink sm:text-5xl lg:text-6xl">
              {settings.home.heroTitle ?? (
                <>
                  Build your language skills with <span className="text-brand">{org}</span>
                </>
              )}
            </h1>
            <p className="max-w-xl text-lg leading-relaxed text-ink-muted sm:text-xl">
              {settings.home.heroSubtitle ??
                'Browse courses, preview lessons and follow your learning from one personal dashboard.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/courses" size="lg">
                Browse courses
                <ArrowRightIcon className="size-5" />
              </ButtonLink>
              {user ? (
                <ButtonLink href="/dashboard" variant="secondary" size="lg">
                  Go to my dashboard
                </ButtonLink>
              ) : (
                <ButtonLink href="/register" variant="secondary" size="lg">
                  Create a free account
                </ButtonLink>
              )}
            </div>
            {stats.length > 0 ? (
              <ul className="flex flex-wrap gap-x-6 gap-y-2 pt-2 text-sm text-ink-muted" aria-label="On the platform">
                {stats.map((s) => (
                  <li key={s.label} className="flex items-center gap-2">
                    <s.icon className="size-4 text-brand" />
                    <span>
                      <strong className="font-semibold text-ink">{s.value}</strong> {s.label}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>

          {/* Decorative preview of real featured courses (the links are in the section below). */}
          <div aria-hidden="true" className="relative hidden h-[480px] lg:block">
            {stack[0] ? (
              <>
                <div className="absolute top-0 right-0 w-[74%] rotate-[1.5deg] overflow-hidden rounded-2xl border border-line bg-surface-raised shadow-float">
                  <CourseCover title={stack[0].title} slug={stack[0].slug} coverUrl={stack[0].coverUrl} label={stack[0].category?.name} sizes="420px" />
                  <div className="flex flex-col gap-1 p-5">
                    <p className="truncate font-heading text-xl font-semibold text-ink">{stack[0].title}</p>
                    <p className="text-sm text-ink-muted">
                      {pluralize(stack[0].lessonCount, 'lesson')}
                      {stack[0].isFree ? ' · Free' : ''}
                    </p>
                  </div>
                </div>
                {stack.slice(1, 3).map((c, i) => (
                  <div
                    key={c.id}
                    className={`absolute left-0 flex w-[60%] items-center gap-3 rounded-2xl border border-line bg-surface-raised/95 p-3 shadow-float backdrop-blur ${i === 0 ? 'top-[318px] -rotate-2' : 'top-[402px] translate-x-12 rotate-1'}`}
                  >
                    <CourseCover title={c.title} slug={c.slug} coverUrl={c.coverUrl} className="w-24 shrink-0 rounded-lg" sizes="96px" />
                    <div className="min-w-0">
                      <p className="truncate font-heading font-semibold text-ink">{c.title}</p>
                      <p className="text-xs text-ink-muted">{pluralize(c.lessonCount, 'lesson')}</p>
                    </div>
                  </div>
                ))}
              </>
            ) : (
              <div className="bg-brand-gradient absolute inset-6 rounded-3xl shadow-float" />
            )}
          </div>
        </div>
      </section>

      {/* Introduction ---------------------------------------------------- */}
      {settings.home.introduction || settings.home.whyPoints.length > 0 || placeholders ? (
        <section className="page-container py-16 sm:py-20" aria-labelledby="intro-title">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div className="flex flex-col gap-4">
              <p className="text-sm font-semibold tracking-wide text-brand uppercase">Welcome</p>
              <h2 id="intro-title" className="text-3xl text-ink sm:text-4xl">
                About {org}
              </h2>
              {settings.home.introduction ? (
                <TextBlocks text={settings.home.introduction} className="reading flex flex-col gap-4 text-lg text-ink-muted" />
              ) : (
                <PendingContent label="homepage introduction">A short introduction to the school.</PendingContent>
              )}
              <div>
                <ButtonLink href="/about" variant="ghost" className="-ml-3 text-brand">
                  More about the school
                  <ArrowRightIcon className="size-4" />
                </ButtonLink>
              </div>
            </div>
            {settings.home.whyPoints.length > 0 ? (
              <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {settings.home.whyPoints.map((p) => (
                  <li key={p.title} className="flex flex-col gap-2 rounded-2xl border border-line bg-surface-raised p-5 shadow-soft">
                    <CheckCircleIcon className="size-6 text-brand" />
                    <h3 className="text-lg text-ink">{p.title}</h3>
                    <p className="text-[0.9375rem] leading-relaxed text-ink-muted">{p.body}</p>
                  </li>
                ))}
              </ul>
            ) : placeholders ? (
              <PendingContent label="reasons to learn with the school" className="self-start">
                Up to eight short points (title and sentence) shown as cards here.
              </PendingContent>
            ) : null}
          </div>
        </section>
      ) : null}

      {/* Featured courses ------------------------------------------------ */}
      <section className="border-y border-line bg-surface-sunken/50 py-16 sm:py-20" aria-labelledby="featured-title">
        <div className="page-container flex flex-col gap-10">
          <SectionHeader
            id="featured-title"
            eyebrow="Courses"
            title="Featured courses"
            description="Start with one of these, or explore the full catalog."
            action={
              <ButtonLink href="/courses" variant="secondary">
                View all courses
                <ArrowRightIcon className="size-4" />
              </ButtonLink>
            }
          />
          {featured.length > 0 ? (
            <ul className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((c) => (
                <li key={c.id}>
                  <CourseCard course={c} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<BookOpenIcon className="size-6" />} title="Courses are on their way">
              No course has been published yet. Check back soon.
            </EmptyState>
          )}
        </div>
      </section>

      {/* Categories ------------------------------------------------------ */}
      {categories.length > 0 ? (
        <section className="page-container py-16 sm:py-20" aria-labelledby="categories-title">
          <div className="flex flex-col gap-10">
            <SectionHeader id="categories-title" eyebrow="Explore" title="Find a course by category" />
            <CategoryGrid categories={categories} />
          </div>
        </section>
      ) : null}

      {/* Learning journey ------------------------------------------------ */}
      <section className={categories.length > 0 ? 'pb-16 sm:pb-20' : 'py-16 sm:py-20'} aria-labelledby="journey-title">
        <div className="page-container flex flex-col gap-10">
          <SectionHeader
            id="journey-title"
            eyebrow="How it works"
            title="Your learning journey"
            description="From your first visit to your first lesson in four steps."
          />
          <LearningJourney />
        </div>
      </section>

      {/* Membership ------------------------------------------------------ */}
      <section className="border-y border-line bg-surface-sunken/50 py-16 sm:py-20" aria-labelledby="membership-title">
        <div className="page-container flex flex-col gap-10">
          <SectionHeader
            id="membership-title"
            eyebrow="Membership"
            title="Learn more with a membership"
            description="A membership opens every course its plan includes for as long as it is active."
            action={
              plans.length > 0 ? (
                <ButtonLink href="/membership" variant="secondary">
                  Compare plans
                  <ArrowRightIcon className="size-4" />
                </ButtonLink>
              ) : undefined
            }
          />
          {plans.length > 0 ? (
            <ul className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {plans.slice(0, 3).map((p) => (
                <li key={p.id}>
                  <PlanCard
                    plan={p}
                    courseLimit={3}
                    action={
                      <ButtonLink href={`/membership/${p.code}`} variant="secondary" className="w-full">
                        View plan
                      </ButtonLink>
                    }
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState icon={<LayersIcon className="size-6" />} title="Membership plans coming soon">
              Plans will be listed here once the school publishes them.
            </EmptyState>
          )}
        </div>
      </section>

      {/* FAQ ------------------------------------------------------------- */}
      {faqs.length > 0 ? (
        <section className="page-container py-16 sm:py-20" aria-labelledby="faq-title">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <div className="flex flex-col gap-4">
              <SectionHeader id="faq-title" eyebrow="Help" title="Frequently asked questions" />
              <p className="text-ink-muted">Can&rsquo;t find what you need?</p>
              <div className="flex flex-wrap gap-3">
                <ButtonLink href="/faq" variant="secondary">
                  All questions
                </ButtonLink>
                <ButtonLink href="/contact" variant="ghost">
                  Contact us
                </ButtonLink>
              </div>
            </div>
            <FaqList items={faqs.slice(0, 4)} />
          </div>
        </section>
      ) : null}

      {/* Closing call to action ------------------------------------------ */}
      <section className="page-container pb-20" aria-labelledby="cta-title">
        <div className="bg-brand-gradient relative overflow-hidden rounded-3xl px-6 py-12 text-center shadow-float sm:px-12 sm:py-16">
          <div className="pointer-events-none absolute inset-0 opacity-30 [background-image:radial-gradient(white_1px,transparent_1px)] [background-size:20px_20px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_70%)]" />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-5">
            <h2 id="cta-title" className="text-3xl text-white sm:text-4xl">
              {user ? 'Pick up where you left off' : 'Ready to start learning?'}
            </h2>
            <p className="text-lg text-white/80">
              {user
                ? 'Your courses and membership are waiting in your dashboard.'
                : 'Create your free account, confirm your email and enroll in your first course.'}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              {user ? (
                <ButtonLink href="/dashboard" variant="inverse" size="lg">
                  Open my dashboard
                </ButtonLink>
              ) : (
                <>
                  <ButtonLink href="/register" variant="inverse" size="lg">
                    Create my account
                  </ButtonLink>
                  <ButtonLink href="/courses" size="lg" className="bg-white/10 ring-1 ring-white/30 hover:bg-white/20">
                    Browse courses
                  </ButtonLink>
                </>
              )}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
