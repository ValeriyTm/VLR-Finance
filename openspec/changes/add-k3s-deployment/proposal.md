# Proposal: Deploy VLR Finance to k3s

## Why

VLR Finance currently runs only via docker-compose, which is fine for local
development but lacks production concerns: no self-healing, horizontal scaling,
rolling updates, centralized ingress/TLS, or resource isolation. Deploying to
k3s (lightweight Kubernetes) provides orchestration, HA, and a standard
operational model while keeping docker-compose as the local-dev path.

## What Changes

- Add a `deploy/k8s/` tree of Kubernetes manifests (Kustomize) covering:
  - **Platform**: namespaces, ingress controller (nginx-ingress), ConfigMaps,
    Secrets, NetworkPolicy baseline.
  - **Backing infrastructure**: PostgreSQL, ClickHouse, Redis, RabbitMQ,
    Kafka, MinIO, Mem0, Ollama — as StatefulSets/Deployments with PVCs.
  - **Backend microservices**: auth, ingestor, analytics, portfolio,
    ai-copilot, background-jobs — Deployments + Services + probes.
  - **Micro-frontends**: host + auth-profile, terminal, portfolio, ai-copilot
    MFs — Deployments + Services.
- Replace the Nginx API-gateway container role with an **Ingress Controller**:
  translate every route in `infrastructure/docker/nginx.conf` (API paths,
  `/api/bff/`, `/api/bff/desktop/`, `/api/bff/mobile/`, MF federation paths)
  into Ingress resources with SSE-friendly annotations.
- Keep `docker-compose.*.yaml` files unchanged for local development.
- Document the deploy workflow (build/push images, `kubectl apply -k`, smoke
  checks) in `deploy/k8s/README.md`.

## Out of Scope

- CI/CD pipeline changes (GitHub Actions etc.) — manifests only.
- Helm charts — Kustomize is used instead (decision in design.md).
- Desktop and mobile clients — they are end-user apps, not cluster workloads
  (they consume the same ingress endpoints).
- Observability stack migration (Prometheus/Grafana/Tempo/Loki) — included as
  optional overlay, not required for v1.
- Database migration automation — existing Prisma/ClickHouse migration jobs
  are reused as-is.

## Capabilities

### New Capabilities

- `kubernetes-platform`: cluster bootstrap, namespaces, ingress controller,
  Ingress routing parity with the Nginx gateway, secrets/config management.
- `kubernetes-workloads`: Deployments/StatefulSets/Services/PVCs/probes for
  all microservices, micro-frontends, and backing infrastructure services.
