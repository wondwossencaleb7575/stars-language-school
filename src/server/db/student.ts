/**
 * The signed-in student's own data. Always read with the USER's session client
 * (Row Level Security returns only their rows) and never cached.
 */
import 'server-only';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { membershipState, type MembershipLike } from '@/lib/access/membership';
import type { EnrollmentSource, EnrollmentStatus, SubscriptionStatus } from '@/types/domain';
import { COURSE_CARD_SELECT, mapCourseCard, type CourseCard, type CourseCardRow } from './catalog';
import { PLAN_SELECT, mapPlan, type PlanRow, type PlanSummary } from './plans';

export interface MyEnrollment {
  id: string;
  courseId: string;
  source: EnrollmentSource;
  status: EnrollmentStatus;
  enrolledAt: string;
  completedAt: string | null;
  accessExpiresAt: string | null;
  hasAccess: boolean;
  /** Null when the course is no longer published. */
  course: CourseCard | null;
}

export async function listMyEnrollments(userId: string): Promise<MyEnrollment[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('course_enrollments')
    .select(`id, course_id, source, status, enrolled_at, completed_at, access_expires_at, courses(${COURSE_CARD_SELECT})`)
    .eq('user_id', userId)
    .order('enrolled_at', { ascending: false });
  if (error) throw new Error(`Could not load your courses: ${error.message}`);
  const rows = data ?? [];
  const access = await getMyCourseAccess(rows.map((r) => r.course_id));
  return rows.map((r) => ({
    id: r.id,
    courseId: r.course_id,
    source: r.source as EnrollmentSource,
    status: r.status as EnrollmentStatus,
    enrolledAt: r.enrolled_at,
    completedAt: r.completed_at,
    accessExpiresAt: r.access_expires_at,
    hasAccess: access.get(r.course_id) ?? false,
    course: r.courses ? mapCourseCard(r.courses as unknown as CourseCardRow) : null,
  }));
}

/** Asks the database (private.has_course_access) rather than re-implementing the rule. */
export async function getMyCourseAccess(courseIds: string[]): Promise<Map<string, boolean>> {
  if (courseIds.length === 0) return new Map();
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.rpc('my_course_access', { p_course_ids: courseIds });
  if (error) throw new Error(`Could not check course access: ${error.message}`);
  return new Map((data ?? []).map((r) => [r.course_id, r.has_access]));
}

export interface MyMembership extends MembershipLike {
  id: string;
  source: 'payment' | 'admin_grant';
  createdAt: string;
  plan: PlanSummary | null;
  /** Course ids the plan includes (for "covers this course" checks). */
  planCourseIds: string[];
}

export async function listMyMemberships(userId: string): Promise<MyMembership[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('subscriptions')
    .select(`id, status, source, current_period_start, current_period_end, created_at, subscription_plans(${PLAN_SELECT}, plan_course_ids:plan_courses(course_id))`)
    .eq('user_id', userId)
    .order('current_period_end', { ascending: false });
  if (error) throw new Error(`Could not load your membership: ${error.message}`);
  return (data ?? []).map((s) => {
    const planRow = s.subscription_plans as unknown as (PlanRow & { plan_course_ids: Array<{ course_id: string }> }) | null;
    return {
      id: s.id,
      status: s.status as SubscriptionStatus,
      source: s.source as 'payment' | 'admin_grant',
      currentPeriodStart: new Date(s.current_period_start),
      currentPeriodEnd: new Date(s.current_period_end),
      createdAt: s.created_at,
      plan: planRow ? mapPlan(planRow) : null,
      planCourseIds: planRow?.plan_course_ids?.map((p) => p.course_id) ?? [],
    };
  });
}

/** True when one of the student's memberships is active now and includes the course. */
export function membershipCovers(memberships: MyMembership[], courseId: string, now: Date): boolean {
  return memberships.some(
    (m) =>
      membershipState(m, now) === 'active' &&
      m.plan !== null &&
      (m.plan.grantsAllCourses || m.planCourseIds.includes(courseId)),
  );
}

export interface RecentLesson {
  lessonSlug: string;
  lessonTitle: string;
  courseSlug: string;
  courseTitle: string;
  status: 'in_progress' | 'completed';
  progressPct: number;
  updatedAt: string;
}

/** Recently accessed lessons. Filled by lesson progress tracking (Phase 5); empty until then. */
export async function listRecentLessons(userId: string, limit = 4): Promise<RecentLesson[]> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase
    .from('learning_progress')
    .select('status, progress_pct, updated_at, lessons(slug, title, courses(slug, title))')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false })
    .limit(limit);
  if (error) throw new Error(`Could not load recent lessons: ${error.message}`);
  return (data ?? []).flatMap((r) => {
    const lesson = r.lessons as unknown as { slug: string; title: string; courses: { slug: string; title: string } | null } | null;
    if (!lesson?.courses) return [];
    return [
      {
        lessonSlug: lesson.slug,
        lessonTitle: lesson.title,
        courseSlug: lesson.courses.slug,
        courseTitle: lesson.courses.title,
        status: r.status as 'in_progress' | 'completed',
        progressPct: Number(r.progress_pct),
        updatedAt: r.updated_at,
      },
    ];
  });
}

export interface CourseViewerState {
  enrollment: null | { status: EnrollmentStatus; hasAccess: boolean };
  membershipCoversCourse: boolean;
}

/** The signed-in student's relationship to one course (for the course page CTA). */
export async function getCourseViewerState(userId: string, courseId: string): Promise<CourseViewerState> {
  const supabase = await createSupabaseServerClient();
  const [enrollmentResult, memberships, access] = await Promise.all([
    supabase.from('course_enrollments').select('status').eq('user_id', userId).eq('course_id', courseId).maybeSingle(),
    listMyMemberships(userId),
    getMyCourseAccess([courseId]),
  ]);
  if (enrollmentResult.error) throw new Error(`Could not load your enrollment: ${enrollmentResult.error.message}`);
  return {
    enrollment: enrollmentResult.data
      ? { status: enrollmentResult.data.status as EnrollmentStatus, hasAccess: access.get(courseId) ?? false }
      : null,
    membershipCoversCourse: membershipCovers(memberships, courseId, new Date()),
  };
}

/**
 * A lesson's protected text for the signed-in student. Read with the student's
 * session: Row Level Security (private.can_view_lesson_content) returns the row
 * only when they have access, so this cannot be used to read locked lessons.
 */
export async function getLessonBodyForStudent(lessonId: string): Promise<{ allowed: boolean; body: string | null }> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.from('lesson_contents').select('body').eq('lesson_id', lessonId).maybeSingle();
  if (error) throw new Error(`Could not load the lesson: ${error.message}`);
  return { allowed: data !== null, body: data?.body ?? null };
}
