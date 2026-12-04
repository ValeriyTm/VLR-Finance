# Design

## Context

The platform already has a Next.js `host` app (module-federation container) and four backend services behind Nginx. Per `Security for AI Ultimate.md`, desktop/mobile clients use token-in-JSON auth through dedicated BFF namespaces (`/api/bff/desktop/*`), while web/PWA use cookies. No desktop or mobile app exists yet, and the host app has no `app/api/bff/` route handlers yet — this change creates the desktop namespace.

## Goals / Non-Goals

**Goals:**
- Electron app with separate main/renderer processes
- Secure refresh-token storage via OS keychain (`keytar`) with encrypted `electron-store` fallback
- RTK Query base-query wrapper implementing the refresh queue semantics required by the security spec
- Desktop BFF route handlers in the host Next.js app proxying to backend services
- Nginx routing for `/api/bff/desktop/*`
- Reuse of `packages/schemas` Zod contracts

**Non-Goals:**
- Code signing / notarization / auto-update infrastructure (defer to release phase)
- Mobile (React Native) client — separate future change
- Replicating every micro-frontend inside Electron — the desktop app is a single-window client consuming BFF endpoints; MF reuse is limited to shared packages and components
- Offline mode / local data persistence beyond tokens

## Decisions

### Desktop app stack: Electron + Vite + React renderer

**Decision:** `apps/desktop-client` uses Electron with a Vite-bundled React renderer (not Next.js inside Electron).

**Rationale:** Electron cannot run the Next.js runtime; the renderer is a plain React SPA. Vite gives fast builds and shares the React/Tailwind/Zod ecosystem already used by the MFs. Shared packages (`@vlr-finance/schemas`, future `packages/ui`) are consumed directly as workspace deps.

**Alternatives considered:**
- **Load remote MF entries from host in Electron** — rejected: couples desktop releases to web deployments, complicates CSP and deep links; revisit if UI duplication becomes painful.
- **Next.js static export inside Electron** — rejected: export mode loses route handlers/middleware and adds complexity without benefit.

### Secure token storage: keytar primary, encrypted electron-store fallback

**Decision:** Refresh token is stored via `keytar` (OS keychain: Windows Credential Manager, macOS Keychain, Linux Secret Service). If `keytar` is unavailable (unsupported Linux without libsecret), fall back to `electron-store` with `encryptionKey` derived from a machine-bound value.

**Rationale:** Security spec requires "electron-store с шифрованием или keytar для системного keychain. Never хранить в plain text." Keytar is the stronger option; the fallback keeps Linux dev environments working.

**Implementation note:** `keytar` is a native module and only runs in the **main process**. The renderer never touches tokens directly — all secure-storage operations go through IPC (`ipcMain.handle`/`ipcRenderer.invoke`) exposed via a typed `desktopBridge` API.

**Alternatives considered:**
- **electron-store only (encrypted)** — simpler but encryption key lives on disk; weaker than OS keychain.
- **safeStorage API** — Electron's built-in encryption uses OS keychain under the hood but stores ciphertext in a file; acceptable middle ground, kept as secondary fallback option.

### Access token handling: memory-only in renderer

**Decision:** Access token (5-min TTL) lives only in renderer memory (Redux state). Refresh token never enters the renderer's persistent storage — it is fetched from main on demand via IPC when a refresh is needed.

**Rationale:** Minimizes token exposure window; a compromised renderer cannot exfiltrate a long-lived credential from disk.

### Refresh queue: custom RTK Query baseQuery wrapper

**Decision:** Implement a `baseQueryWithReauth` wrapper per the security spec: on 401 (excluding auth endpoints), set a `refreshPromise`, queue subsequent requests, call `/api/bff/desktop/auth/refresh` once with the stored refresh token, then retry queued requests with the new access token. On refresh failure: clear storage via IPC, reset store, navigate to login.

**Rationale:** Matches the spec's axios-auth-refresh-equivalent requirement without adding axios. Single-flight refresh prevents token-family churn and race conditions.

**Alternatives considered:**
- **RTK Query `retry`/`prepareHeaders` alone** — insufficient: cannot coordinate a single shared refresh across concurrent failures.

### Desktop BFF: Next.js Route Handlers in `apps/host`

**Decision:** Implement `/api/bff/desktop/auth/*` and resource proxies as Route Handlers under `apps/host/app/api/bff/desktop/`. They forward to backend services via the internal Docker network / Nginx, decode (not verify) the access token `exp` claim for early 401, and pass `refreshToken` in the JSON body to Auth Service.

**Rationale:** Matches APIContracts.md and the existing "BFF implemented in Next.js Route Handlers" decision. One BFF codebase serves web/desktop/mobile namespaces.

### IPC surface (minimal, typed)

**Decision:** Expose exactly three IPC channels: `auth:storeRefreshToken`, `auth:getRefreshToken`, `auth:clearTokens` (plus optional `auth:getKeytarStatus`). No generic IPC passthrough.

**Rationale:** Smallest attack surface; preload script uses `contextBridge` to expose a namespaced `window.desktop` API only.

### Process security baseline

**Decision:** `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` for renderer; `webSecurity: true`; navigation restricted to app origins; no remote content loading except the configured BFF/API origin.

## Risks / Trade-offs

- **keytar native build on all platforms** → pin versions, provide electron-rebuild step in CI/dev docs; encrypted-store fallback keeps dev unblocked.
- **Renderer compromise could still read memory-resident access token** → accepted: 5-min TTL bounds exposure; refresh token (the valuable credential) stays in main/keychain.
- **Duplicated UI between MFs and desktop app** → mitigated by shared packages; a future change can extract `packages/ui` components.
- **BFF desktop handlers duplicate web BFF logic** → share helper functions (token decode, proxy) inside the host app rather than copy-paste.
- **SSE streaming through Electron renderer** → `fetch` + ReadableStream works in Chromium renderer; EventSource also available — no Node-side proxy needed inside Electron.

## Migration Plan

1. Add `apps/desktop-client` workspace package (no impact on existing apps).
2. Add `app/api/bff/desktop/` route handlers to host (new routes, no changes to existing web BFF).
3. Add Nginx location for `/api/bff/desktop/` proxying to host.
4. Add `docker-compose.v6-desktop.yaml` vertical (host + desktop build profile; desktop itself is a desktop binary, not a long-running container — compose builds/publishes it, does not serve it).
5. Rollback: remove app directory and routes; no data migration needed.

## Open Questions

- Exact desktop BFF resource surface beyond auth (which portfolio/terminal/AI routes the first release proxies) — can be finalized during implementation against APIContracts.md.
- Whether desktop app ships as bundled React SPA only or later adopts module-federation remotes — deferred, does not change specs.
