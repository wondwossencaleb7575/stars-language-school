import { describe, expect, it } from 'vitest';
import { assertCan, can, effectiveRoles, ForbiddenError, type Viewer } from '@/lib/auth/permissions';

const visitor: Viewer = { kind: 'visitor' };
const user = (over: Partial<Extract<Viewer, { kind: 'user' }>> = {}): Viewer => ({
  kind: 'user',
  userId: '00000000-0000-4000-8000-000000000001',
  roles: ['student'],
  accountStatus: 'active',
  hasActiveMembership: false,
  ...over,
});

describe('effective roles', () => {
  it('a visitor is only a visitor', () => {
    expect(effectiveRoles(visitor)).toEqual(['visitor']);
  });

  it('a registered student without a membership is not a subscriber', () => {
    expect(effectiveRoles(user())).toEqual(['student']);
  });

  it('subscriber status is computed from the membership, not stored', () => {
    expect(effectiveRoles(user({ hasActiveMembership: true }))).toEqual(['subscriber']);
  });

  it('a suspended or deactivated account has no effective role at all', () => {
    expect(effectiveRoles(user({ accountStatus: 'suspended', roles: ['student', 'admin'] }))).toEqual([]);
    expect(effectiveRoles(user({ accountStatus: 'deactivated' }))).toEqual([]);
  });
});

describe('authorization matrix', () => {
  it('visitors can browse and preview, and nothing private', () => {
    expect(can(visitor, 'catalog.browse')).toBe(true);
    expect(can(visitor, 'lesson.view_preview')).toBe(true);
    expect(can(visitor, 'account.register')).toBe(true);
    expect(can(visitor, 'content.view_entitled')).toBe(false);
    expect(can(visitor, 'payments.view_own')).toBe(false);
  });

  it('registration does not grant paid content', () => {
    const student = user();
    expect(can(student, 'membership.purchase')).toBe(true);
    expect(can(student, 'course.enroll_free')).toBe(true);
    expect(can(student, 'content.view_entitled')).toBe(false);
    expect(can(student, 'course.enroll_included')).toBe(false);
  });

  it('an active subscriber gets learning access but never administration', () => {
    const subscriber = user({ hasActiveMembership: true });
    expect(can(subscriber, 'content.view_entitled')).toBe(true);
    expect(can(subscriber, 'course.enroll_included')).toBe(true);
    for (const p of ['admin.access_dashboard', 'admin.manage_roles', 'admin.grant_access', 'content.view_all'] as const) {
      expect(can(subscriber, p)).toBe(false);
    }
  });

  it('instructors manage their teaching, not the platform or payments', () => {
    const instructor = user({ roles: ['student', 'instructor'] });
    expect(can(instructor, 'instructor.manage_assigned_content')).toBe(true);
    expect(can(instructor, 'admin.view_payments')).toBe(false);
    expect(can(instructor, 'admin.publish_content')).toBe(false);
    expect(can(instructor, 'admin.manage_roles')).toBe(false);
  });

  it('administrators hold the administrative permissions', () => {
    const admin = user({ roles: ['student', 'admin'] });
    expect(can(admin, 'admin.manage_roles')).toBe(true);
    expect(can(admin, 'admin.view_audit_log')).toBe(true);
    expect(can(admin, 'admin.suspend_accounts')).toBe(true);
  });

  it('suspension removes every permission, including staff ones', () => {
    const suspendedAdmin = user({ roles: ['admin'], accountStatus: 'suspended' });
    expect(can(suspendedAdmin, 'admin.access_dashboard')).toBe(false);
    expect(can(suspendedAdmin, 'catalog.browse')).toBe(false);
  });

  it('assertCan throws a 403 error', () => {
    expect(() => assertCan(user(), 'admin.manage_settings')).toThrow(ForbiddenError);
    expect(() => assertCan(user({ roles: ['admin'] }), 'admin.manage_settings')).not.toThrow();
  });
});
