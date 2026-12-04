# CI/CD

GitHub Actions pipelines for VLR Finance.

## Workflows

| Workflow | Trigger | What it does |
|---|---|---|
| `ci.yml` | PR + push to `main` | Biome lint → turbo build → `turbo run test` (vitest/jest per package) → Playwright e2e against compose stack |
| `docker.yml` | push to `main` (apps/packages paths) | Builds 11 app images → GHCR, tags `sha-<short>` + `latest`, GHA layer cache |
| `deploy.yml` | after `docker.yml` success on `main`, or manual dispatch | Pins image tags via `kustomize edit set image`, `kubectl apply -k deploy/k8s/overlays/<env>`, waits for rollouts |

## Required secrets

| Secret | Purpose |
|---|---|
| `KUBECONFIG_B64` | base64-encoded kubeconfig for the k3s cluster (deploy only) |
| `GITHUB_TOKEN` | automatic — used for GHCR push (`packages: write`) |

Create the kubeconfig secret:

```bash
kubectl config view --raw --minify | base64 -w0   # Linux
# then: gh secret set KUBECONFIG_B64
```

## Manual deploy

Actions → **Deploy to k3s** → Run workflow → pick `dev` or `prod`.

## Notes

- E2E uses `infrastructure/docker-compose/docker-compose.base.yaml` +
  `docker-compose.full.yaml` with `MOCK_STRATEGY=true` for the ingestor.
- Image tags are pinned per-deploy via `kustomize edit set image` on the
  checked-out tree — manifest files in git keep generic `vlr/<app>` names.
- The cluster must be network-reachable from GitHub-hosted runners
  (public endpoint, or via Tailscale/WireGuard runner setup).
- Biome (`biome.json`) runs first; per-package eslint configs still run via
  `turbo run lint` but are non-blocking during migration
  (`continue-on-error: true` in ci.yml — remove once migrated).

## Branch protection (recommended)

Require these checks before merge to `main`:
- `Lint (Biome)`
- `Build`
- `Unit Tests`
- `E2E (Playwright)`
