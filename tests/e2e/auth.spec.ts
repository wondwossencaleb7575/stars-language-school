import { expect, test } from '@playwright/test';
import {
  PASSWORD,
  confirmLinkFrom,
  countEmails,
  newVisitor,
  profileByEmail,
  register,
  registerConfirmed,
  signIn,
  uniqueEmail,
  waitForEmail,
} from './helpers';

test.describe('authentication', () => {
  test('visitors are sent to sign in from the student area', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/dashboard/courses');
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fcourses/);
    await expect(page.getByRole('heading', { name: 'Welcome back' })).toBeVisible();
  });

  test('registration validates every field', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/register');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter your full name.')).toBeVisible();
    await expect(page.getByText('Enter your email address.')).toBeVisible();
    await expect(page.getByText('Use at least 10 characters.')).toBeVisible();
    await expect(page.getByText('You need to accept the Terms and Conditions')).toBeVisible();

    await page.getByLabel('Full name').fill('Mismatch Student');
    await page.getByLabel('Email address').fill('not-an-email');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByLabel('Confirm password').fill(`${PASSWORD}x`);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page.getByText('Enter a valid email address.')).toBeVisible();
    await expect(page.getByText('The passwords do not match.')).toBeVisible();
    // what the student typed is kept (never the passwords)
    await expect(page.getByLabel('Full name')).toHaveValue('Mismatch Student');
    await expect(page.getByLabel('Password', { exact: true })).toHaveValue('');
  });

  test('register, confirm by email, sign out and sign in again', async ({ browser }) => {
    const { context, page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'flow', 'Abebe Test');
    await expect(page.getByRole('heading', { name: 'Welcome, Abebe!' })).toBeVisible();
    await expect(page.getByText('Your account is ready')).toBeVisible();

    // terms acceptance recorded by the database trigger
    const [profile] = await profileByEmail(email);
    expect(profile?.full_name).toBe('Abebe Test');
    expect(profile?.terms_version).toMatch(/^2026-12/);

    // session cookie is HttpOnly (JavaScript cannot read it)
    const cookies = await context.cookies();
    const session = cookies.filter((c) => c.name.startsWith('sb-') && c.name.includes('auth-token'));
    expect(session.length).toBeGreaterThan(0);
    for (const c of session) {
      expect(c.httpOnly).toBe(true);
      expect(c.sameSite).toBe('Lax');
    }

    // session persists across a reload
    await page.reload();
    await expect(page.getByRole('heading', { name: /Welcome/ })).toBeVisible();

    // a signed-in user does not see the sign-in page
    await page.goto('/login');
    await expect(page).toHaveURL(/\/dashboard$/);

    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You have signed out.')).toBeVisible();
    await page.goto('/dashboard');
    await expect(page).toHaveURL(/\/login/);

    await signIn(page, email, 'wrong password 123');
    await expect(page.getByText('The email address or password is incorrect.')).toBeVisible();

    await signIn(page, email);
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole('heading', { name: 'Welcome back, Abebe' })).toBeVisible();
  });

  test('an unconfirmed account cannot sign in and can ask for a new link', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = uniqueEmail('unconfirmed');
    await register(page, email);
    await signIn(page, email);
    await expect(page.getByText('Please confirm your email address first.')).toBeVisible();
    const before = await countEmails(email);
    // Supabase Auth allows one email per address per interval (5 s locally, 60 s hosted)
    await page.waitForTimeout(6_000);
    await page.getByRole('button', { name: 'Send a new confirmation link' }).click();
    await expect(page.getByText('a new link is on its way')).toBeVisible();
    await expect.poll(() => countEmails(email), { timeout: 15_000 }).toBeGreaterThan(before);
  });

  test('registering an existing email gives the same answer and no second account', async ({ browser }) => {
    const first = await newVisitor(browser);
    const email = await registerConfirmed(first.page, 'dupe');
    const second = await newVisitor(browser);
    await register(second.page, email, 'Someone Else');
    // same neutral panel as a new address (no account enumeration)
    await expect(second.page.getByText(`${email}`)).toBeVisible();
    const profiles = await profileByEmail(email);
    expect(profiles).toHaveLength(1);
    expect(profiles[0]?.full_name).toBe('Test Student');
  });

  test('password recovery by email', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'recover');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You have signed out.')).toBeVisible();

    const started = new Date(Date.now() - 1000);
    await page.goto('/forgot-password');
    await page.getByLabel('Email address').fill(email);
    await page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(page.getByText('we have sent a link to choose a new password')).toBeVisible();

    // unknown addresses get the same answer
    const other = await newVisitor(browser);
    await other.page.goto('/forgot-password');
    await other.page.getByLabel('Email address').fill(uniqueEmail('nobody'));
    await other.page.getByRole('button', { name: 'Send reset link' }).click();
    await expect(other.page.getByText('we have sent a link to choose a new password')).toBeVisible();

    const mail = await waitForEmail(email, /reset/i, started);
    await page.goto(confirmLinkFrom(mail.html));
    await expect(page).toHaveURL(/\/reset-password$/);
    const newPassword = 'a brand new passphrase 7';
    await page.getByLabel('New password', { exact: true }).fill(newPassword);
    await page.getByLabel('Confirm new password').fill(newPassword);
    await page.getByRole('button', { name: 'Save new password' }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await expect(page.getByText('Your password has been changed.')).toBeVisible();

    // the link works only once
    await page.getByRole('button', { name: 'Sign out' }).click();
    await page.goto(confirmLinkFrom(mail.html));
    await expect(page).toHaveURL(/\/forgot-password\?notice=link-invalid/);

    await signIn(page, email, PASSWORD);
    await expect(page.getByText('The email address or password is incorrect.')).toBeVisible();
    await signIn(page, email, newPassword);
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test('sign-in returns to the requested page and never to another site', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'next');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You have signed out.')).toBeVisible();

    await page.goto('/login?next=%2Fcourses%2Fdemo-getting-started');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/courses\/demo-getting-started$/);

    await page.goto('/dashboard');
    await page.getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByText('You have signed out.')).toBeVisible();
    await page.goto('/login?next=%2F%2Fevil.example%2Fsteal');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/localhost:3000\/dashboard$/);
  });

  test('an invalid email link explains itself', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/auth/confirm?token_hash=pkce_0000000000000000000000&type=email');
    await expect(page).toHaveURL(/\/login\?notice=link-invalid/);
    await expect(page.getByText('That link did not work')).toBeVisible();
  });
});
