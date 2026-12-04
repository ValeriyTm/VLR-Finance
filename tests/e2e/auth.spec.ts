import { test, expect } from '@playwright/test';
import { API_URL } from '../../playwright.config';

const email = `e2e-${Date.now()}@example.com`;
const password = 'e2e-password-123';

test.describe('auth flow', () => {
  test('register → login → authenticated request → logout', async ({
    request,
  }) => {
    // register via BFF (JSON token exchange)
    const reg = await request.post(`${API_URL}/bff/mobile/auth/register`, {
      data: { email, password, name: 'E2E User' },
    });
    expect(reg.status()).toBeLessThan(300);
    const regBody = await reg.json();
    expect(regBody.tokens?.accessToken).toBeTruthy();
    expect(regBody.tokens?.refreshToken).toBeTruthy();

    // login
    const login = await request.post(`${API_URL}/bff/mobile/auth/login`, {
      data: { email, password },
    });
    expect(login.ok()).toBeTruthy();
    const { tokens } = await login.json();
    expect(tokens.accessToken).toBeTruthy();

    // authenticated resource call (portfolio transactions)
    const tx = await request.get(`${API_URL}/bff/mobile/portfolio/transactions`, {
      headers: { Authorization: `Bearer ${tokens.accessToken}` },
    });
    // 200 or 404/empty depending on service state — must not be 401
    expect(tx.status()).not.toBe(401);

    // logout
    const logout = await request.post(`${API_URL}/bff/mobile/auth/logout`, {
      headers: {
        Authorization: `Bearer ${tokens.accessToken}`,
        'Content-Type': 'application/json',
      },
      data: { refreshToken: tokens.refreshToken },
    });
    expect(logout.ok()).toBeTruthy();
  });

  test('expired/missing token returns early 401 from BFF', async ({
    request,
  }) => {
    const res = await request.get(`${API_URL}/bff/mobile/portfolio/transactions`);
    expect(res.status()).toBe(401);
  });

  test('refresh endpoint rejects invalid token', async ({ request }) => {
    const res = await request.post(`${API_URL}/bff/mobile/auth/refresh`, {
      data: { refreshToken: 'invalid-token' },
    });
    expect(res.status()).toBe(401);
  });
});
