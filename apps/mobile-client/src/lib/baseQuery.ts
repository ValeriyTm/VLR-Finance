import {
  fetchBaseQuery,
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { getRefreshToken, setRefreshToken, clearTokens } from './secureStorage';
import { loggedOut, tokenRefreshed } from '../store/authSlice';

const BFF_URL = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:80';

const AUTH_PATHS = [
  '/api/bff/mobile/auth/login',
  '/api/bff/mobile/auth/register',
  '/api/bff/mobile/auth/refresh',
];

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

let refreshPromise: Promise<boolean> | null = null;
let pendingAccessToken: string | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const refreshToken = await getRefreshToken();
      if (!refreshToken) return false;
      const res = await fetch(`${BFF_URL}/api/bff/mobile/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as TokenPair;
      await setRefreshToken(data.refreshToken);
      pendingAccessToken = data.accessToken;
      return true;
    } catch {
      return false;
    } finally {
      refreshPromise = null;
    }
  })();
  return refreshPromise;
}

const rawBaseQuery = fetchBaseQuery({
  baseUrl: BFF_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth: { accessToken: string | null } }).auth
      .accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);
  const url = typeof args === 'string' ? args : args.url;
  const isAuth = AUTH_PATHS.some((p) => url.includes(p));

  if (result.error?.status === 401 && !isAuth) {
    const ok = await refreshSession();
    if (ok && pendingAccessToken) {
      api.dispatch(tokenRefreshed(pendingAccessToken));
      pendingAccessToken = null;
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      await clearTokens();
      api.dispatch(loggedOut());
    }
  }
  return result;
};
