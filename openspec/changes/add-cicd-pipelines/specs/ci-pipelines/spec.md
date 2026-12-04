# Spec Delta: ci-pipelines

## ADDED Requirements

### Requirement: Pull request CI gate

A GitHub Actions workflow SHALL run on every pull request and push to `main`,
executing install, lint, typecheck/build, and unit tests across the pnpm
workspace. The workflow SHALL fail the check if any step fails.

#### Scenario: PR with failing unit test

- **WHEN** a pull request introduces a failing unit test
- **THEN** the CI workflow reports failure and the PR check is red

#### Scenario: PR with lint violations

- **WHEN** a pull request introduces code that violates Biome rules
- **THEN** the lint job fails with the offending files listed

### Requirement: Per-component test coverage

Unit tests SHALL run for every workspace package that defines a `test`
script: `packages/schemas` (vitest), `apps/host` (vitest),
`apps/desktop-client` (vitest), `apps/mobile-client` (jest-expo), and all
six NestJS services (jest). `turbo run test` SHALL orchestrate them.

#### Scenario: Service unit tests execute in CI

- **WHEN** CI runs `turbo run test`
- **THEN** each package's configured test runner executes and results are
  reported per package

### Requirement: E2E tests via Playwright

An e2e job SHALL run Playwright tests against the docker-compose stack
(`docker-compose.full.yaml` or a CI-specific compose file) covering the
critical flows: register → login → portfolio → logout, and (when services
are healthy) terminal/AI smoke checks.

#### Scenario: E2E stack startup

- **WHEN** the e2e job starts
- **THEN** required services are started via docker compose, health-checked,
  and Playwright tests run against the Nginx gateway

#### Scenario: E2E failure blocks merge

- **WHEN** any Playwright spec fails
- **THEN** the e2e job fails and the overall CI check is red

### Requirement: Docker image builds on merge

On merge to `main`, a workflow SHALL build a Docker image for every
deployable app (6 backend services, host, 4 micro-frontends) and push them
to a registry (GHCR by default) tagged with the commit SHA and `latest`.

#### Scenario: Image pushed per app

- **WHEN** a commit merges to `main`
- **THEN** one image per app is built from its Dockerfile and pushed with
  tags `<sha>` and `latest`

#### Scenario: Build cache usage

- **WHEN** images are rebuilt
- **THEN** registry layer caching (or `docker buildx --cache-from`) is used
  to keep build times reasonable
