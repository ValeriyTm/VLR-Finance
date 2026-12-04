# Proposal

## Why

The VLR Finance platform defines four frontend clients (web, PWA, mobile, desktop) in Security for AI Ultimate.md and KeyDecisions.md, but only the web/PWA micro-frontends exist. The desktop client (Electron) is required to give users a native desktop experience with secure token storage via the OS keychain, completing the multi-client architecture.

## What Changes

- Add a new `desktop-client` application under `apps/desktop-client` built with Electron + React (reusing the existing React component approach and shared packages)
- Implement authentication flow consuming the desktop BFF endpoints (`/api/bff/desktop/auth/*`) which return tokens in JSON body instead of cookies
- Store the refresh token securely using `electron-store` with encryption and/or `keytar` for OS keychain integration — never in plain text storage
- Implement RTK Query custom wrapper with token-refresh queue: on 401, pause subsequent requests, call refresh endpoint once, retry paused requests with the new access token; on failed refresh, clear storage and redirect to login
- Consume desktop variants of existing BFF resources (terminal stream, portfolio, AI chat) with `Authorization: Bearer` header auth
- Add the `desktop` BFF route handlers (`/api/bff/desktop/*`) to the Next.js server as a thin token proxy per APIContracts.md
- Add `apps/desktop-client` to pnpm workspace and docker-compose vertical for desktop
- Reuse shared packages (`packages/schemas`) for Zod validation and API contracts

## Capabilities

### New Capabilities

- `desktop-client`: Electron desktop application providing native desktop access to VLR Finance — authentication via desktop BFF token exchange, secure refresh-token storage in OS keychain/encrypted store, RTK Query request queueing with automatic token refresh, and consumption of desktop BFF endpoints for terminal, portfolio, and AI copilot features.
- `desktop-bff`: Next.js route handlers under `/api/bff/desktop/*` that proxy auth and resource requests to backend services, returning tokens in JSON body (no cookies), validating access-token expiry before forwarding, and passing the refresh token in the request body.

### Modified Capabilities

None — the project has no existing OpenSpec capability specs yet; all deltas introduce new capabilities.

## Impact

- **New code**: `apps/desktop-client/` (Electron main + renderer), `app/api/bff/desktop/` route handlers in the host app, workspace and docker-compose updates.
- **Dependencies**: `electron`, `electron-store`, `keytar` (native module), existing `@vlr-finance/schemas`, RTK Query.
- **APIs**: Implements the `/api/bff/desktop/auth/*` contract from APIContracts.md (register, login, refresh, logout, logout-all) plus desktop resource proxies.
- **Security**: Refresh token never stored in plain text; tokens transmitted only over HTTPS in production; refresh token sent in request body per contract.
- **Platforms**: Windows, macOS, Linux desktop builds.
