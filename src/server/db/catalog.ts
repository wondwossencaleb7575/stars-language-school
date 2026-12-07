/**
 * Course catalog reads: categories, course discovery, course detail, instructors.
 * Uses the anonymous client, so exactly what a visitor may see (published
 * courses, published lesson OUTLINES, active instructors) is returned, and the
 * results are safe to cache for everyone.
 */
import 'server-only';
import { unstable_cache } from 'next/cache';
import { createSupabasePublicClient } from '@/lib/supabase/public';
import { publicMediaUrl } from '@/lib/storage';
import { CACHE_TAGS, PUBLIC_REVALIDATE_SECONDS } from './cache';

// ---------------------------------------------------------------------------
// View models
// ---------------------------------------------------------------------------
export interface InstructorSummary {
  slug: string;
  name: string;
  photoUrl: string | null;
}

export interface CourseCard {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  level: string | null;
  coverUrl: string | null;
  isFree: boolean;
  isFeatured: boolean;
  price: { minor: number; currency: string } | null;
  estimatedMinutes: number | null;
  category: { slug: string; name: string } | null;
  instructors: InstructorSummary[];
  lessonCount: number;
}

export interface CourseLessonOutline {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  isPreview: boolean;
  durationSeconds: number | null;
  /** Whether a video is attached (Phase 5 playback). The video identifier itself is never exposed. */
  hasVideo: boolean;
}

export interface CourseModuleOutline {
  id: string | null;
  title: string | null;
  summary: string | null;
  lessons: CourseLessonOutline[];
}

export interface CourseDetail extends CourseCard {
  description: string | null;
  targetLanguage: string | null;
  learningObjectives: string[];
  /** Prerequisites set by the school (prior level, materials). */
  requirements: string[];
  purchaseAccessDays: number | null;
  instructorsDetailed: Array<InstructorSummary & { bio: string | null }>;
  curriculum: CourseModuleOutline[];
  totalLessonSeconds: number | null;
}

export interface CategorySummary {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  courseCount: number;
}

// ---------------------------------------------------------------------------
// Row mapping
// ---------------------------------------------------------------------------
export const COURSE_CARD_SELECT =
  'id, slug, title, summary, level, cover_image_path, is_free, is_featured, purchase_price_minor, purchase_currency, estimated_duration_minutes, sort_order, course_categories(slug, name), course_instructors(role, instructors(slug, display_name, photo_path)), lessons(count)';

interface InstructorRow {
  slug: string;
  display_name: string;
  photo_path: string | null;
  bio?: string | null;
}

export interface CourseCardRow {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  level: string | null;
  cover_image_path: string | null;
  is_free: boolean;
  is_featured: boolean;
  purchase_price_minor: number | null;
  purchase_currency: string | null;
  estimated_duration_minutes: number | null;
  course_categories: { slug: string; name: string } | null;
  course_instructors: Array<{ role: string; instructors: InstructorRow | null }> | null;
  lessons: Array<{ count: number }> | null;
}

function mapInstructor(row: InstructorRow): InstructorSummary {
  return { slug: row.slug, name: row.display_name, photoUrl: publicMediaUrl(row.photo_path) };
}

function sortedInstructors(rows: CourseCardRow['course_instructors']): InstructorRow[] {
  return (rows ?? [])
    .filter((r): r is { role: string; instructors: InstructorRow } => r.instructors !== null)
    .sort((a, b) => (a.role === b.role ? 0 : a.role === 'lead' ? -1 : 1))
    .map((r) => r.instructors);
}

