import { test, expect } from '@playwright/test';

const apiPrefix = (process.env.E2E_API_PREFIX ?? '/api').replace(/\/+$/, '');

test.describe('authenticated smoke (env-gated)', () => {
  test.skip(!process.env.E2E_USER_STORAGE, 'Set E2E_USER_STORAGE to run authenticated checks');

  test.use({ storageState: process.env.E2E_USER_STORAGE });

  test('session persists after reload and pos-queue stays guarded', async ({ page }) => {
    await page.goto('/sukaketemu/dashboard', { waitUntil: 'domcontentloaded' });
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: /Beranda Temuan/i })).toBeVisible();

    const posQueue = await page.request.get(`${apiPrefix}/claims/pos-queue`);
    expect(
      posQueue.status(),
      `Expected 401/403 on ${apiPrefix}/claims/pos-queue; verify rewrite/proxy if 404`
    ) 
    expect([401, 403]).toContain(posQueue.status());
  });
});