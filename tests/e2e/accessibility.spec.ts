import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { newVisitor, registerConfirmed } from './helpers';

/** WCAG 2.1 A and AA rules, checked by axe-core on the rendered page. */
async function audit(page: Page, path: string) {
  await page.goto(path);
  // Measure colours after entrance animations (a half-faded element is not what readers see).
  await page.evaluate(() => Promise.allSettled(document.getAnimations().map((a) => a.finished)));
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  const problems = results.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  expect(problems, `accessibility problems on ${path}`).toEqual([]);
}

test.describe('accessibility (axe-core, WCAG 2.1 AA)', () => {
  for (const path of ['/', '/courses', '/courses/demo-everyday-conversation', '/courses/demo-everyday-conversation/lessons/preview-lesson', '/membership', '/membership/demo-monthly', '/about', '/faq', '/contact', '/privacy', '/login', '/register', '/forgot-password']) {
    test(`public ${path}`, async ({ browser }) => {
      const { page } = await newVisitor(browser);
      await audit(page, path);
    });
  }

  test('student area', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await registerConfirmed(page, 'a11y');
    for (const path of ['/dashboard', '/dashboard/courses', '/dashboard/membership', '/dashboard/profile', '/dashboard/help']) {
      await audit(page, path);
    }
  });

  test('keyboard: skip link and visible focus', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Skip to content' });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });
});
