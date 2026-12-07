/**
 * Membership plans as listed publicly (is_public and is_active). Prices are
 * read from the database in minor units; nothing about a plan is hard-coded.
 */
import 'server-only';
import { unstable_cache } from 'next/cache';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { CACHE_TAGS, PUBLIC_REVALIDATE_SECONDS } from './cache';

export interface PlanSummary {
  id: string;
  code: string;
  name: string;
  description: string | null;
  priceMinor: number;
  currency: string;
  durationDays: number;
  grantsAllCourses: boolean;
  benefits: string[];
  /** Published courses the plan includes (empty when grantsAllCourses). */
  courses: Array<{ slug: string; title: string }>;
}

export const PLAN_SELECT =
  'id, code, name, description, price_minor, currency, duration_days, grants_all_courses, benefits, sort_order, plan_courses(courses(slug, title, sort_order))';

export interface PlanRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  price_minor: number;
  currency: string;
  duration_days: number;
  grants_all_courses: boolean;
  benefits: string[] | null;
  plan_courses: Array<{ courses: { slug: string; title: string; sort_order: number } | null }> | null;
}

export function mapPlan(row: PlanRow): PlanSummary {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    priceMinor: row.price_minor,
    currency: row.currency,
    durationDays: row.duration_days,
    grantsAllCourses: row.grants_all_courses,
    benefits: row.benefits ?? [],
    courses: (row.plan_courses ?? [])
      .flatMap((pc) => (pc.courses ? [pc.courses] : []))
      .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title))
      .map(({ slug, title }) => ({ slug, title })),
  };
}

export const listPublicPlans = unstable_cache(
  async (): Promise<PlanSummary[]> => {
    const { data, error } = await createSupabasePublicClient()
      .from('subscription_plans')
      .select(PLAN_SELECT)
      .order('sort_order')
      .order('price_minor');
    if (error) throw new Error(`Could not load membership plans: ${error.message}`);
    return ((data ?? []) as unknown as PlanRow[]).map(mapPlan);
  },
  ['public-plans'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.plans, CACHE_TAGS.catalog] },
);

export async function getPublicPlan(code: string): Promise<PlanSummary | null> {
  return (await listPublicPlans()).find((p) => p.code === code) ?? null;
}

/** Public plans that give access to a course. */
export async function plansIncludingCourse(courseSlug: string): Promise<PlanSummary[]> {
  return (await listPublicPlans()).filter((p) => p.grantsAllCourses || p.courses.some((c) => c.slug === courseSlug));
}
