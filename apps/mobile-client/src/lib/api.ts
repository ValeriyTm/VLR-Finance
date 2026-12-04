import { createApi } from '@reduxjs/toolkit/query/react';
import type { User } from '@vlr-finance/schemas';
import { baseQueryWithReauth } from './baseQuery';
import { getRefreshToken } from './secureStorage';

interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

interface AuthResponse {
  user: User;
  tokens: TokenPair;
}

export { getRefreshToken };

export const mobileApi = createApi({
  reducerPath: 'mobileApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Transactions'],
  endpoints: (b) => ({
    login: b.mutation<AuthResponse, { email: string; password: string }>({
      query: (body) => ({
        url: '/api/bff/mobile/auth/login',
        method: 'POST',
        body,
      }),
    }),
    register: b.mutation<
      AuthResponse,
      { email: string; password: string; name?: string }
    >({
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
