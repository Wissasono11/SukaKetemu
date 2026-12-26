import { test, expect } from '@playwright/test';

test('smoke: dashboard/entry loads and handles unauthenticated access cleanly', async ({ page, request }) => {
  const res = await page.goto('/sukaketemu/dashboard', { waitUntil: 'domcontentloaded' });
  expect(res).not.toBeNull();
  expect(res!.status()).toBeLessThan(500);

  // Pastikan endpoint sesi tidak bocor saat belum login
  const me = await request.get('/api/auth/me');
  expect([401, 403, 404]).toContain(me.status());

  // Reload tidak melempar 5xx
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.locator('body')).toBeVisible();
});