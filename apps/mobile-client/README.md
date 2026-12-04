# VLR Finance Mobile (Expo / React Native)

React Native client for VLR Finance. Auth is token-based via the mobile BFF
(`/api/bff/mobile/*`) — JSON only, no cookies. The refresh token is stored
exclusively in `expo-secure-store` (Keychain / Android Keystore); the access
token lives in memory only (Redux).

## Requirements

- Node.js 20+ and pnpm 9+
- Expo Go app (dev) or a development build (`expo-dev-client`) for
  `expo-secure-store` native module
- Running backend stack (or at least `host` + `auth-service`) behind the
  Nginx gateway

## Setup

```bash
pnpm install
```

## Environment

Set the BFF base URL before starting (defaults to `http://localhost:80`,
i.e. the Nginx gateway on the same machine):

```bash
# .env (or shell env)
EXPO_PUBLIC_BFF_URL=http://<host-ip>:80
```

For a physical device, use your machine's LAN IP instead of `localhost`.

## Run

```bash
pnpm start          # Metro bundler — scan QR with Expo Go / dev build
pnpm android        # Android emulator/device
pnpm ios            # iOS simulator (macOS only)
```

## Test

```bash
pnpm test           # jest (jest-expo preset)
```

## Auth flow

- Login/register hit `POST /api/bff/mobile/auth/*` (JSON token exchange).
- On any 401 from a protected endpoint, `baseQueryWithReauth` performs a
  single-flight refresh via `/api/bff/mobile/auth/refresh`, retries the
  queued requests, and clears tokens + redirects to login on failure.
- Logout / logout-all call the BFF then clear SecureStore.
