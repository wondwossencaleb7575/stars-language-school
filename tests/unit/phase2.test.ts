import { describe, expect, it } from 'vitest';
import { decideCourseCta, type CourseCtaInput } from '@/lib/access/course-cta';
import { daysRemaining, membershipState, primaryMembership, type MembershipLike } from '@/lib/access/membership';
import { formatMinutes, formatPerLength, formatPlanLength, formatPrice, formatSeconds, pluralize } from '@/lib/utils/format';
import { changePasswordSchema, contactSchema, profileSchema, registerSchema, signInSchema } from '@/lib/validation/auth';
import { sniffImageType } from '@/lib/validation/image';
import { buildCurriculum } from '@/server/db/catalog';
import { parseSiteSettings } from '@/server/db/site';
import { rateLimitBucket } from '@/server/security/rate-limit';

const day = 86_400_000;
const now = new Date('2026-12-07T10:00:00Z');
const membership = (over: Partial<MembershipLike> = {}): MembershipLike => ({
  status: 'active',
  currentPeriodStart: new Date(now.getTime() - 5 * day),
  currentPeriodEnd: new Date(now.getTime() + 25 * day),
  ...over,
});

describe('membership state', () => {
  it('is active only inside the period while status is active', () => {
    expect(membershipState(membership(), now)).toBe('active');
    expect(membershipState(membership({ currentPeriodEnd: now }), now)).toBe('expired');
    expect(membershipState(membership({ currentPeriodStart: new Date(now.getTime() + day) }), now)).toBe('scheduled');
    expect(membershipState(membership({ status: 'suspended' }), now)).toBe('suspended');
    expect(membershipState(membership({ status: 'cancelled' }), now)).toBe('cancelled');
  });

  it('counts whole days left, rounding up', () => {
    expect(daysRemaining(membership(), now)).toBe(25);
    expect(daysRemaining(membership({ currentPeriodEnd: new Date(now.getTime() + 1000) }), now)).toBe(1);
    expect(daysRemaining(membership({ status: 'expired' }), now)).toBe(0);
  });

  it('features an active membership first, else the most recent', () => {
    const old = membership({ status: 'expired', currentPeriodEnd: new Date(now.getTime() - 2 * day) });
    const active = membership();
    expect(primaryMembership([old, active], now)).toBe(active);
    expect(primaryMembership([old], now)).toBe(old);
    expect(primaryMembership([], now)).toBeNull();
  });
});

describe('course call to action', () => {
  const course = { isFree: false, hasPrice: false, includedInPublicPlan: true };
  const student = (over: Partial<Extract<CourseCtaInput['viewer'], { kind: 'student' }>> = {}): CourseCtaInput['viewer'] => ({
    kind: 'student',
    accountActive: true,
    enrollment: null,
    membershipCoversCourse: false,
    ...over,
  });

  it('asks visitors to sign in, naming how access works', () => {
    expect(decideCourseCta({ course: { ...course, isFree: true }, viewer: { kind: 'visitor' } })).toEqual({ kind: 'sign_in', access: 'free' });
    expect(decideCourseCta({ course, viewer: { kind: 'visitor' } })).toEqual({ kind: 'sign_in', access: 'membership' });
    expect(decideCourseCta({ course: { isFree: false, hasPrice: true, includedInPublicPlan: false }, viewer: { kind: 'visitor' } })).toEqual({
      kind: 'sign_in',
      access: 'purchase',
    });
    expect(decideCourseCta({ course: { isFree: false, hasPrice: false, includedInPublicPlan: false }, viewer: { kind: 'visitor' } })).toEqual({
      kind: 'sign_in',
      access: 'unavailable',
    });
  });

  it('offers only real enrollment paths', () => {
    expect(decideCourseCta({ course: { ...course, isFree: true }, viewer: student() }).kind).toBe('enroll_free');
    expect(decideCourseCta({ course, viewer: student({ membershipCoversCourse: true }) }).kind).toBe('enroll_with_membership');
    expect(decideCourseCta({ course, viewer: student() })).toEqual({ kind: 'membership_required', renewing: false });
    // paid individually: explained, never a fake checkout
    expect(decideCourseCta({ course: { isFree: false, hasPrice: true, includedInPublicPlan: false }, viewer: student() }).kind).toBe(
      'purchase_unavailable',
    );
    expect(decideCourseCta({ course: { isFree: false, hasPrice: false, includedInPublicPlan: false }, viewer: student() }).kind).toBe(
      'not_available_online',
    );
  });

  it('continues an enrollment with access and explains one without', () => {
    expect(decideCourseCta({ course, viewer: student({ enrollment: { status: 'active', hasAccess: true } }) }).kind).toBe('continue');
    expect(decideCourseCta({ course, viewer: student({ enrollment: { status: 'active', hasAccess: false } }) })).toEqual({
      kind: 'membership_required',
      renewing: true,
    });
    expect(decideCourseCta({ course, viewer: student({ enrollment: { status: 'revoked', hasAccess: false } }) }).kind).toBe(
      'enrollment_blocked',
    );
  });

  it('inactive accounts cannot enroll, even in free courses', () => {
    expect(decideCourseCta({ course: { ...course, isFree: true }, viewer: student({ accountActive: false }) }).kind).toBe('account_inactive');
  });
});

