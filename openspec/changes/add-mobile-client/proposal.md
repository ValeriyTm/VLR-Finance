# Proposal

## Why

The VLR Finance platform defines four frontend clients (web, PWA, mobile, desktop) in Security for AI Ultimate.md and KeyDecisions.md. The web/PWA micro-frontends and the Electron desktop client exist (or are in progress), but the mobile client is still missing. A React Native (Expo) mobile app completes the multi-client architecture and gives users native iOS/Android access with secure OS-level token storage.

## What Changes

- Add a new `mobile-client` application under `apps/mobile-client` built with Expo + React Native + TypeScript
- Implement authentication flow consuming the mobile BFF endpoints (`/api/bff/mobile/auth/*`) which return tokens in JSON body instead of cookies
- Store the refresh token securely using `expo-secure-store` (iOS Keychain / Android Keystore) — never in plain AsyncStorage
- Implement RTK Query custom wrapper with token-refresh queue: on 401, pause subsequent requests, call refresh endpoint once, retry paused requests with the new access token; on failed refresh, clear storage and redirect to login
- Consume mobile variants of existing BFF resources (terminal stream, portfolio, AI chat) with `Authorization: Bearer` header auth
- Add the `mobile` BFF route handlers (`/api/bff/mobile/*`) to the Next.js server as a thin token proxy per APIContracts.md
- Add `apps/mobile-client` to pnpm workspace
- Reuse shared packages (`packages/schemas`) for Zod validation and API contracts

## Capabilities

### New Capabilities

- `mobile-client`: React Native (Expo) mobile application providing native iOS/Android access to VLR Finance — authentication via mobile BFF token exchange, secure refresh-token storage in expo-secure-store, RTK Query request queueing with automatic token refresh, and consumption of mobile BFF endpoints for terminal, portfolio, and AI copilot features.
- `mobile-bff`: Next.js route handlers under `/api/bff/mobile/*` that proxy mobile client requests to backend services, returning tokens in JSON body (no cookies), validating access-token expiry before forwarding, and passing the refresh token in the request body.

### Modified Capabilities

None — all deltas introduce new capabilities.

## Impact

- **New code**: `apps/mobile-client/` (Expo app), `app/api/bff/mobile/` route handlers in the host app, workspace updates.
- **Dependencies**: `expo`, `expo-secure-store`, `expo-router` (or React Navigation), `@reduxjs/toolkit`, `react-redux`, `@vlr-finance/schemas`, `zod`.
- **APIs**: Implements the `/api/bff/mobile/auth/*` contract from APIContracts.md (register, login, refresh, logout, logout-all) plus mobile resource proxies.
- **Security**: Refresh token never stored in plain text (expo-secure-store only); tokens transmitted only over HTTPS in production; refresh token sent in request body per contract.
- **Platforms**: iOS and Android via Expo.
