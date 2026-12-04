# Tasks

## 1. Repository CI Foundation

- [x] 1.1 Created `.github/workflows/ci.yml`: triggers on `pull_request` + `push` to `main`; jobs `lint`, `build`, `test`, `e2e` with `needs:` gating
- [x] 1.2 Added root `biome.json` (recommended rules, VLR style) + root `package.json` scripts `lint:biome`/`lint:fix`/`format`/`test:e2e`; `@biomejs/biome` devDep added
- [x] 1.3 pnpm setup in all workflows: `pnpm/action-setup@v4` + `actions/setup-node@v4` (node 22, `cache: pnpm`) + `pnpm install --frozen-lockfile`

## 2. Lint & Build Jobs

- [x] 2.1 `lint` job runs `pnpm exec biome check .` (blocking) + `turbo run lint --continue` as non-blocking during eslint→biome migration
- [x] 2.2 `build` job runs `turbo run build` (depends on `^build` per turbo.json)

## 3. Unit Test Job

- [x] 3.1 `test` job runs `turbo run test` — covers schemas/host/desktop (vitest), mobile + 6 services (jest); coverage artifact uploaded
- [x] 3.2 Verified all packages have `test` scripts + runner configs (inline jest configs in all 6 services matching `.spec.ts`, jest-expo in mobile, vitest defaults elsewhere); spec files written in prior task

## 4. E2E Job (Playwright)

- [x] 4.1 Added `playwright.config.ts` (root, chromium, `tests/e2e/`) + specs: `auth.spec.ts` (register→login→authed request→logout via `/api/bff/mobile/*`, early-401, invalid-refresh) and `smoke.spec.ts` (gateway health, host shell, API route)
- [x] 4.2 CI e2e job: compose base+full `up -d --wait`, polls `/health` 300s, `playwright install --with-deps chromium`, runs tests, uploads report + compose logs on failure
- [x] 4.3 `@playwright/test` added as root devDependency; `test:e2e` script added

## 5. Docker Image Workflow

- [x] 5.1 Created `docker.yml`: triggers on `push` to `main` (paths `apps/**`, `packages/**`, Dockerfiles, self) + `workflow_dispatch`
- [x] 5.2 Matrix over all 11 deployable images; `docker/build-push-action` with `cache-from/to: type=gha` per-app scope; tags `sha-<short>` (format=short) + `latest`; `packages: write` permission; GHCR login via `GITHUB_TOKEN`
- [x] 5.3 Dockerfiles verified present at `apps/<app>/Dockerfile` for all 11 matrix entries (desktop-client excluded — it's a client app, uses Dockerfile.builder only)

## 6. Deploy Workflow

- [x] 6.1 Created `deploy.yml`: `workflow_run` after "Docker Images" success on `main` + `workflow_dispatch` with `environment` choice (dev/prod); job-level `if` gates on conclusion+branch
- [x] 6.2 Kubeconfig: fails fast if `KUBECONFIG_B64` unset, decodes to `~/.kube/config`; kubectl + kustomize installed via curl in-job
- [x] 6.3 Image pinning: loops all 11 apps, `kustomize edit set image vlr/<app>=ghcr.io/<owner>/vlr/<app>:sha-<short>` inside each overlay dir (matches docker.yml `format=short` tags)
- [x] 6.4 `kubectl apply -k deploy/k8s/overlays/<env>` + `rollout status --timeout=300s` for all 11 deployments
- [x] 6.5 `.github/README.md` documents secrets, manual dispatch, e2e compose files, tag-pinning approach, branch-protection recommendations

## 7. Verification & Docs

- [x] 7.1 Workflow YAML reviewed manually (no actionlint available — shell down); triggers/permissions/secrets cross-checked; fixed sha tag format mismatch (`format=short`) and `kustomize edit` invocation (must run inside overlay dir)
- [x] 7.2 `.github/README.md` covers pipeline overview; root README update deferred (optional polish)
- [ ] 7.3 First live run — deferred: requires GitHub secrets (`KUBECONFIG_B64`) + network-reachable k3s cluster + `pnpm install` for new devDeps