export function mapCourseCard(row: CourseCardRow): CourseCard {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    summary: row.summary,
    level: row.level,
    coverUrl: publicMediaUrl(row.cover_image_path),
    isFree: row.is_free,
    isFeatured: row.is_featured,
    price:
      row.purchase_price_minor !== null && row.purchase_currency
        ? { minor: row.purchase_price_minor, currency: row.purchase_currency }
        : null,
    estimatedMinutes: row.estimated_duration_minutes,
    category: row.course_categories,
    instructors: sortedInstructors(row.course_instructors).map(mapInstructor),
    lessonCount: row.lessons?.[0]?.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
export const listCategories = unstable_cache(
  async (): Promise<CategorySummary[]> => {
    const { data, error } = await createSupabasePublicClient()
      .from('course_categories')
      .select('id, slug, name, description, sort_order, courses(count)')
      .order('sort_order')
      .order('name');
    if (error) throw new Error(`Could not load categories: ${error.message}`);
    return (data ?? []).map((c) => ({
      id: c.id,
      slug: c.slug,
      name: c.name,
      description: c.description,
      courseCount: (c.courses as unknown as Array<{ count: number }> | null)?.[0]?.count ?? 0,
    }));
  },
  ['categories'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

export const COURSES_PAGE_SIZE = 12;

export interface CourseSearchResult {
  courses: CourseCard[];
  total: number;
  page: number;
  pageCount: number;
}

async function runCourseSearch(query: string | null, categorySlug: string | null, page: number): Promise<CourseSearchResult> {
  const from = (page - 1) * COURSES_PAGE_SIZE;
  const { data, error, count } = await createSupabasePublicClient()
    .rpc('search_published_courses', { p_query: query ?? undefined, p_category_slug: categorySlug ?? undefined }, { count: 'exact' })
    .select(COURSE_CARD_SELECT)
    .range(from, from + COURSES_PAGE_SIZE - 1);
  if (error) throw new Error(`Could not search courses: ${error.message}`);
  const total = count ?? 0;
  return {
    courses: ((data ?? []) as unknown as CourseCardRow[]).map(mapCourseCard),
    total,
    page,
    pageCount: Math.max(1, Math.ceil(total / COURSES_PAGE_SIZE)),
  };
}

const cachedBrowse = unstable_cache(
  async (categorySlug: string | null, page: number) => runCourseSearch(null, categorySlug, page),
  ['course-browse'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

/**
 * Published courses, optionally filtered. Browsing (no search text) is cached;
 * free-text searches are not, so arbitrary queries never fill the cache.
 */
export async function searchCourses(params: { query: string | null; categorySlug: string | null; page: number }) {
  const query = params.query?.trim() ? params.query.trim().slice(0, 100) : null;
  if (query) return runCourseSearch(query, params.categorySlug, params.page);
  return cachedBrowse(params.categorySlug, params.page);
}

export const listFeaturedCourses = unstable_cache(
  async (limit: number): Promise<CourseCard[]> => {
    const client = createSupabasePublicClient();
    const featured = await client
      .from('courses')
      .select(COURSE_CARD_SELECT)
      .eq('status', 'published')
      .eq('is_featured', true)
      .order('sort_order')
      .limit(limit);
    if (featured.error) throw new Error(`Could not load featured courses: ${featured.error.message}`);
    if ((featured.data ?? []).length > 0) return (featured.data as unknown as CourseCardRow[]).map(mapCourseCard);

    // No course is marked featured yet: show the first published courses instead.
    const latest = await client.from('courses').select(COURSE_CARD_SELECT).eq('status', 'published').order('sort_order').limit(limit);
    if (latest.error) throw new Error(`Could not load courses: ${latest.error.message}`);
    return ((latest.data ?? []) as unknown as CourseCardRow[]).map(mapCourseCard);
  },
  ['featured-courses'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

const COURSE_DETAIL_SELECT = `${COURSE_CARD_SELECT}, description, target_language, purchase_access_days, learning_objectives, requirements, course_modules(id, title, summary, sort_order), course_instructors_detail:course_instructors(role, instructors(slug, display_name, photo_path, bio)), lesson_outline:lessons(id, slug, title, summary, sort_order, is_preview, duration_seconds, module_id, video_id)`;

interface CourseDetailRow extends CourseCardRow {
  description: string | null;
  target_language: string | null;
  purchase_access_days: number | null;
  learning_objectives: string[];
  requirements: string[];
  course_modules: Array<{ id: string; title: string; summary: string | null; sort_order: number }> | null;
  course_instructors_detail: Array<{ role: string; instructors: InstructorRow | null }> | null;
  lesson_outline: Array<{
    id: string;
    slug: string;
    title: string;
    summary: string | null;
    sort_order: number;
    is_preview: boolean;
    duration_seconds: number | null;
    module_id: string | null;
    video_id: string | null;
  }> | null;
}

export function buildCurriculum(
  modules: NonNullable<CourseDetailRow['course_modules']>,
  lessons: NonNullable<CourseDetailRow['lesson_outline']>,
): CourseModuleOutline[] {
  const byOrder = <T extends { sort_order: number; title: string }>(a: T, b: T) =>
    a.sort_order - b.sort_order || a.title.localeCompare(b.title);
  const outline = (l: (typeof lessons)[number]): CourseLessonOutline => ({
    id: l.id,
    slug: l.slug,
    title: l.title,
    summary: l.summary,
    isPreview: l.is_preview,
    durationSeconds: l.duration_seconds,
    hasVideo: l.video_id !== null,
  });
  const sortedLessons = [...lessons].sort(byOrder);
  const sections: CourseModuleOutline[] = [...modules].sort(byOrder).map((m) => ({
    id: m.id,
    title: m.title,
    summary: m.summary,
    lessons: sortedLessons.filter((l) => l.module_id === m.id).map(outline),
  }));
  const moduleIds = new Set(modules.map((m) => m.id));
  const loose = sortedLessons.filter((l) => !l.module_id || !moduleIds.has(l.module_id)).map(outline);
  if (loose.length > 0) sections.unshift({ id: null, title: null, summary: null, lessons: loose });
  return sections.filter((s) => s.lessons.length > 0);
}

export const getCourseDetail = unstable_cache(
  async (slug: string): Promise<CourseDetail | null> => {
    const { data, error } = await createSupabasePublicClient()
      .from('courses')
      .select(COURSE_DETAIL_SELECT)
      .eq('slug', slug)
      .eq('status', 'published')
      .maybeSingle();
    if (error) throw new Error(`Could not load course: ${error.message}`);
    if (!data) return null;
    const row = data as unknown as CourseDetailRow;
    const lessons = row.lesson_outline ?? [];
    const allTimed = lessons.length > 0 && lessons.every((l) => l.duration_seconds !== null);
    return {
      ...mapCourseCard(row),
      lessonCount: lessons.length,
      description: row.description,
      targetLanguage: row.target_language,
      learningObjectives: row.learning_objectives ?? [],
      requirements: row.requirements ?? [],
      purchaseAccessDays: row.purchase_access_days,
      instructorsDetailed: sortedInstructors(row.course_instructors_detail).map((i) => ({
        ...mapInstructor(i),
        bio: i.bio ?? null,
      })),
      curriculum: buildCurriculum(row.course_modules ?? [], lessons),
      totalLessonSeconds: allTimed ? lessons.reduce((sum, l) => sum + (l.duration_seconds ?? 0), 0) : null,
    };
  },
  ['course-detail'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

export interface InstructorProfile extends InstructorSummary {
  bio: string | null;
  courses: CourseCard[];
}

export const listInstructors = unstable_cache(
  async (): Promise<Array<InstructorSummary & { bio: string | null; courseCount: number }>> => {
    const { data, error } = await createSupabasePublicClient()
      .from('instructors')
      .select('slug, display_name, photo_path, bio, course_instructors(count)')
      .order('display_name');
    if (error) throw new Error(`Could not load instructors: ${error.message}`);
    return (data ?? []).map((i) => ({
      ...mapInstructor(i),
      bio: i.bio,
      courseCount: (i.course_instructors as unknown as Array<{ count: number }> | null)?.[0]?.count ?? 0,
    }));
  },
  ['instructors'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

export const getInstructorProfile = unstable_cache(
  async (slug: string): Promise<InstructorProfile | null> => {
    const { data, error } = await createSupabasePublicClient()
      .from('instructors')
      .select(`slug, display_name, photo_path, bio, course_instructors(courses(${COURSE_CARD_SELECT}))`)
      .eq('slug', slug)
      .maybeSingle();
    if (error) throw new Error(`Could not load instructor: ${error.message}`);
    if (!data) return null;
    const rows = (data.course_instructors as unknown as Array<{ courses: CourseCardRow | null }> | null) ?? [];
    return {
      ...mapInstructor(data),
      bio: data.bio,
      courses: rows.flatMap((r) => (r.courses ? [mapCourseCard(r.courses)] : [])),
    };
  },
  ['instructor-profile'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

/**
 * Text of a PREVIEW lesson as a visitor may read it. Row Level Security
 * (private.can_view_lesson_content) returns nothing for any other lesson, so a
 * locked lesson's text can never leak through this cached anonymous read.
 */
export const getPreviewLessonBody = unstable_cache(
  async (lessonId: string): Promise<string | null> => {
    const { data, error } = await createSupabasePublicClient()
      .from('lesson_contents')
      .select('body')
      .eq('lesson_id', lessonId)
      .maybeSingle();
    if (error) throw new Error(`Could not load lesson preview: ${error.message}`);
    return data?.body ?? null;
  },
  ['preview-lesson-body'],
  { revalidate: PUBLIC_REVALIDATE_SECONDS, tags: [CACHE_TAGS.catalog] },
);

/**
 * Published course cards by id, or every free / every published course.
 * Used for "available to you" lists in the student area. Not cached: the id
 * list depends on the student.
 */
export async function listCourseCards(filter: { ids?: string[]; freeOnly?: boolean; limit?: number }): Promise<CourseCard[]> {
  let query = createSupabasePublicClient().from('courses').select(COURSE_CARD_SELECT).eq('status', 'published');
  if (filter.ids) {
    if (filter.ids.length === 0) return [];
    query = query.in('id', filter.ids.slice(0, 200));
  }
  if (filter.freeOnly) query = query.eq('is_free', true);
  const { data, error } = await query.order('sort_order').limit(filter.limit ?? 50);
  if (error) throw new Error(`Could not load courses: ${error.message}`);
  return ((data ?? []) as unknown as CourseCardRow[]).map(mapCourseCard);
}
