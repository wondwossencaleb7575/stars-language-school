/**
 * Works out what the current viewer may do on a course page (CTA input).
 * Server only: combines the public course data with the signed-in student's
 * enrollment and membership, both read under Row Level Security.
 */
import 'server-only';
import { decideCourseCta, type CourseCta } from '@/lib/access/course-cta';
import type { CourseDetail } from '@/server/db/catalog';
import type { PlanSummary } from '@/server/db/plans';
import { getStudentContext } from '@/server/auth/session';
import { getCourseViewerState } from '@/server/db/student';

export interface CourseViewer {
  cta: CourseCta;
  signedIn: boolean;
  /** Enrolled with access right now: every lesson opens. */
  unlocked: boolean;
}

export async function resolveCourseViewer(course: CourseDetail, plans: PlanSummary[]): Promise<CourseViewer> {
  const ctx = await getStudentContext();
  const courseFacts = { isFree: course.isFree, hasPrice: course.price !== null, includedInPublicPlan: plans.length > 0 };
  if (!ctx) return { cta: decideCourseCta({ course: courseFacts, viewer: { kind: 'visitor' } }), signedIn: false, unlocked: false };
  const state = await getCourseViewerState(ctx.userId, course.id);
  const cta = decideCourseCta({
    course: courseFacts,
    viewer: {
      kind: 'student',
      accountActive: ctx.profile.accountStatus === 'active',
      enrollment: state.enrollment,
      membershipCoversCourse: state.membershipCoversCourse,
    },
  });
  return { cta, signedIn: true, unlocked: cta.kind === 'continue' };
}