describe('auth and form validation', () => {
  const valid = {
    fullName: 'Hana Bekele',
    email: ' Hana@Example.COM ',
    password: 'a long enough passphrase',
    confirmPassword: 'a long enough passphrase',
    acceptTerms: 'on',
  };

  it('accepts a valid registration and normalises the email', () => {
    const parsed = registerSchema.parse(valid);
    expect(parsed.email).toBe('hana@example.com');
  });

  it('requires terms acceptance and matching passwords', () => {
    const result = registerSchema.safeParse({ ...valid, acceptTerms: '', confirmPassword: 'different passphrase' });
    expect(result.success).toBe(false);
    const paths = result.error?.issues.map((i) => i.path[0]);
    expect(paths).toContain('acceptTerms');
    expect(paths).toContain('confirmPassword');
  });

  it('reports a password mismatch even when another field is invalid', () => {
    const result = registerSchema.safeParse({ ...valid, email: 'nope', confirmPassword: 'different passphrase' });
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(expect.arrayContaining(['email', 'confirmPassword']));
  });

  it('rejects markup in names and short passwords', () => {
    expect(registerSchema.safeParse({ ...valid, fullName: '<script>' }).success).toBe(false);
    expect(registerSchema.safeParse({ ...valid, password: 'short', confirmPassword: 'short' }).success).toBe(false);
  });

  it('sign-in needs both fields', () => {
    expect(signInSchema.safeParse({ email: '', password: '' }).error?.issues).toHaveLength(2);
  });

  it('a new password must differ from the current one', () => {
    const r = changePasswordSchema.safeParse({ currentPassword: 'same passphrase 1', password: 'same passphrase 1', confirmPassword: 'same passphrase 1' });
    expect(r.error?.issues.map((i) => i.path[0])).toContain('password');
  });

  it('profile: empty optional fields become null; phone format is checked', () => {
    expect(profileSchema.parse({ fullName: 'Hana', displayName: '', phone: '' })).toEqual({ fullName: 'Hana', displayName: null, phone: null });
    expect(profileSchema.safeParse({ fullName: 'Hana', displayName: '', phone: 'call me' }).success).toBe(false);
    expect(profileSchema.parse({ fullName: 'Hana', displayName: '', phone: '+251 91 234 5678' }).phone).toBe('+251 91 234 5678');
  });

  it('contact messages need a real message', () => {
    expect(contactSchema.safeParse({ name: 'Hana', email: 'h@example.com', subject: '', message: 'hi' }).success).toBe(false);
    expect(contactSchema.parse({ name: 'Hana', email: 'h@example.com', subject: '', message: 'Hello, a question.' }).subject).toBeNull();
  });
});

describe('uploaded pictures are identified by their bytes', () => {
  it('recognises JPEG, PNG and WebP', () => {
    expect(sniffImageType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))?.mime).toBe('image/jpeg');
    expect(sniffImageType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.ext).toBe('png');
    const webp = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50]);
    expect(sniffImageType(webp)?.mime).toBe('image/webp');
  });

  it('rejects everything else, including SVG and HTML', () => {
    expect(sniffImageType(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"/>'))).toBeNull();
    expect(sniffImageType(new TextEncoder().encode('<html>'))).toBeNull();
    expect(sniffImageType(new Uint8Array([0xff, 0xd8]))).toBeNull();
    expect(sniffImageType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x41, 0x56, 0x49, 0x20]))).toBeNull(); // AVI
  });
});

