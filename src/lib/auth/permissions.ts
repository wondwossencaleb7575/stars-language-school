/**
 * Authorization matrix (docs/SECURITY_ARCHITECTURE.md §A.4) as code.
 *
 * Use it for coarse, role-level decisions on the server: which dashboards and
 * actions a person may reach at all. It is NOT the only lock:
 *   - resource-level rules ("this course", "this lesson", "this payment") are
 *     enforced by Row Level Security in the database and re-checked in services;
 *   - hiding a button in the UI is never a security control.
 *
 * Two of the five platform roles are not stored:
 *   visitor     = no session
 *   subscriber  = a registered student whose membership is active right now
 *                 (computed from public.subscriptions on every request)
 */
import type { AccountStatus, StoredRole } from '@/types/domain';

export type EffectiveRole = 'visitor' | 'student' | 'subscriber' | 'instructor' | 'admin';

export type Viewer =
  | { kind: 'visitor' }
  | {
      kind: 'user';
      userId: string;
      roles: readonly StoredRole[];
      accountStatus: AccountStatus;
      /** true only while an active subscription's paid period covers "now" */
      hasActiveMembership: boolean;
    };

export const PERMISSIONS = [
  // public
  'catalog.browse',
  'lesson.view_preview',
  'account.register',
  // registered student
  'account.manage_own',
  'membership.purchase',
  'payments.view_own',
  'course.enroll_free',
  'progress.view_own',
  'notifications.view_own',
  // active subscriber
  'course.enroll_included',
  'content.view_entitled',
  // instructor
  'instructor.access_dashboard',
  'instructor.manage_assigned_content',
  'instructor.view_assigned_students',
  // administrator
  'admin.access_dashboard',
  'admin.manage_students',
  'admin.suspend_accounts',
  'admin.manage_roles',
  'admin.manage_catalog',
  'admin.publish_content',
  'admin.manage_instructors',
  'admin.manage_plans',
  'admin.manage_videos',
  'admin.view_payments',
  'admin.review_manual_payments',
  'admin.issue_refunds',
  'admin.grant_access',
  'admin.view_analytics',
  'admin.view_audit_log',
  'admin.manage_settings',
  'admin.send_notifications',
  'content.view_all',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const STUDENT: readonly Permission[] = [
  'catalog.browse',
  'lesson.view_preview',
  'account.manage_own',
  'membership.purchase',
  'payments.view_own',
  'course.enroll_free',
  'progress.view_own',
  'notifications.view_own',
];

export const ROLE_PERMISSIONS: Readonly<Record<EffectiveRole, readonly Permission[]>> = {
  visitor: ['catalog.browse', 'lesson.view_preview', 'account.register'],
  student: STUDENT,
  subscriber: [...STUDENT, 'course.enroll_included', 'content.view_entitled'],
  instructor: [
    'catalog.browse',
    'lesson.view_preview',
    'account.manage_own',
    'notifications.view_own',
    'instructor.access_dashboard',
    'instructor.manage_assigned_content',
    'instructor.view_assigned_students',
  ],
  admin: [
    'catalog.browse',
    'lesson.view_preview',
    'account.manage_own',
    'notifications.view_own',
    'admin.access_dashboard',
    'admin.manage_students',
    'admin.suspend_accounts',
    'admin.manage_roles',
    'admin.manage_catalog',
    'admin.publish_content',
    'admin.manage_instructors',
    'admin.manage_plans',
    'admin.manage_videos',
    'admin.view_payments',
    'admin.review_manual_payments',
    'admin.issue_refunds',
    'admin.grant_access',
    'admin.view_analytics',
    'admin.view_audit_log',
    'admin.manage_settings',
    'admin.send_notifications',
    'content.view_all',
  ],
};

/**
 * The effective roles of a viewer. An account that is not active has none: it
 * can sign in only to see why (handled by the account-status page in Phase 2).
 */
export function effectiveRoles(viewer: Viewer): EffectiveRole[] {
  if (viewer.kind === 'visitor') return ['visitor'];
  if (viewer.accountStatus !== 'active') return [];

  const roles: EffectiveRole[] = [];
  if (viewer.roles.includes('student')) {
    roles.push(viewer.hasActiveMembership ? 'subscriber' : 'student');
  }
  if (viewer.roles.includes('instructor')) roles.push('instructor');
  if (viewer.roles.includes('admin')) roles.push('admin');
  return roles;
}

export function permissionsOf(viewer: Viewer): ReadonlySet<Permission> {
  return new Set(effectiveRoles(viewer).flatMap((role) => ROLE_PERMISSIONS[role]));
}

export function can(viewer: Viewer, permission: Permission): boolean {
  return permissionsOf(viewer).has(permission);
}

export class ForbiddenError extends Error {
  readonly status = 403;
  constructor(readonly permission: Permission) {
    super('You do not have permission to do this.');
    this.name = 'ForbiddenError';
  }
}

/** Throws ForbiddenError unless the viewer holds the permission. */
export function assertCan(viewer: Viewer, permission: Permission): void {
  if (!can(viewer, permission)) throw new ForbiddenError(permission);
}
