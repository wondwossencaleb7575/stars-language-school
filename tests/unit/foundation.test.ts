import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildContentSecurityPolicy, securityHeaders, streamOrigin } from '@/lib/security/headers';
import { fromMinorUnits, sameAmount, toMinorUnits } from '@/lib/utils/money';
import { emailSchema, passwordSchema, safeRedirectPath, txRefSchema } from '@/lib/validation/common';
import {
  ACCOUNT_STATUSES,
  CONTACT_MESSAGE_STATUSES,
  ENROLLMENT_SOURCES,
  ENROLLMENT_STATUSES,
  PAYMENT_PROVIDERS,
  PAYMENT_STATUSES,
  SUBSCRIPTION_STATUSES,
  VIDEO_STATUSES,
} from '@/types/domain';

describe('security headers', () => {
  const prod = securityHeaders({
    isDev: false,
    supabaseUrl: 'https://abcd.supabase.co',
    streamCustomerCode: 'abc123xyz',
  });
  const header = (key: string) => prod.find((h) => h.key === key)?.value;

  it('forbids framing, sniffing and leaking referrers', () => {
    expect(header('X-Frame-Options')).toBe('DENY');
    expect(header('X-Content-Type-Options')).toBe('nosniff');
    expect(header('Referrer-Policy')).toBe('strict-origin-when-cross-origin');
    expect(header('Content-Security-Policy')).toContain("frame-ancestors 'none'");
    expect(header('Content-Security-Policy')).toContain("object-src 'none'");
  });

  it('allows only the configured Supabase project and Stream player', () => {
    const csp = header('Content-Security-Policy') ?? '';
    expect(csp).toContain('connect-src \'self\' https://abcd.supabase.co wss://abcd.supabase.co');
    expect(csp).toContain('frame-src https://customer-abc123xyz.cloudflarestream.com');
    expect(csp).not.toContain("'unsafe-eval'");
  });

  it('sends HSTS in production only', () => {
    expect(header('Strict-Transport-Security')).toMatch(/^max-age=63072000/);
    expect(securityHeaders({ isDev: true }).some((h) => h.key === 'Strict-Transport-Security')).toBe(false);
  });

  it('ignores malformed origins instead of widening the policy', () => {
    const csp = buildContentSecurityPolicy({ isDev: false, supabaseUrl: 'javascript:alert(1)', streamCustomerCode: 'x.evil.com' });
    expect(csp).not.toContain('javascript');
    expect(csp).not.toContain('evil');
    expect(csp).toContain("frame-src 'none'");
    expect(streamOrigin('bad code')).toBeNull();
  });
});

describe('money', () => {
  it('converts decimal strings to integer minor units exactly', () => {
    expect(toMinorUnits('150')).toBe(15000);
    expect(toMinorUnits('150.5')).toBe(15050);
    expect(toMinorUnits('0.10')).toBe(10);
    expect(fromMinorUnits(15050)).toBe('150.50');
    expect(fromMinorUnits(7)).toBe('0.07');
  });

  it('rejects malformed or over-precise amounts', () => {
    for (const bad of ['-1', '1.234', 'abc', '1e3', '', '1,000']) {
      expect(() => toMinorUnits(bad)).toThrow(RangeError);
    }
  });

  it('compares amount and currency exactly', () => {
    expect(sameAmount({ amountMinor: 100, currency: 'ETB' }, { amountMinor: 100, currency: 'etb' })).toBe(true);
    expect(sameAmount({ amountMinor: 100, currency: 'ETB' }, { amountMinor: 99, currency: 'ETB' })).toBe(false);
    expect(sameAmount({ amountMinor: 100, currency: 'ETB' }, { amountMinor: 100, currency: 'USD' })).toBe(false);
  });
});

describe('validation', () => {
  it('normalises email addresses', () => {
    expect(emailSchema.parse('  Student@Example.TEST ')).toBe('student@example.test');
    expect(emailSchema.safeParse('not-an-email').success).toBe(false);
  });

  it('applies the password length policy', () => {
    expect(passwordSchema.safeParse('short').success).toBe(false);
    expect(passwordSchema.safeParse('a-long-enough-passphrase').success).toBe(true);
  });

  it('accepts only same-site redirect paths', () => {
    expect(safeRedirectPath('/dashboard')).toBe('/dashboard');
    for (const evil of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', 42, null]) {
      expect(safeRedirectPath(evil)).toBe('/');
    }
  });

  it('validates transaction references', () => {
    expect(txRefSchema.safeParse('SLS-ABC123-9F8E7D').success).toBe(true);
    expect(txRefSchema.safeParse('short').success).toBe(false);
    expect(txRefSchema.safeParse('bad ref with spaces').success).toBe(false);
  });
});

describe('TypeScript vocabulary matches the database CHECK constraints', () => {
  const sql = readdirSync(join(process.cwd(), 'supabase/migrations'))
    .filter((f) => f.endsWith('.sql'))
    .map((f) => readFileSync(join(process.cwd(), 'supabase/migrations', f), 'utf8'))
    .join('\n');

  /** Values of `<column> ... check (<column> in (...))` inside `create table public.<table>`. */
  function checkValues(table: string, column: string): string[] {
    const body = new RegExp(`create table public\\.${table} \\(([\\s\\S]*?)\\n\\);`).exec(sql)?.[1] ?? '';
    const list = new RegExp(`check \\(${column} in \\(([^)]*)\\)\\)`).exec(body)?.[1] ?? '';
    return [...list.matchAll(/'([^']+)'/g)].map((m) => m[1] ?? '');
  }

  it.each([
    ['profiles', 'account_status', ACCOUNT_STATUSES],
    ['subscriptions', 'status', SUBSCRIPTION_STATUSES],
    ['course_enrollments', 'source', ENROLLMENT_SOURCES],
    ['course_enrollments', 'status', ENROLLMENT_STATUSES],
    ['payments', 'provider', PAYMENT_PROVIDERS],
    ['payments', 'status', PAYMENT_STATUSES],
    ['videos', 'status', VIDEO_STATUSES],
    ['contact_messages', 'status', CONTACT_MESSAGE_STATUSES],
  ])('%s.%s', (table, column, values) => {
    expect(checkValues(table, column)).toEqual([...values]);
  });
});
