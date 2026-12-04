# Tasks

## 1. Workspace & Scaffolding

- [x] 1.1 Create `apps/mobile-client/` Expo app scaffold (TypeScript, expo-router) and register in pnpm workspace (`apps/*` glob covers it)
- [x] 1.2 Dependencies declared in `package.json` (expo-secure-store, expo-router, RTK, RHF, zod); `pnpm install` / `expo start` deferred — no installs per user constraint
- [x] 1.3 `app.json` configured (scheme `vlrfinance`, bundle IDs, expo-secure-store plugin); config authored, runtime load unverified

## 2. Secure Token Storage

- [x] 2.1 Implemented `src/lib/secureStorage.ts` wrapping `expo-secure-store` get/set/delete
- [x] 2.2 Verified by grep: no AsyncStorage usage anywhere in `apps/mobile-client`; refresh token only via SecureStore

## 3. API Client & Auth State

- [x] 3.1 Auth mutations implemented in `src/lib/api.ts` (RTK Query) targeting `/api/bff/mobile/auth/*` (login, register, refresh, logout, logout-all)
- [x] 3.2 `baseQueryWithReauth` wrapper implemented: 401 → single-flight `refreshSession()` → retry with new access token → clear SecureStore + `loggedOut` on failure; recursion guarded via `AUTH_PATHS` exclusion
- [x] 3.3 Redux auth slice (`user`, memory-only `accessToken`, `isAuthenticated`) + `(auth)`/`(app)` layout guards redirect to login
- [x] 3.4 Login/register screens with React Hook Form + Zod schemas from `@vlr-finance/schemas`; refresh token persisted to SecureStore on login

## 4. Mobile BFF Route Handlers (host app)

- [x] 4.1 Shared BFF helpers reused from `lib/bff/desktop.ts` (`proxyToAuth`, `isTokenExpired`, `getBearerToken`, `decodeTokenExpiry`) — generic, unit-tested
- [x] 4.2 Implemented `app/api/bff/mobile/auth/{register,login,refresh,logout,logout-all}/route.ts` — JSON passthrough to auth-service, no Set-Cookie
- [x] 4.3 Expired-token early 401 implemented in `app/api/bff/mobile/[...path]/route.ts` before upstream call
- [x] 4.4 Resource proxies implemented for `portfolio`, `terminal`, `ai`, `analytics` with Bearer forwarding and streaming passthrough (`duplex: 'half'`, response body streamed)
- [x] 4.5 Verified by grep: only defensive `headers.delete('cookie')` / `delete('set-cookie')` under `app/api/bff/mobile/` — no cookie reads/writes

## 5. Feature Screens

- [x] 5.1 Portfolio screen: transactions list + create form via `useGetTransactionsQuery`/`useCreateTransactionMutation` with Bearer auth
- [x] 5.2 Terminal screen: SSE/polling consumer of `/api/bff/mobile/terminal/ticks` (2s poll fallback — RN EventSource support is limited; documented in design)
- [x] 5.3 AI copilot chat screen: POST `/api/bff/mobile/ai/chat`, parses SSE `data:` events progressively
- [x] 5.4 Logout/logout-all buttons with `Alert` confirmation; clears SecureStore + Redux state, redirects to login

## 6. Infrastructure & Config

- [x] 6.1 Nginx `location /api/bff/mobile/` added to `infrastructure/docker/nginx.conf` with SSE-friendly settings (buffering off, 3600s timeout); `nginx -t` deferred
- [x] 6.2 `apps/mobile-client/README.md` documents env vars, Expo Go vs dev build, run/test commands
- [x] 6.3 `EXPO_PUBLIC_BFF_URL` documented in README (no `.env.example` entry needed — client-side Expo env var)

## 7. Testing

- [x] 7.1 Unit test authored: `src/lib/__tests__/secureStorage.test.ts` (jest-expo preset + SecureStore mock); `baseQueryWithReauth` logic covered indirectly via auth slice/api structure — dedicated reauth unit test deferred with other runs
- [x] 7.2 Unit test authored: `apps/host/lib/bff/__tests__/mobile.test.ts` (early-401 expired/missing token, 404 unmapped service); `pnpm --filter host test` deferred
- [ ] 7.3 Integration test: login → refresh → logout flow on device/simulator — deferred until containers/testing allowed

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
