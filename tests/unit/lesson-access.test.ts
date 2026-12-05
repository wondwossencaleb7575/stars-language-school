import { describe, expect, it } from 'vitest';
import { decideLessonAccess, type LessonAccessInput } from '@/lib/access/lesson-access';

const now = new Date('2027-01-15T12:00:00Z');
const day = 24 * 60 * 60 * 1000;

function input(over: Partial<LessonAccessInput> = {}): LessonAccessInput {
  return {
    now,
    viewer: { kind: 'user', roles: ['student'], accountStatus: 'active' },
    course: { status: 'published', isFree: false },
    lesson: { status: 'published', isPreview: false },
    isAssignedInstructor: false,
    enrollment: null,
    subscription: null,
    ...over,
  };
}

const activeSubscription = {
  status: 'active' as const,
  currentPeriodStart: new Date(now.getTime() - 5 * day),
  currentPeriodEnd: new Date(now.getTime() + 25 * day),
  planIncludesCourse: true,
};
const subscriptionEnrollment = { source: 'subscription' as const, status: 'active' as const, accessExpiresAt: null };

describe('lesson access', () => {
  it('visitors may open free previews only', () => {
    expect(decideLessonAccess(input({ viewer: { kind: 'visitor' }, lesson: { status: 'published', isPreview: true } }))).toEqual({
      allowed: true,
      reason: 'preview',
    });
    expect(decideLessonAccess(input({ viewer: { kind: 'visitor' } }))).toEqual({ allowed: false, reason: 'sign_in_required' });
  });

  it('a registered student without a membership is asked for one', () => {
    expect(decideLessonAccess(input())).toEqual({ allowed: false, reason: 'membership_required' });
  });

  it('a subscriber whose plan covers the course must still enroll', () => {
    expect(decideLessonAccess(input({ subscription: activeSubscription }))).toEqual({
      allowed: false,
      reason: 'enrollment_required',
    });
  });

  it('an enrolled subscriber inside the paid period is entitled', () => {
    expect(decideLessonAccess(input({ enrollment: subscriptionEnrollment, subscription: activeSubscription }))).toEqual({
      allowed: true,
      reason: 'entitled',
    });
  });

  it('access ends exactly at the end of the paid period', () => {
    const sub = { ...activeSubscription, currentPeriodEnd: now };
    expect(decideLessonAccess(input({ enrollment: subscriptionEnrollment, subscription: sub }))).toEqual({
      allowed: false,
      reason: 'membership_expired',
    });
  });

  it('a course removed from the plan is no longer covered', () => {
    const sub = { ...activeSubscription, planIncludesCourse: false };
    expect(decideLessonAccess(input({ enrollment: subscriptionEnrollment, subscription: sub }))).toEqual({
      allowed: false,
      reason: 'not_in_plan',
    });
  });

  it('suspended accounts lose paid access but previews stay public', () => {
    const viewer = { kind: 'user' as const, roles: ['student' as const], accountStatus: 'suspended' as const };
    expect(decideLessonAccess(input({ viewer, enrollment: subscriptionEnrollment, subscription: activeSubscription }))).toEqual({
      allowed: false,
      reason: 'account_inactive',
    });
    expect(decideLessonAccess(input({ viewer, lesson: { status: 'published', isPreview: true } })).allowed).toBe(true);
  });

  it('draft lessons are hidden from students but open to the course instructor and admins', () => {
    const lesson = { status: 'draft' as const, isPreview: false };
    expect(decideLessonAccess(input({ lesson, enrollment: subscriptionEnrollment, subscription: activeSubscription }))).toEqual({
      allowed: false,
      reason: 'not_available',
    });
    expect(
      decideLessonAccess(
        input({ lesson, viewer: { kind: 'user', roles: ['student', 'instructor'], accountStatus: 'active' }, isAssignedInstructor: true }),
      ),
    ).toEqual({ allowed: true, reason: 'instructor' });
    expect(decideLessonAccess(input({ lesson, viewer: { kind: 'user', roles: ['admin'], accountStatus: 'active' } }))).toEqual({
      allowed: true,
      reason: 'admin',
    });
  });

  it('an instructor gets no access to courses they are not assigned to', () => {
    expect(
      decideLessonAccess(input({ viewer: { kind: 'user', roles: ['student', 'instructor'], accountStatus: 'active' } })),
    ).toEqual({ allowed: false, reason: 'membership_required' });
  });

  it('free enrollments follow the course: if it stops being free, access stops', () => {
    const enrollment = { source: 'free' as const, status: 'active' as const, accessExpiresAt: null };
    expect(decideLessonAccess(input({ course: { status: 'published', isFree: true }, enrollment })).allowed).toBe(true);
    expect(decideLessonAccess(input({ course: { status: 'published', isFree: false }, enrollment })).allowed).toBe(false);
  });

  it('time-limited purchases and grants expire', () => {
    const enrollment = { source: 'purchase' as const, status: 'active' as const, accessExpiresAt: new Date(now.getTime() - 1) };
    expect(decideLessonAccess(input({ enrollment }))).toEqual({ allowed: false, reason: 'access_expired' });
    expect(decideLessonAccess(input({ enrollment: { ...enrollment, accessExpiresAt: null } }))).toEqual({
      allowed: true,
      reason: 'entitled',
    });
  });

  it('revoked or suspended enrollments grant nothing', () => {
    const enrollment = { source: 'admin_grant' as const, status: 'revoked' as const, accessExpiresAt: null };
    expect(decideLessonAccess(input({ enrollment }))).toEqual({ allowed: false, reason: 'enrollment_inactive' });
  });
});
