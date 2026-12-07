/**
 * E2E helpers for the LOCAL stack only: Mailpit (the mail catcher) and the
 * local service key from .env.local (used to set up test memberships and to
 * check database state). Refuses to run against anything but localhost.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { expect, type Browser, type BrowserContext, type Page } from '@playwright/test';

const env = Object.fromEntries(
  readFileSync(join(process.cwd(), '.env.local'), 'utf8')
    .split('\n')
    .filter((l) => l.includes('=') && !l.trim().startsWith('#'))
    .map((l) => [l.slice(0, l.indexOf('=')).trim(), l.slice(l.indexOf('=') + 1).trim()]),
);

export const SUPABASE_URL: string = env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const SERVICE_KEY: string = env.SUPABASE_SECRET_KEY ?? '';
export const ANON_KEY: string = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';
const MAILPIT = 'http://localhost:54324';

if (!/^http:\/\/(localhost|127\.0\.0\.1):/.test(SUPABASE_URL)) {
  throw new Error('E2E tests run only against the local Supabase stack (NEXT_PUBLIC_SUPABASE_URL must be localhost).');
}

export const PASSWORD = 'correct horse battery 42';

export function uniqueEmail(tag: string): string {
  return `e2e-${tag}-${Date.now()}-${randomUUID().slice(0, 6)}@example.test`;
}

/** A fresh browser context with its own client IP, so app rate limits per IP do not interfere between tests. */
export async function newVisitor(browser: Browser): Promise<{ context: BrowserContext; page: Page }> {
  const ip = `10.${rand(255)}.${rand(255)}.${rand(254) + 1}`;
  const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-for': ip } });
  return { context, page: await context.newPage() };
}

function rand(n: number) {
  return Math.floor(Math.random() * n);
}

// ---------------------------------------------------------------------------
// Mailpit
// ---------------------------------------------------------------------------
interface MailSummary {
  ID: string;
  Subject: string;
  Created: string;
}

export async function waitForEmail(to: string, subject: RegExp, after = new Date(0)): Promise<{ subject: string; html: string; text: string }> {
  for (let attempt = 0; attempt < 40; attempt++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
    const body = (await res.json()) as { messages: MailSummary[] };
    const match = body.messages.find((m) => subject.test(m.Subject) && new Date(m.Created) >= after);
    if (match) {
      const msg = (await (await fetch(`${MAILPIT}/api/v1/message/${match.ID}`)).json()) as { HTML: string; Text: string; Subject: string };
      return { subject: msg.Subject, html: msg.HTML, text: msg.Text };
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`No email matching ${subject} arrived for ${to}`);
}

export async function countEmails(to: string): Promise<number> {
  const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${to}"`)}`);
  return ((await res.json()) as { messages: MailSummary[] }).messages.length;
}

export function confirmLinkFrom(html: string): string {
  const match = /href="([^"]*\/auth\/confirm[^"]*)"/.exec(html);
  if (!match?.[1]) throw new Error('No /auth/confirm link in the email');
  return match[1].replace(/&amp;/g, '&');
}

// ---------------------------------------------------------------------------
// Local database (service key; test setup and assertions only)
// ---------------------------------------------------------------------------
export async function admin<T = unknown>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: SERVICE_KEY,
      authorization: `Bearer ${SERVICE_KEY}`,
      'content-type': 'application/json',
      prefer: 'return=representation',
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) throw new Error(`admin ${path}: ${res.status} ${await res.text()}`);
  const text = await res.text();
  return (text ? JSON.parse(text) : null) as T;
}

export async function profileByEmail(email: string): Promise<Array<{ id: string; full_name: string; terms_version: string | null; avatar_path: string | null }>> {
  return admin(`profiles?select=id,full_name,terms_version,avatar_path&email=eq.${encodeURIComponent(email)}`);
}

export async function grantMembership(userId: string, planCode: string): Promise<void> {
  const [plan] = await admin<Array<{ id: string; duration_days: number }>>(`subscription_plans?select=id,duration_days&code=eq.${planCode}`);
  if (!plan) throw new Error(`No plan ${planCode}`);
  const start = new Date(Date.now() - 60_000);
  const end = new Date(start.getTime() + plan.duration_days * 86_400_000);
  await admin('subscriptions', {
    method: 'POST',
    body: JSON.stringify({
      user_id: userId,
      plan_id: plan.id,
      status: 'active',
      source: 'admin_grant',
      current_period_start: start.toISOString(),
      current_period_end: end.toISOString(),
    }),
  });
}

// ---------------------------------------------------------------------------
// Flows
// ---------------------------------------------------------------------------
export async function register(page: Page, email: string, fullName = 'Test Student'): Promise<void> {
  await page.goto('/register');
  await page.getByLabel('Full name').fill(fullName);
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByLabel(/I accept the Terms and Conditions/).check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
}

/** Registers, confirms through the real email link and lands signed in on the dashboard. */
export async function registerConfirmed(page: Page, tag: string, fullName = 'Test Student'): Promise<string> {
  const email = uniqueEmail(tag);
  const started = new Date(Date.now() - 1000);
  await register(page, email, fullName);
  const mail = await waitForEmail(email, /confirm/i, started);
  await page.goto(confirmLinkFrom(mail.html));
  await expect(page).toHaveURL(/\/dashboard/);
  return email;
}

export async function signIn(page: Page, email: string, password = PASSWORD): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
