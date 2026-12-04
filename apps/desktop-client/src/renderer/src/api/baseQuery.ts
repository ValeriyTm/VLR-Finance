import {
  fetchBaseQuery,
  BaseQueryFn,
  FetchArgs,
  FetchBaseQueryError,
} from '@reduxjs/toolkit/query/react';
import { loggedOut, setCredentials, tokenRefreshed } from '../store/authSlice';
import type { User } from '@vlr-finance/schemas';

const BFF_URL = import.meta.env.VITE_BFF_URL ?? 'http://localhost:80';

const rawBaseQuery = fetchBaseQuery({
  baseUrl: BFF_URL,
  prepareHeaders: (headers, { getState }) => {
    const token = (getState() as { auth: { accessToken: string | null } }).auth
      .accessToken;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return headers;
  },
});

const AUTH_PATHS = ['/api/bff/desktop/auth/login', '/api/bff/desktop/auth/register', '/api/bff/desktop/auth/refresh'];

let refreshPromise: Promise<boolean> | null = null;

async function refreshSession(): Promise<boolean> {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    try {
      const refreshToken = await window.desktop?.auth.getRefreshToken();
      if (!refreshToken) return false;
      const res = await fetch(`${BFF_URL}/api/bff/desktop/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const data = (await res.json()) as {
        accessToken: string;
        refreshToken: string;
      };
      await window.desktop?.auth.storeRefreshToken(data.refreshToken);
      // tokenRefreshed is dispatched by the caller via api.dispatch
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

let pendingAccessToken: string | null = null;

export const baseQueryWithReauth: BaseQueryFn<
  string | FetchArgs,
  unknown,
  FetchBaseQueryError
> = async (args, api, extraOptions) => {
  let result = await rawBaseQuery(args, api, extraOptions);

  const requestUrl = typeof args === 'string' ? args : args.url;
  const isAuthEndpoint = AUTH_PATHS.some((p) => requestUrl.includes(p));

  if (result.error?.status === 401 && !isAuthEndpoint) {
    const refreshed = await refreshSession();
    if (refreshed && pendingAccessToken) {
      api.dispatch(tokenRefreshed(pendingAccessToken));
      pendingAccessToken = null;
      result = await rawBaseQuery(args, api, extraOptions);
    } else {
      await window.desktop?.auth.clearTokens();
      api.dispatch(loggedOut());
      window.location.hash = '#/login';
      return result;
    }
  }
  return result;
};

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResponse {
  user: User;
  tokens: TokenPair;
}

export type RefreshResponse = TokenPair;
