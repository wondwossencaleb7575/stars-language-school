import { expect, test } from '@playwright/test';
import { admin, grantMembership, newVisitor, profileByEmail, registerConfirmed } from './helpers';

test.describe('courses, enrollment and lesson access', () => {
  test('a visitor sees previews and locks, never locked lesson text', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/courses/demo-everyday-conversation');
    await expect(page.getByRole('heading', { level: 1, name: 'Demo: Everyday Conversation' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in to enroll' })).toBeVisible();
    await expect(page.getByText('Locked').first()).toBeAttached();

    await page.getByRole('link', { name: /Demo lesson: Free preview/ }).click();
    await expect(page.getByText('Free preview', { exact: true })).toBeVisible();

    await page.goto('/courses/demo-everyday-conversation/lessons/members-lesson-1');
    await expect(page.getByRole('heading', { name: 'This lesson is locked' })).toBeVisible();
    const html = await page.content();
    // the members-only lesson text (demo data) never reaches a visitor
    expect(html).not.toContain('Members-only demo text');

    // the student lesson route sends visitors to sign in
    await page.goto('/dashboard/courses/demo-everyday-conversation/lessons/members-lesson-1');
    await expect(page).toHaveURL(/\/login\?next=/);
  });

  test('enroll in a free course and open its lessons', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await registerConfirmed(page, 'free');
    await page.goto('/courses/demo-getting-started');
    await page.getByRole('button', { name: 'Enroll for free' }).click();
    await expect(page).toHaveURL(/\/dashboard\/courses\/demo-getting-started/);
    await expect(page.getByText('You are enrolled. Enjoy the course!')).toBeVisible();
    await page.getByRole('link', { name: 'Start with lesson 1' }).click();
    await expect(page.getByText(/Lesson 1 of/)).toBeVisible();
    await expect(page.locator('article .reading')).not.toBeEmpty();

    await page.goto('/courses/demo-getting-started');
    await expect(page.getByText('You are enrolled in this course.')).toBeVisible();
    await page.goto('/dashboard/courses');
    await expect(page.getByText('In progress')).toBeVisible();
  });

  test('membership courses need an active membership', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'member');

    await page.goto('/courses/demo-everyday-conversation');
    await expect(page.getByRole('link', { name: 'See membership plans' })).toBeVisible();
    await page.goto('/dashboard/courses/demo-everyday-conversation/lessons/members-lesson-1');
    await expect(page).toHaveURL(/\/courses\/demo-everyday-conversation\/lessons\/members-lesson-1$/);
    await expect(page.getByRole('heading', { name: 'This lesson is locked' })).toBeVisible();

    // the school grants the Demo Monthly plan (Phase 3 admin tool; done directly here)
    const [profile] = await profileByEmail(email);
    await grantMembership(profile!.id, 'demo-monthly');

    await page.goto('/dashboard/membership');
    await expect(page.getByRole('heading', { name: 'Demo Monthly' })).toBeVisible();
    await expect(page.getByText('Active', { exact: true })).toBeVisible();

    await page.goto('/courses/demo-everyday-conversation');
    const enroll = page.getByRole('button', { name: 'Enroll with my membership' });
    // a double click must not create two enrollments
    await enroll.dblclick();
    await expect(page).toHaveURL(/\/dashboard\/courses\/demo-everyday-conversation/);
    const rows = await admin<unknown[]>(`course_enrollments?select=id&user_id=eq.${profile!.id}`);
    expect(rows).toHaveLength(1);

    await page.goto('/dashboard/courses/demo-everyday-conversation/lessons/members-lesson-1');
    await expect(page.getByRole('heading', { level: 1, name: 'Demo lesson: Members only 1' })).toBeVisible();
    await expect(page.getByText('Members-only demo text for local testing.')).toBeVisible();

    // a course outside the plan stays closed
    await page.goto('/courses/demo-writing-workshop');
    await expect(page.getByRole('link', { name: 'See membership plans' })).toBeVisible();

    // sold-on-its-own course (also in the all-access demo plan): price shown, no fake checkout
    await page.goto('/courses/demo-individual-course');
    await expect(page.getByText('or ETB 500.00 on its own')).toBeVisible();
    await expect(page.getByText('Online payment opens in a later update.')).toBeVisible();
    await expect(page.getByRole('button', { name: /buy|pay|checkout/i })).toHaveCount(0);
  });

  test('students only see their own enrollments', async ({ browser }) => {
    const a = await newVisitor(browser);
    await registerConfirmed(a.page, 'iso-a');
    await a.page.goto('/courses/demo-getting-started');
    await a.page.getByRole('button', { name: 'Enroll for free' }).click();
    await expect(a.page).toHaveURL(/\/dashboard\/courses\/demo-getting-started/);

    const b = await newVisitor(browser);
    await registerConfirmed(b.page, 'iso-b');
    await b.page.goto('/dashboard/courses');
    await expect(b.page.getByRole('heading', { name: 'No courses yet' })).toBeVisible();
  });
});
