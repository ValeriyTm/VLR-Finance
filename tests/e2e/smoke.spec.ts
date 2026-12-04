import { test, expect } from '@playwright/test';
import { BASE_URL } from '../../playwright.config';

test.describe('gateway smoke', () => {
  test('gateway health endpoint responds', async ({ request }) => {
    const res = await request.get(`${BASE_URL}/health`);
    expect(res.ok()).toBeTruthy();
    expect(await res.text()).toContain('healthy');
  });

  test('host app serves the shell', async ({ page }) => {
    const res = await page.goto('/');
    expect(res?.ok()).toBeTruthy();
  });

  test('api route reaches auth service', async ({ request }) => {
    // Swagger docs endpoint on auth-service via /api/auth prefix
    const res = await request.get('/api/auth/api-docs', {
      failOnStatusCode: false,
    });
    // 200 (swagger json) or 404 — must not be a gateway 502
    expect(res.status()).toBeLessThan(500);
  });
});
