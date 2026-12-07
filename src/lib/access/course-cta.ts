/**
 * What a course page offers the current viewer (the "enrollment call to action").
 * The database re-checks everything when the student acts (enroll_in_course);
 * this only picks the honest message and button. No payment flow exists yet
 * (Phase 4), so paid routes explain how access will be available instead.
 */
export type CourseCta =
  | { kind: 'sign_in'; access: 'free' | 'membership' | 'purchase' | 'unavailable' }
  | { kind: 'account_inactive' }
  | { kind: 'continue' }
  | { kind: 'enrollment_blocked' }
  | { kind: 'enroll_free' }
  | { kind: 'enroll_with_membership' }
  | { kind: 'membership_required'; renewing: boolean }
  | { kind: 'purchase_unavailable' }
  | { kind: 'not_available_online' };

export interface CourseCtaInput {
  course: { isFree: boolean; hasPrice: boolean; includedInPublicPlan: boolean };
  viewer:
    | { kind: 'visitor' }
    | {
        kind: 'student';
        accountActive: boolean;
        enrollment: null | { status: 'active' | 'completed' | 'suspended' | 'revoked'; hasAccess: boolean };
        /** An active membership of this student covers this course right now. */
        membershipCoversCourse: boolean;
      };
}

export function decideCourseCta({ course, viewer }: CourseCtaInput): CourseCta {
  if (viewer.kind === 'visitor') {
    const access = course.isFree
      ? 'free'
      : course.includedInPublicPlan
        ? 'membership'
        : course.hasPrice
          ? 'purchase'
          : 'unavailable';
    return { kind: 'sign_in', access };
  }
  if (!viewer.accountActive) return { kind: 'account_inactive' };

  const e = viewer.enrollment;
  if (e && (e.status === 'suspended' || e.status === 'revoked')) return { kind: 'enrollment_blocked' };
  if (e?.hasAccess) return { kind: 'continue' };

  if (course.isFree) return { kind: 'enroll_free' };
  if (viewer.membershipCoversCourse) return { kind: 'enroll_with_membership' };
  if (course.includedInPublicPlan) return { kind: 'membership_required', renewing: e !== null };
  if (course.hasPrice) return { kind: 'purchase_unavailable' };
  return { kind: 'not_available_online' };
}
