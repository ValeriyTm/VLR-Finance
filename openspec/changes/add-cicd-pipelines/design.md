# Design: GitHub Actions CI/CD

## Context

pnpm + Turborepo monorepo: 6 NestJS services (jest), Next.js host + 4 MFs,
Electron desktop client (vitest), Expo mobile client (jest-expo),
`packages/schemas` (vitest), `packages/ui`/`types`/`utils`/`api-client`.
K8s manifests live in `deploy/k8s/` (Kustomize, overlays dev/prod) from
`add-k3s-deployment`. No `.github/` exists yet; no Biome config exists.

## Goals / Non-Goals

**Goals**
- Fast PR feedback: lint → typecheck → unit tests → build.
- Per-app Docker images to GHCR on merge, SHA-tagged.
- Automated k3s deploy on green `main`, with rollout verification.
- Reusable workflows/composite actions to avoid duplicating pnpm setup.

**Non-Goals**
- No self-hosted runners, no deployment environments beyond the one k3s
  cluster, no desktop/mobile store publishing, no changes to app code.

## Decisions

### 1. Workflow layout

Three workflows under `.github/workflows/`:

- `ci.yml` — on `pull_request` + `push` to `main`:
  - `lint` job: `pnpm install --frozen-lockfile`, `pnpm biome check .`
    (or `pnpm lint` where defined), `turbo run typecheck` if the task exists
    (else `turbo run build` covers it).
  - `test` job: `turbo run test` — runs every package's runner.
  - `e2e` job: starts `docker-compose.full.yaml` (or a dedicated
    `docker-compose.ci.yaml` with mock strategies), waits on `/health`,
    runs `playwright test`.
  - `build` job: `turbo run build` to prove all apps compile.
- `docker.yml` — on `push` to `main` (paths: `apps/**`, `packages/**`,
  `Dockerfile*`): matrix or loop building each app image with `docker/build-push-action`,
  `cache-from/to: type=gha`, push to `ghcr.io/<owner>/vlr-<app>:<sha>` +
  `:latest`.
- `deploy.yml` — `workflow_run` after `docker.yml` success on `main`, plus
  `workflow_dispatch` with `environment` input:
  - checkout, setup kubectl, decode `secrets.KUBECONFIG_B64`
  - `kustomize edit set image` (or `kubectl set image` / overlay tag bump
    committed via `git` — decision: use `kustomize edit set image` on a
    temp copy, apply, do NOT commit tag bumps back; tags are immutable
    per SHA so manifests in git stay generic)
  - `kubectl apply -k deploy/k8s/overlays/<env>`
  - `kubectl -n vlr-apps rollout status` for each deployment with timeout;
    fail job on timeout.

### 2. Biome for lint

**Decision**: add root `biome.json` (recommended defaults, VLR style:
2-space, single quotes where consistent with existing code) and a
`"lint": "biome check ."` / `"lint:fix"` script at root. Per-package
eslint configs may coexist initially; Biome runs first in CI and existing
eslint setups are migrated incrementally (documented, not forced).

**Rationale**: user explicitly requested Biome; it's fast and covers lint+format.

### 3. Test orchestration

`turbo run test` already exists at root (`"test": "turbo run test"`). Each
package keeps its own runner (jest for NestJS/mobile, vitest for
host/desktop/schemas). CI just calls the turbo task — no per-package CI
logic. Packages without tests are skipped by turbo (`--continue` not
needed since missing task = skip by default? Actually turbo errors on
missing task only with `--filter`; `turbo run test` runs test where defined).

### 4. E2E approach

Playwright config at repo root (`playwright.config.ts`) or
`tests/e2e/`. CI job:
1. `docker compose -f infrastructure/docker-compose/docker-compose.full.yaml up -d`
   (plus base). MOCK_STRATEGY=true already set for ingestor.
2. Poll `http://localhost/health` until 200 (timeout 180s).
3. `pnpm exec playwright install --with-deps chromium && pnpm exec playwright test`.

E2E specs cover: register→login→portfolio→logout (web), and API-level
checks for `/api/bff/mobile/auth/*` and SSE endpoints (request-level, not
browser, where RN/desktop don't apply).

### 5. Image naming & tagging

Images: `ghcr.io/<github-owner>/vlr-<app>` matching kustomize placeholders
(`vlr/<app>` → newName override in overlay). Tags: `sha-<short>` and
`latest` on main; PR builds push nothing (build-only validation optional
via `pull_request` trigger on docker.yml with `push: false`).

Deploy resolves tags via `kustomize edit set image vlr/<app>=ghcr.io/...:<sha>`
on the checked-out tree before `apply -k` — no commit-back needed.

### 6. Secrets

Required GitHub secrets (documented, never committed):
- `KUBECONFIG_B64` — base64 kubeconfig for the k3s cluster.
- `REGISTRY_USERNAME`/`REGISTRY_PASSWORD` or rely on `GITHUB_TOKEN`
  (`permissions: packages: write`).
- Optional: `LANGFUSE_*`, DB creds for e2e if needed (compose defaults suffice).

### 7. Branch protection (documentation only)

README documents recommended protection: require `ci.yml` checks +
`e2e` before merge; `deploy.yml` only on `main`.

## Risks / Trade-offs

- **E2E flakiness**: compose stack is heavy; mitigate with health-wait,
  retries, and `MOCK_STRATEGY=true`. Job may be slow (~10min) — acceptable.
- **k3s reachability**: cluster must be network-reachable from GitHub
  runners (public endpoint or Tailscale/WireGuard). Documented; if
  unreachable, deploy job fails fast.
- **Tag drift**: overlays keep `latest`/generic tags; per-deploy `kustomize
  edit set image` avoids committing churn to git.
- **Biome vs eslint overlap**: dual tooling temporarily; plan migrates
  eslint rules into biome over time.

## Rollout

1. Merge this change → CI runs on the PR itself (self-hosting proof).
2. Add `KUBECONFIG_B64` secret when cluster is reachable.
3. First `main` merge triggers full docker+deploy pipeline.
