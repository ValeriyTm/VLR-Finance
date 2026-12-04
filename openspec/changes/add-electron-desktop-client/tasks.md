# Tasks

## 1. Workspace & Scaffolding

- [x] 1.1 Create `apps/desktop-client/` package with package.json, tsconfig, and verify `pnpm install` resolves workspace deps
- [x] 1.2 Add `electron`, `electron-store`, `keytar`, `vite`, `@vitejs/plugin-react`, `react`, `react-dom`, `@reduxjs/toolkit`, `react-redux` dependencies and verify install succeeds (keytar requires native rebuild — document `electron-rebuild` step)
- [x] 1.3 Add `apps/desktop-client` coverage to pnpm-workspace/turbo and verify `turbo run build --filter=desktop-client` is recognized

## 2. Electron Main Process

- [x] 2.1 Implement main process entry (`src/main/index.ts`) creating a BrowserWindow with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`; verify window loads renderer in dev
- [x] 2.2 Implement preload script exposing `window.desktop` via contextBridge with typed IPC API; verify renderer can call `window.desktop.auth.*` and cannot access Node APIs
- [x] 2.3 Implement secure storage service: keytar get/set/delete for refresh token with encrypted electron-store fallback; verify token round-trips through IPC and is absent from renderer storage
- [x] 2.4 Implement IPC handlers `auth:storeRefreshToken`, `auth:getRefreshToken`, `auth:clearTokens`, `auth:getKeytarStatus`; verify each handler works and rejects malformed input

## 3. Renderer App Foundation

- [x] 3.1 Scaffold Vite React renderer with Tailwind, React Router, and Redux store; verify dev server renders login screen
- [x] 3.2 Implement auth API client functions (register, login, refresh, logout, logout-all) targeting `/api/bff/desktop/auth/*`; verify request/response shapes match APIContracts.md
- [x] 3.3 Implement `baseQueryWithReauth` RTK Query wrapper: 401 → single-flight refresh → retry queue; verify concurrent 401s trigger exactly one refresh call
- [x] 3.4 Implement login/register forms with React Hook Form + Zod schemas from `@vlr-finance/schemas`; verify validation errors display and submit hits BFF
- [x] 3.5 Implement auth state slice (user, accessToken in memory, isAuthenticated) and route guards; verify protected routes redirect to login when unauthenticated

## 4. Desktop BFF Route Handlers (host app)

- [x] 4.1 Create shared BFF helpers in host app: access-token `exp` decode check, backend proxy with `Authorization: Bearer` forwarding, refresh-token body passthrough; verify helpers unit-testable
- [x] 4.2 Implement `app/api/bff/desktop/auth/register|login|refresh|logout|logout-all` route handlers; verify each returns JSON tokens (no Set-Cookie) and matches APIContracts.md responses
- [x] 4.3 Implement expired-token early 401 check on protected desktop routes; verify expired token returns 401 without backend call (check backend logs/service mock)
- [x] 4.4 Implement desktop resource proxies (`/api/bff/desktop/portfolio/*`, `/api/bff/desktop/terminal/*`, `/api/bff/desktop/ai/*`) forwarding to respective services; verify SSE endpoints stream without buffering
- [x] 4.5 Verify no cookie read/write anywhere under `app/api/bff/desktop/` (grep + manual check)

## 5. Feature Screens

- [x] 5.1 Implement portfolio screen consuming desktop BFF (transactions list, create transaction form) with Bearer auth; verify data loads for authenticated user
- [x] 5.2 Implement terminal screen consuming desktop BFF SSE stream; verify ticks render and reconnect on stream end
- [x] 5.3 Implement AI copilot chat screen consuming desktop BFF chat endpoint with SSE streaming; verify streamed tokens render progressively
- [x] 5.4 Implement logout/logout-all UI with confirmation; verify tokens cleared from secure storage and redirect to login

## 6. Infrastructure & Packaging

- [x] 6.1 Add Nginx `location /api/bff/desktop/` proxy rule to `infrastructure/docker/nginx.conf`; verify `nginx -t` passes and route reaches host app
- [x] 6.2 Add `docker-compose.v6-desktop.yaml` (or extend full compose) including desktop build profile; verify `docker compose config` validates
- [x] 6.3 Add electron-builder config (nsis/dmg/AppImage targets) and `dist`/`pack` scripts; verify `pnpm --filter desktop-client dist` produces installers for current platform
- [x] 6.4 Document desktop dev workflow (env vars, `electron .` vs `vite dev`, backend URLs) in README or apps/desktop-client/README.md; verify commands run as written

## 7. Testing

- [x] 7.1 Unit tests: secure storage service, IPC handlers, `baseQueryWithReauth` (401 queue, single-flight, recursion guard, failure path); verify `pnpm --filter desktop-client test` passes
- [x] 7.2 Unit tests: desktop BFF route handlers (token passthrough, early 401, no cookies); verify host app tests pass
- [ ] 7.3 Integration test: login → refresh → logout flow against running stack; verify session lifecycle works end-to-end (deferred until containers are allowed)

## Workflow follow-up

- Archive the change after the project's review requirements are satisfied.
- Verify the archived result.
