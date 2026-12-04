# Proposal: GitHub Actions CI/CD for VLR Finance

## Why

All platform code is written but nothing validates or ships it automatically.
Every change so far has been verified (when at all) manually. A CI/CD pipeline
gives every PR and merge automated build/test/lint signal, and deploys the
k3s manifests produced by `add-k3s-deployment` on merge to `main`.

## What Changes

- Add `.github/workflows/` with GitHub Actions pipelines:
  - **CI workflow** — triggered on PRs and pushes to `main`: install (pnpm),
    lint (Biome), typecheck/build (`turbo run build`), unit tests
    (`turbo run test`: vitest for host/desktop/mobile/schemas, jest for the
    six NestJS services), and Playwright e2e job (against compose stack).
  - **Docker build workflow** — builds/pushes per-app images to GHCR on merge
    to `main`, tagged with the git SHA.
  - **Deploy workflow** — on merge to `main`, updates `deploy/k8s` image tags
    and applies the prod/dev overlay to the k3s cluster via `kubectl`.
- Add a root `biome.json` configuration (lint/format) if absent, wired into
  `package.json` scripts and CI.
- Document pipeline behavior, required secrets, and branch protection
  recommendations in `.github/README.md` or `docs/ci-cd.md`.

## Out of Scope

- Changes to application code (tests already exist or are added separately).
- Self-hosted runners — GitHub-hosted `ubuntu-latest` assumed.
- Deployment to environments other than the existing k3s cluster.
- Desktop/mobile app store publishing (Electron/mobile builds are not part
  of this pipeline; mobile uses Expo EAS separately if needed).

## Capabilities

### New Capabilities

- `ci-pipelines`: GitHub Actions workflows for lint, typecheck, unit tests,
  e2e tests, and Docker image builds per component.
- `cd-deployment`: automated deploy of built images to k3s on merge to main,
  including manifest tag updates and rollout verification.
