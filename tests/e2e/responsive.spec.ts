import { mkdirSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { grantMembership, newVisitor, profileByEmail, registerConfirmed } from './helpers';

const VIEWPORTS = [
  { name: 'mobile', width: 375, height: 812 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'desktop', width: 1440, height: 900 },
] as const;

const PUBLIC = ['/', '/courses', '/courses/demo-everyday-conversation', '/courses/demo-everyday-conversation/lessons/preview-lesson', '/membership', '/membership/demo-monthly', '/about', '/faq', '/contact', '/terms', '/login', '/register'];
const STUDENT = ['/dashboard', '/dashboard/courses', '/dashboard/courses/demo-everyday-conversation', '/dashboard/courses/demo-everyday-conversation/lessons/members-lesson-1', '/dashboard/membership', '/dashboard/profile', '/dashboard/help'];

// Set SCREENSHOTS=1 to save full-page screenshots in test-results/screens (not committed).
const SHOTS = process.env.SCREENSHOTS === '1';
if (SHOTS) mkdirSync('test-results/screens', { recursive: true });

async function check(page: Page, path: string, viewport: string) {
  await page.goto(path);
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow, `${path} scrolls sideways at ${viewport}`).toBeLessThanOrEqual(0);
  if (SHOTS) {
    const name = `${viewport}${path.replace(/[^a-z0-9]+/gi, '_') || '_home'}`;
    await page.screenshot({ path: `test-results/screens/${name}.png`, fullPage: true });
  }
}

test.describe('responsive layout (no sideways scrolling)', () => {
  for (const vp of VIEWPORTS) {
    test(`public pages at ${vp.name} (${vp.width}px)`, async ({ browser }) => {
      const { page } = await newVisitor(browser);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const path of PUBLIC) await check(page, path, vp.name);
    });
  }

  test('student area at every size', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'responsive', 'Responsive Student');
    const [profile] = await profileByEmail(email);
    await grantMembership(profile!.id, 'demo-monthly');
    await page.goto('/courses/demo-everyday-conversation');
    await page.getByRole('button', { name: 'Enroll with my membership' }).click();
    await expect(page).toHaveURL(/\/dashboard\/courses\/demo-everyday-conversation/);
    for (const vp of VIEWPORTS) {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      for (const path of STUDENT) await check(page, path, vp.name);
    }
  });

  test('mobile menu opens, closes with Escape and navigates', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/');
    const toggle = page.getByRole('button', { name: /menu/i });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await toggle.click();
    await page.getByRole('navigation', { name: /main|menu/i }).getByRole('link', { name: 'Courses' }).last().click();
    await expect(page).toHaveURL(/\/courses$/);
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});
