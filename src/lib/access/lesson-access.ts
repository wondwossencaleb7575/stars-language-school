/**
 * Lesson access decision, with the reason a student is (not) allowed in.
 *
 * Mirrors the database function private.can_view_lesson_content() (migration
 * 20261205000200) so the server can explain a refusal ("your membership expired"
 * vs "enroll in this course first") and pick the right call to action. The
 * database remains the authority: protected content is only ever read through
 * RLS, and video tokens are issued only after this check AND the database check.
 *
 *   Students -> Memberships -> Course Enrollments -> Courses -> Lessons -> Videos
 */
import type {
  AccountStatus,
  EnrollmentSource,
  EnrollmentStatus,
  PublicationStatus,
  StoredRole,
  SubscriptionStatus,
} from '@/types/domain';

export interface LessonAccessInput {
  now: Date;
  viewer: { kind: 'visitor' } | { kind: 'user'; roles: readonly StoredRole[]; accountStatus: AccountStatus };
  course: { status: PublicationStatus; isFree: boolean };
  lesson: { status: PublicationStatus; isPreview: boolean };
  /** The viewer is an active instructor assigned to this course. */
  isAssignedInstructor: boolean;
  /** The viewer's enrollment in this course, if any. */
  enrollment: null | {
    source: EnrollmentSource;
    status: EnrollmentStatus;
    accessExpiresAt: Date | null;
  };
  /** The subscription the enrollment came from (source = 'subscription'). */
  subscription: null | {
    status: SubscriptionStatus;
    currentPeriodStart: Date;
    currentPeriodEnd: Date;
    /** The plan grants all courses or lists this course. */
    planIncludesCourse: boolean;
  };
}

export type LessonAccessDecision =
  | { allowed: true; reason: 'admin' | 'instructor' | 'preview' | 'entitled' }
  | {
      allowed: false;
      reason:
        | 'not_available' // draft/archived lesson or course
        | 'sign_in_required'
        | 'account_inactive'
        | 'enrollment_required' // eligible, but has not enrolled in this course
        | 'membership_required' // no membership/purchase covering the course
        | 'membership_expired'
        | 'not_in_plan' // the membership's plan no longer includes the course
        | 'enrollment_inactive'
        | 'access_expired';
    };

const allow = (reason: 'admin' | 'instructor' | 'preview' | 'entitled'): LessonAccessDecision => ({ allowed: true, reason });
const deny = (reason: Extract<LessonAccessDecision, { allowed: false }>['reason']): LessonAccessDecision => ({
  allowed: false,
  reason,
});

function membershipCurrent(sub: NonNullable<LessonAccessInput['subscription']>, now: Date): boolean {
  return sub.status === 'active' && sub.currentPeriodStart <= now && now < sub.currentPeriodEnd;
}

export function decideLessonAccess(input: LessonAccessInput): LessonAccessDecision {
  const { now, viewer, course, lesson, enrollment, subscription } = input;
  const activeUser = viewer.kind === 'user' && viewer.accountStatus === 'active';

  // Staff access requires an active account (suspension removes it at once).
  if (activeUser && viewer.roles.includes('admin')) return allow('admin');
  if (activeUser && viewer.roles.includes('instructor') && input.isAssignedInstructor) return allow('instructor');

  if (lesson.status !== 'published' || course.status !== 'published') return deny('not_available');
  if (lesson.isPreview) return allow('preview');

  if (viewer.kind === 'visitor') return deny('sign_in_required');
  if (!activeUser) return deny('account_inactive');

  if (!enrollment) {
    if (course.isFree) return deny('enrollment_required');
    if (subscription && membershipCurrent(subscription, now) && subscription.planIncludesCourse) {
      return deny('enrollment_required');
    }
    return deny('membership_required');
  }

  if (enrollment.status !== 'active' && enrollment.status !== 'completed') return deny('enrollment_inactive');
  if (enrollment.accessExpiresAt && enrollment.accessExpiresAt <= now) return deny('access_expired');

  switch (enrollment.source) {
    case 'free':
      return course.isFree ? allow('entitled') : deny('membership_required');
    case 'subscription':
      if (!subscription) return deny('membership_required');
      if (!membershipCurrent(subscription, now)) return deny('membership_expired');
      if (!subscription.planIncludesCourse) return deny('not_in_plan');
      return allow('entitled');
    case 'purchase':
    case 'admin_grant':
      return allow('entitled');
    default: {
      const unreachable: never = enrollment.source;
      return unreachable;
    }
  }
}
