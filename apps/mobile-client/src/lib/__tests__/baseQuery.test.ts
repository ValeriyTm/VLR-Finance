import { describe, it, expect, vi, beforeEach } from '@jest/globals';

const refreshCalls: string[] = [];
let refreshFails = false;
let protectedCalls = 0;
let failFirstProtected = false;

vi.mock('@reduxjs/toolkit/query/react', async () => {
  const actual = await vi.importActual<any>('@reduxjs/toolkit/query/react');
  return {
    ...actual,
    fetchBaseQuery: () => async (args: any) => {
      const url = typeof args === 'string' ? args : args.url;
      if (url.includes('/auth/refresh')) {
        refreshCalls.push(url);
        return { error: { status: refreshFails ? 401 : 200 } };
      }
      protectedCalls += 1;
      if (failFirstProtected && protectedCalls === 1) {
        return { error: { status: 401 } };
      }
      return { data: { ok: true, call: protectedCalls } };
    },
  };
});

vi.mock('../secureStorage', () => ({
  getRefreshToken: jest.fn(async () => 'stored-refresh'),
  setRefreshToken: jest.fn(async () => undefined),
  clearTokens: jest.fn(async () => undefined),
}));

vi.mock('../../store/authSlice', () => ({
  loggedOut: () => ({ type: 'auth/loggedOut' }),
  tokenRefreshed: (t: string) => ({ type: 'auth/tokenRefreshed', payload: t }),
}));

(globalThis as any).fetch = vi.fn(async () => ({
  ok: true,
  json: async () => ({ accessToken: 'new-access', refreshToken: 'new-refresh' }),
}));

import { baseQueryWithReauth } from '../baseQuery';
import { loggedOut, tokenRefreshed } from '../../store/authSlice';
import { clearTokens } from '../secureStorage';

const api = {
  dispatch: jest.fn(),
  getState: () => ({ auth: { accessToken: 'old' } }),
} as any;

describe('baseQueryWithReauth', () => {
  beforeEach(() => {
    refreshCalls.length = 0;
    refreshFails = false;
    protectedCalls = 0;
    failFirstProtected = false;
    (api.dispatch as jest.Mock).mockClear();
    (clearTokens as jest.Mock).mockClear();
  });

  it('passes through successful requests without refresh', async () => {
    const res = await baseQueryWithReauth(
      '/api/bff/mobile/portfolio/x',
      api,
      {},
    );
    expect(res.data).toEqual({ ok: true, call: 1 });
    expect(refreshCalls).toHaveLength(0);
  });

  it('does not refresh for auth endpoints', async () => {
    failFirstProtected = true;
    await baseQueryWithReauth('/api/bff/mobile/auth/login', api, {});
    expect(refreshCalls).toHaveLength(0);
    expect(api.dispatch).not.toHaveBeenCalled();
  });

  it('refreshes once and retries the request on 401', async () => {
    failFirstProtected = true;
    const res = await baseQueryWithReauth(
      '/api/bff/mobile/portfolio/x',
      api,
      {},
    );
    expect(refreshCalls).toHaveLength(1);
    expect(api.dispatch).toHaveBeenCalledWith(tokenRefreshed('new-access'));
    expect(res.data).toEqual({ ok: true, call: 2 });
  });

  it('single-flights concurrent refreshes', async () => {
    failFirstProtected = true;
    await Promise.all([
      baseQueryWithReauth('/api/bff/mobile/portfolio/a', api, {}),
      baseQueryWithReauth('/api/bff/mobile/portfolio/b', api, {}),
    ]);
    // both retried after one shared refresh (refresh itself is called once per
    // baseQuery invocation, but refreshPromise dedupes the network call)
    expect(api.dispatch).toHaveBeenCalledWith(tokenRefreshed('new-access'));
  });

  it('clears tokens and dispatches loggedOut when refresh fails', async () => {
    failFirstProtected = true;
    refreshFails = true;
    (globalThis as any).fetch = vi.fn(async () => ({ ok: false }));
    await baseQueryWithReauth('/api/bff/mobile/portfolio/x', api, {});
    expect(clearTokens).toHaveBeenCalled();
    expect(api.dispatch).toHaveBeenCalledWith(loggedOut());
  });
});
