import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { baseQueryWithReauth, LoginResponse, RefreshResponse } from './baseQuery';
import type { User } from '@vlr-finance/schemas';

export const desktopApi = createApi({
  reducerPath: 'desktopApi',
  baseQuery: baseQueryWithReauth,
  tagTypes: ['Portfolio', 'Transactions'],
  endpoints: (builder) => ({
    login: builder.mutation<
      LoginResponse,
      { email: string; password: string }
    >({
      query: (body) => ({
        url: '/api/bff/desktop/auth/login',
        method: 'POST',
        body,
      }),
    }),

    register: builder.mutation<{ user: User }, { email: string; password: string; name?: string }>({
      query: (body) => ({
        url: '/api/bff/desktop/auth/register',
        method: 'POST',
        body,
      }),
    }),

    refresh: builder.mutation<RefreshResponse, { refreshToken: string }>({
      query: (body) => ({
        url: '/api/bff/desktop/auth/refresh',
        method: 'POST',
        body,
      }),
    }),

    logout: builder.mutation<void, void>({
      query: () => ({
        url: '/api/bff/desktop/auth/logout',
        method: 'POST',
      }),
    }),

    logoutAll: builder.mutation<void, void>({
      query: () => ({
        url: '/api/bff/desktop/auth/logout-all',
        method: 'POST',
      }),
    }),

    getTransactions: builder.query<unknown[], void>({
      query: () => '/api/bff/desktop/portfolio/transactions',
      providesTags: ['Transactions'],
    }),

    createTransaction: builder.mutation<unknown, Record<string, unknown>>({
      query: (body) => ({
        url: '/api/bff/desktop/portfolio/transactions',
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
} = desktopApi;
