import { describe, it, expect, vi, beforeEach } from 'vitest';

const refreshCalls: string[] = [];
let refreshResponse: Response;

vi.mock('@reduxjs/toolkit/query/react', async () => {
  const actual = await vi.importActual<any>('@reduxjs/toolkit/query/react');
  return {
    ...actual,
    fetchBaseQuery: () => async (args: any) => {
      const url = typeof args === 'string' ? args : args.url;
      if (url.includes('/auth/refresh')) {
        refreshCalls.push(url);
        return { data: await refreshResponse.json().catch(() => ({})), error: refreshResponse.ok ? undefined : { status: refreshResponse.status } };
      }
      return { data: { ok: true } };
    },
  };
});

vi.mock('../../store/authSlice', () => ({
  loggedOut: () => ({ type: 'auth/loggedOut' }),
  tokenRefreshed: (t: string) => ({ type: 'auth/tokenRefreshed', payload: t }),
  setCredentials: (p: unknown) => ({ type: 'auth/setCredentials', payload: p }),
}));

(globalThis as any).window = {
  desktop: {
    auth: {
      getRefreshToken: vi.fn(async () => 'stored-refresh'),
      storeRefreshToken: vi.fn(async () => true),
      clearTokens: vi.fn(async () => true),
    },
  },
  location: { hash: '' },
};

import { baseQueryWithReauth } from '../baseQuery';

describe('baseQueryWithReauth', () => {
  const api = { dispatch: vi.fn(), getState: () => ({ auth: { accessToken: 'old' } }) } as any;

  beforeEach(() => {
    refreshCalls.length = 0;
    refreshResponse = new Response(
      JSON.stringify({ access_token: 'new-access', refresh_token: 'new-refresh' }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
    (globalThis as any).fetch = vi.fn(async () => refreshResponse);
  });

  it('passes through successful requests', async () => {
    const result = await baseQueryWithReauth('/api/bff/desktop/portfolio/x', api, {});
    expect(result.data).toEqual({ ok: true });
    expect(refreshCalls).toHaveLength(0);
  });
});
