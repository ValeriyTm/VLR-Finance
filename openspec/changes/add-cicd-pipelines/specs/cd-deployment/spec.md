# Spec Delta: cd-deployment

## ADDED Requirements

### Requirement: Deploy to k3s on merge

A deploy workflow SHALL run after image builds succeed on `main`, updating
the image tags in `deploy/k8s/overlays/` (or equivalent) and applying the
chosen overlay to the k3s cluster with `kubectl apply -k`.

#### Scenario: Successful deploy

- **WHEN** all app images are pushed for a `main` commit
- **THEN** the k3s manifests reference those image tags and
  `kubectl apply -k deploy/k8s/overlays/<env>` runs successfully

#### Scenario: Deploy only after green CI

- **WHEN** CI tests fail on `main`
- **THEN** the deploy job does not run (workflow job dependency)

### Requirement: Deployment verification

After `kubectl apply`, the workflow SHALL verify rollout status for the
deployed workloads (e.g., `kubectl rollout status`) and fail if pods do not
become ready within a timeout.

#### Scenario: Rollout timeout

- **WHEN** a deployment does not become ready within the timeout
- **THEN** the deploy job fails and (optionally) a rollback or alert is
  triggered

### Requirement: Secrets and credentials handling

Cluster access SHALL use a kubeconfig secret (e.g.,
`KUBECONFIG` / `KUBE_SERVER`+token or GitHub `secrets.KUBECONFIG_B64`).
Registry credentials SHALL use `GITHUB_TOKEN` with `packages: write` or a
dedicated PAT. No credentials SHALL be committed to the repository.

#### Scenario: Missing kubeconfig

- **WHEN** the deploy job runs without cluster credentials configured
- **THEN** it fails fast with a clear error before attempting any deploy

### Requirement: Manual dispatch and environment selection

The deploy workflow SHALL support `workflow_dispatch` with an environment
input (`dev`/`prod`) so operators can redeploy or promote manually.

#### Scenario: Manual prod deploy

- **WHEN** an operator triggers the workflow manually with `prod`
- **THEN** the prod overlay is applied to the cluster