describe('site settings from platform_settings', () => {
  it('falls back to the configured brand and hides what is missing', () => {
    const s = parseSiteSettings([]);
    expect(s.organizationName).toBe('Stars Language School');
    expect(s.home.heroTitle).toBeNull();
    expect(s.socialLinks).toEqual([]);
    expect(s.showContentPlaceholders).toBe(true);
  });

  it('uses valid values and ignores invalid ones', () => {
    const s = parseSiteSettings([
      { key: 'content.home.hero_title', value: '  Learn with us  ' },
      { key: 'content.about.mission', value: '' },
      { key: 'branding.contact_email', value: 'not-an-email' },
      { key: 'branding.contact_phone', value: '+251 11 123 4567' },
      { key: 'branding.social_links', value: [{ label: 'Site', url: 'javascript:alert(1)' }] },
      { key: 'content.home.why_points', value: [{ title: 'Small classes', body: 'Supplied by the school.' }] },
      { key: 'site.show_content_placeholders', value: false },
    ]);
    expect(s.home.heroTitle).toBe('Learn with us');
    expect(s.about.mission).toBeNull();
    expect(s.contact.email).toBeNull();
    expect(s.contact.phone).toBe('+251 11 123 4567');
    expect(s.socialLinks).toEqual([]); // only https links are accepted
    expect(s.home.whyPoints).toHaveLength(1);
    expect(s.showContentPlaceholders).toBe(false);
  });
});

describe('curriculum outline', () => {
  const modules = [
    { id: 'm2', title: 'Second', summary: null, sort_order: 20 },
    { id: 'm1', title: 'First', summary: null, sort_order: 10 },
    { id: 'm3', title: 'Empty', summary: null, sort_order: 30 },
  ];
  const lesson = (id: string, module_id: string | null, sort_order: number, video_id: string | null = null) => ({
    id,
    slug: id,
    title: id,
    summary: null,
    sort_order,
    is_preview: false,
    duration_seconds: 60,
    module_id,
    video_id,
  });

  it('orders modules and lessons, keeps loose lessons first and drops empty modules', () => {
    const outline = buildCurriculum(modules, [lesson('b', 'm1', 2), lesson('a', 'm1', 1), lesson('c', 'm2', 1), lesson('loose', null, 1)]);
    expect(outline.map((m) => m.title)).toEqual([null, 'First', 'Second']);
    expect(outline[1]?.lessons.map((l) => l.slug)).toEqual(['a', 'b']);
  });

  it('exposes only whether a video exists, never its id', () => {
    const [section] = buildCurriculum([], [lesson('v', null, 1, 'secret-video-uuid')]);
    expect(section?.lessons[0]?.hasVideo).toBe(true);
    expect(JSON.stringify(section)).not.toContain('secret-video-uuid');
  });
});

describe('rate limit buckets', () => {
  it('hash the subject and match the database format', () => {
    const bucket = rateLimitBucket('sign_in_email', 'Student@Example.com');
    expect(bucket).toMatch(/^[a-z_]{2,40}:[A-Za-z0-9_-]{16,128}$/);
    expect(bucket).not.toContain('example');
    expect(bucket).toBe(rateLimitBucket('sign_in_email', 'student@example.com'));
    expect(bucket).not.toBe(rateLimitBucket('sign_in_ip', 'student@example.com'));
  });
});

describe('formatting', () => {
  it('formats durations, plan lengths, prices and counts', () => {
    expect(formatMinutes(45)).toBe('45 min');
    expect(formatMinutes(360)).toBe('6 h');
    expect(formatMinutes(270)).toBe('4 h 30 min');
    expect(formatSeconds(30)).toBe('< 1 min');
    expect(formatPlanLength(30)).toBe('30 days');
    expect(formatPlanLength(7)).toBe('1 week');
    expect(formatPlanLength(365)).toBe('1 year');
    expect(formatPerLength(30)).toBe('per 30 days');
    expect(formatPerLength(365)).toBe('per year');
    expect(formatPrice(10000, 'ETB')).toBe(new Intl.NumberFormat('en', { style: 'currency', currency: 'ETB' }).format(100));
    expect(pluralize(1, 'lesson')).toBe('1 lesson');
    expect(pluralize(3, 'lesson')).toBe('3 lessons');
  });
});
