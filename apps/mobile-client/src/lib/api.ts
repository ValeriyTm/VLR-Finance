import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import type { User } from '@vlr-finance/schemas';
import { getRefreshToken, setRefreshToken, clearTokens } from './secureStorage';
import { loggedOut, tokenRefreshed } from '../store/authSlice';

const BFF_URL = process.env.EXPO_PUBLIC_BFF_URL ?? 'http://localhost:80';

const AUTH_PATHS = [
  '/api/bff/mobile/auth/login',
  '/api/bff/mobile/auth/register',
  '/api/bff/mobile/auth/refresh',
];

interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

interface AuthResponse {
  user: User;
  tokens: AuthTokens;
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
      const data = (await res.json()) as AuthTokens;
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

export const mobileApi = createApi({
  reducerPath: 'mobileApi',
  baseQuery: async (args, api, extra) => {
    let result = await rawBaseQuery(args, api, extra);
    const url = typeof args === 'string' ? args : args.url;
    const isAuth = AUTH_PATHS.some((p) => url.includes(p));

    if (result.error?.status === 401 && !isAuth) {
      const ok = await refreshSession();
      if (ok && pendingAccessToken) {
        api.dispatch(tokenRefreshed(pendingAccessToken));
        pendingAccessToken = null;
        result = await rawBaseQuery(args, api, extra);
      } else {
        await clearTokens();
        api.dispatch(loggedOut());
      }
    }
    return result;
  },
  tagTypes: ['Transactions'],
  endpoints: (b) => ({
    login: b.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({
        url: '/api/bff/mobile/auth/login',
        method: 'POST',
        body,
      }),
    }),
    register: b.mutation<AuthResponse, { email: string; password: string; name?: string }>({
      query: (body) => ({
        url: '/api/bff/mobile/auth/register',
        method: 'POST',
        body,
      }),
    }),
    logout: b.mutation<void, { refreshToken: string }>({
      query: (body) => ({
        url: '/api/bff/mobile/auth/logout',
        method: 'POST',
        body,
      }),
    }),
    logoutAll: b.mutation<void, void>({
      query: () => ({
        url: '/api/bff/mobile/auth/logout-all',
        method: 'POST',
      }),
    }),
    getTransactions: b.query<unknown[], void>({
      query: () => '/api/bff/mobile/portfolio/transactions',
      providesTags: ['Transactions'],
    }),
    createTransaction: b.mutation<unknown, Record<string, unknown>>({
      query: (body) => ({
        url: '/api/bff/mobile/portfolio/transactions',
        method: 'POST',
        body,
      }),
      invalidatesTags: ['Transactions'],
    }),
  }),
});

export const {
  useLoginMutation,
  useRegisterMutation,
  useLogoutMutation,
  useLogoutAllMutation,
  useGetTransactionsQuery,
  useCreateTransactionMutation,
} = mobileApi;
