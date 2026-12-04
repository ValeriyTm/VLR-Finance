# VLR Finance — Desktop Client (Electron)

Native desktop client for VLR Finance. Electron main process + Vite/React renderer.

## Architecture

- `src/main/` — Electron main process: BrowserWindow, IPC handlers, secure token storage
- `src/preload/` — contextBridge exposing `window.desktop.auth.*` to renderer
- `src/renderer/` — React SPA (Vite): login/register, portfolio, terminal (SSE), AI chat

## Auth & token storage

- Login/register/refresh go through the desktop BFF: `/api/bff/desktop/auth/*`
- Tokens travel in JSON bodies — no cookies.
- Refresh token is stored via **keytar** (OS keychain) with an encrypted `electron-store` fallback. The renderer never touches the token directly — all access goes through IPC (`window.desktop.auth.*`).
- Access token (5 min TTL) lives only in renderer memory (Redux).
- On 401, `baseQueryWithReauth` pauses requests, performs a single-flight refresh, retries queued requests. On refresh failure: clears storage and redirects to login.

## Development

```bash
# from repo root
pnpm install

# start backend stack (base + auth + portfolio + terminal + ai verticals)
docker-compose -f infrastructure/docker-compose/docker-compose.base.yaml up -d

# run desktop client in dev mode
pnpm --filter desktop-client dev
```

Set `VITE_BFF_URL` (default `http://localhost:80`) if the BFF is not behind Nginx on port 80.

## Build installers

```bash
pnpm --filter desktop-client dist   # produces release/ installers (nsis/dmg/AppImage)
pnpm --filter desktop-client pack   # unpacked dir build
```

Note: `keytar` is a native module — on first install run `pnpm approve-builds` or `electron-rebuild` if prompted.

## Tests

```bash
pnpm --filter desktop-client test   # vitest unit tests
```
