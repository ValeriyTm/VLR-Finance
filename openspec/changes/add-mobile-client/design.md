# Design

## Context

The platform has a Next.js `host` app (module-federation container), backend services behind Nginx, and now desktop/mobile BFF namespaces are being added. Per `Security for AI Ultimate.md`, mobile/desktop clients use token-in-JSON auth through dedicated BFF namespaces (`/api/bff/mobile/*`, `/api/bff/desktop/*`), while web/PWA use cookies. The desktop client change (`add-electron-desktop-client`) already established the BFF helper pattern in `apps/host/lib/bff/` — this change mirrors it for mobile.

## Goals / Non-Goals

**Goals:**
- Expo React Native app with file-based routing (expo-router)
- Secure refresh-token storage via `expo-secure-store` only (iOS Keychain / Android Keystore)
- RTK Query `baseQueryWithReauth` implementing the refresh queue semantics required by the security spec
- Mobile BFF route handlers in the host Next.js app proxying to backend services
- Nginx routing for `/api/bff/mobile/*`
- Reuse of `packages/schemas` Zod contracts

**Non-Goals:**
- Push notifications, offline mode, biometric unlock — future changes
- App store release/signing infrastructure (EAS Build credentials) — defer to release phase
- Tablet-specific layouts — responsive RN layouts only
- Code sharing of screens with web MFs beyond `packages/schemas` and shared API client logic

## Decisions

### Mobile stack: Expo + React Native + TypeScript

**Decision:** `apps/mobile-client` uses Expo (managed workflow) with expo-router for navigation.

**Rationale:** Expo is the standard for RN in 2026, provides expo-secure-store out of the box, and EAS Build handles iOS/Android packaging. expo-router gives file-based routing similar to Next.js App Router, easing mental model transfer from the web MFs.

**Alternatives considered:**
- **Bare React Native CLI** — more native control but more config burden; Expo covers all needs.
- **React Navigation (non-expo-router)** — viable, but expo-router is now the Expo default and simpler.

### Secure token storage: expo-secure-store only

**Decision:** Refresh token is stored exclusively via `expo-secure-store` (`SecureStore.setItemAsync`/`getItemAsync`/`deleteItemAsync`). No AsyncStorage fallback for tokens.

**Rationale:** Security spec mandates "React Native — использовать expo-secure-store для iOS/Android secure storage... Never хранить в plain text AsyncStorage/localStorage. Refresh токен должен быть зашифрован при хранении." expo-secure-store uses Keychain (iOS) and Keystore (Android) — hardware-backed where available.

**Implementation note:** Unlike Electron (where keytar is main-process-only), expo-secure-store is callable directly from JS — no IPC bridge needed. A thin `secureStorage.ts` module wraps it for testability.

### Access token handling: memory-only in Redux

**Decision:** Access token (5-min TTL) lives only in Redux state (memory). Refresh token never enters Redux persisted state — fetched from SecureStore on demand during refresh.

**Rationale:** Same rationale as desktop — minimize exposure window; a compromised JS heap cannot exfiltrate the long-lived credential from disk.

### Refresh queue: custom RTK Query baseQuery wrapper

**Decision:** Implement `baseQueryWithReauth` mirroring the desktop client's: on 401 (excluding auth endpoints), set a shared `refreshPromise`, queue subsequent requests, call `/api/bff/mobile/auth/refresh` once with the stored refresh token, retry queued requests. On refresh failure: clear SecureStore, reset store, navigate to login.

**Rationale:** Matches security spec's axios-auth-refresh-equivalent requirement. Single-flight refresh prevents token-family churn.

### Mobile BFF: Next.js Route Handlers in `apps/host`

**Decision:** Implement `/api/bff/mobile/auth/*` and resource proxies as Route Handlers under `apps/host/app/api/bff/mobile/`. Reuse the shared helpers from `apps/host/lib/bff/` (extract common logic from `desktop.ts` into a shared `bff.ts` or duplicate minimal helpers).

**Rationale:** Matches APIContracts.md and the existing BFF architecture. One BFF codebase serves web/desktop/mobile namespaces. The desktop change already created `lib/bff/desktop.ts` helpers — mobile can reuse `decodeTokenExpiry`, `isTokenExpired`, `getBearerToken`, `proxyToAuth` by importing from a shared location or copying the small helper file.

### Navigation & screens

**Decision:** expo-router file-based routes: `(auth)/login`, `(auth)/register`, `(app)/portfolio`, `(app)/terminal`, `(app)/ai`. Auth guard via a layout that checks `isAuthenticated` and redirects.

## Risks / Trade-offs

- **SecureStore 2KB value limit** — JWT refresh tokens are ~1-2KB, within limits; if exceeded, chunk or use `keychainAccessible` options. Monitor token size.
- **Android Keystore invalidation on lockscreen change** — mitigated by `keychainAccessible: WHEN_UNLOCKED_THIS_DEVICE_ONLY` default; document biometric/PIN-change edge case.
- **SSE streaming on mobile** — RN `fetch` supports streaming on modern versions; EventSource polyfill may be needed for terminal stream. Fallback: polling.
- **Duplicated UI logic between mobile and web MFs** — mitigated by shared Zod schemas and API contract types; UI itself stays platform-specific (acceptable per FSD).
- **BFF mobile handlers duplicate desktop BFF logic** — share `lib/bff/` helpers to avoid drift; keep route files thin.

## Migration Plan

1. Add `apps/mobile-client` workspace package (no impact on existing apps).
2. Add `app/api/bff/mobile/` route handlers to host (new routes, no changes to existing web/desktop BFF).
3. Add Nginx location for `/api/bff/mobile/` proxying to host.
4. Rollback: remove app directory and routes; no data migration needed.

## Open Questions

- Whether mobile app ships via Expo Go for dev or requires a dev build for secure-store — dev build likely needed; document in README.
- Exact mobile BFF resource surface beyond auth — finalize during implementation against APIContracts.md.
