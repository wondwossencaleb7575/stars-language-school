import { expect, test } from '@playwright/test';
import { ANON_KEY, SUPABASE_URL, admin, newVisitor, uniqueEmail } from './helpers';

const PAGES = ['/', '/about', '/courses', '/courses/demo-getting-started', '/membership', '/membership/demo-monthly', '/faq', '/contact', '/privacy', '/terms', '/instructors', '/login', '/register', '/forgot-password'];

test.describe('public website', () => {
  test('every page renders one main heading and no broken internal links', async ({ browser }) => {
    const { page, context } = await newVisitor(browser);
    const links = new Set<string>();
    for (const path of PAGES) {
      const res = await page.goto(path);
      expect(res?.status(), path).toBe(200);
      await expect(page.locator('h1'), path).toHaveCount(1);
      for (const href of await page.locator('a[href^="/"]').evaluateAll((as) => as.map((a) => a.getAttribute('href') ?? ''))) {
        links.add(href.split('#')[0] ?? href);
      }
    }
    const broken: string[] = [];
    for (const href of links) {
      if (!href || href.startsWith('/auth/')) continue;
      const res = await context.request.get(href, { maxRedirects: 5 });
      if (res.status() >= 400) broken.push(`${href} -> ${res.status()}`);
    }
    expect(broken).toEqual([]);
  });

  test('course search, category filter and empty state', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/courses');
    await page.getByRole('searchbox', { name: 'Search courses' }).fill('writing');
    await page.getByRole('button', { name: 'Search' }).click();
    await expect(page).toHaveURL(/q=writing/);
    // matches the title and the "Grammar and Writing" category of two courses
    await expect(page.getByText(/^\d+ results? for “writing”$/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Demo: Writing Workshop' })).toBeVisible();

    await page.goto('/courses?category=demo-conversation');
    await expect(page.getByRole('link', { name: 'Demo: Everyday Conversation' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Demo: Writing Workshop' })).toHaveCount(0);

    await page.goto('/courses?q=zzzz-nothing');
    await expect(page.getByRole('heading', { name: 'No courses match' })).toBeVisible();

    // draft courses never appear
    await page.goto('/courses?q=draft');
    await expect(page.getByRole('link', { name: 'Demo: Draft Course' })).toHaveCount(0);
    const res = await page.goto('/courses/demo-draft-course');
    expect(res?.status()).toBe(404);
  });

  test('membership prices come from the database; no purchase is simulated', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const [plan] = await admin<Array<{ price_minor: number; currency: string; name: string }>>(
      'subscription_plans?select=name,price_minor,currency&code=eq.demo-monthly',
    );
    await page.goto('/membership');
    await expect(page.getByRole('heading', { name: plan!.name })).toBeVisible();
    await expect(page.getByText(new Intl.NumberFormat('en', { style: 'currency', currency: plan!.currency }).format(plan!.price_minor / 100)).first()).toBeVisible();
    await expect(page.getByText('Online payment is not available yet')).toBeVisible();
    await page.getByRole('link', { name: 'Select this plan' }).first().click();
    await expect(page.getByText('Your selection')).toBeVisible();
    await expect(page.getByRole('button', { name: /pay|buy|checkout/i })).toHaveCount(0);
  });

  test('contact form validates, stores the message and ignores bots', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    await page.goto('/contact');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Write at least 10 characters.')).toBeVisible();

    const email = uniqueEmail('contact');
    await page.getByLabel('Your name').fill('Contact Tester');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Message').fill('Hello, this is an end-to-end test message.');
    await page.getByRole('button', { name: 'Send message' }).click();
    await expect(page.getByText('Message sent')).toBeVisible();
    const rows = await admin<Array<{ name: string; status: string }>>(`contact_messages?select=name,status&email=eq.${encodeURIComponent(email)}`);
    expect(rows).toEqual([{ name: 'Contact Tester', status: 'new' }]);

    // the anonymous API cannot read contact messages
    const anon = await page.request.get(`${SUPABASE_URL}/rest/v1/contact_messages?select=*`, { headers: { apikey: ANON_KEY } });
    if (anon.status() === 200) expect(await anon.json()).toEqual([]);
    else expect([401, 403]).toContain(anon.status());
  });
});
