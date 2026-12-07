import { expect, test } from '@playwright/test';
import { PASSWORD, newVisitor, profileByEmail, registerConfirmed, signIn } from './helpers';

// 1x1 PNG
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

test.describe('profile and security', () => {
  test('update profile details with validation', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'profile');
    await page.goto('/dashboard/profile');
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();

    await page.getByLabel('Phone number').fill('call me maybe');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText(/Enter a phone number with digits/)).toBeVisible();

    await page.getByLabel('Full name').fill('Selam Updated');
    await page.getByLabel('Display name').fill('Selam');
    await page.getByLabel('Phone number').fill('+251 91 234 5678');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByText('Your profile has been saved.')).toBeVisible();
    const [profile] = await profileByEmail(email);
    expect(profile?.full_name).toBe('Selam Updated');
    await page.goto('/dashboard');
    await expect(page.getByRole('heading', { name: 'Welcome back, Selam' })).toBeVisible();
  });

  test('profile picture: real images only, stored privately', async ({ browser }) => {
    const { page } = await newVisitor(browser);
    const email = await registerConfirmed(page, 'avatar');
    await page.goto('/dashboard/profile');

    // a text file pretending to be a PNG is refused (the bytes are checked, not the name)
    await page.getByLabel('Profile picture').setInputFiles({ name: 'fake.png', mimeType: 'image/png', buffer: Buffer.from('not really an image') });
    await page.getByRole('button', { name: 'Upload picture' }).click();
    await expect(page.getByText('Use a JPEG, PNG or WebP picture.')).toBeVisible();

    await page.getByLabel('Profile picture').setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: PNG });
    await page.getByRole('button', { name: 'Upload picture' }).click();
    await expect(page.getByText('Your profile picture has been updated.')).toBeVisible();
    const [profile] = await profileByEmail(email);
    expect(profile?.avatar_path).toMatch(new RegExp(`^${profile!.id}/[0-9a-f-]{36}\\.png$`));

    // shown through a short-lived signed URL, never a public one
    await page.reload();
    const src = await page.locator('header img').first().getAttribute('src');
    expect(src).toContain('/storage/v1/object/sign/avatars/');

    await page.getByRole('button', { name: 'Remove current picture' }).click();
    await expect(page.getByText('Your profile picture has been removed.')).toBeVisible();
    const [after] = await profileByEmail(email);
    expect(after?.avatar_path).toBeNull();
  });

  test('change password needs the current one and signs other devices out', async ({ browser }) => {
    const phone = await newVisitor(browser);
    const email = await registerConfirmed(phone.page, 'password');
    const laptop = await newVisitor(browser);
    await signIn(laptop.page, email);
    await expect(laptop.page).toHaveURL(/\/dashboard$/);

    await phone.page.goto('/dashboard/profile');
    await phone.page.getByLabel('Current password').fill('not my password 1');
    await phone.page.getByLabel('New password', { exact: true }).fill('another long passphrase 9');
    await phone.page.getByLabel('Confirm new password').fill('another long passphrase 9');
    await phone.page.getByRole('button', { name: 'Change password' }).click();
    await expect(phone.page.getByText('Your current password is not correct.')).toBeVisible();

    await phone.page.getByLabel('Current password').fill(PASSWORD);
    await phone.page.getByLabel('New password', { exact: true }).fill('another long passphrase 9');
    await phone.page.getByLabel('Confirm new password').fill('another long passphrase 9');
    await phone.page.getByRole('button', { name: 'Change password' }).click();
    await expect(phone.page.getByText('Your password has been changed.')).toBeVisible();

    // this device stays signed in
    await phone.page.goto('/dashboard');
    await expect(phone.page).toHaveURL(/\/dashboard$/);
    // the other device's session was revoked (its access token may live until expiry;
    // the server-side getUser() check rejects it as soon as the session is gone)
    await laptop.page.goto('/dashboard/profile');
    await expect(laptop.page).toHaveURL(/\/login/);
  });
});
