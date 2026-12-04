# Design: k3s Deployment

## Context

VLR Finance is a Turborepo/pnpm monorepo with 6 NestJS backend
microservices, a Next.js host app, 4 Next.js micro-frontends (Module
Federation), an Electron desktop client, and an Expo mobile client. All
backing services and apps currently run via `docker-compose.*.yaml` behind a
custom Nginx gateway (`infrastructure/docker/nginx.conf`). Target cluster is
k3s (single-node or small HA), lightweight by design.

## Goals / Non-Goals

**Goals**

- Production-grade orchestration: self-healing, rolling updates, scaling,
  resource limits, centralized ingress/TLS.
- Route parity with the Nginx gateway, including SSE streaming.
- Minimal operational complexity suitable for k3s on a small VM.

**Non-Goals**

- No Helm (Kustomize instead — see below).
- No CI/CD changes, no GitOps controller.
- No changes to docker-compose dev workflow.
- Desktop/mobile clients are not deployed (they are installable apps).

## Decisions

### 1. Kustomize over Helm

**Decision**: manifests under `deploy/k8s/` organized as
`base/` + `overlays/{dev,prod}` with `kustomization.yaml` files.

**Rationale**: no template engine dependency, `kubectl apply -k` works
everywhere, diffs are readable YAML, and the project has no existing Helm
practice. Helm can be added later as an overlay generator if needed.

### 2. Ingress: nginx-ingress controller

**Decision**: deploy `ingress-nginx` (the standard controller, already the
k3s ecosystem default alongside Traefik) into `vlr-system`, and express all
gateway routes as `Ingress` resources in `vlr-apps`.

**Rationale**: closest semantic match to the existing Nginx config —
path-based routing, rewrite-target annotations, per-location
`proxy-buffering off` equivalents via
`nginx.ingress.kubernetes.io/proxy-buffering: "off"` and
`proxy-read-timeout`. Traefik would work but its annotation model is
less familiar for this config.

**Route mapping** (from `infrastructure/docker/nginx.conf`):

| Nginx location | Ingress path | Backend service |
|---|---|---|
| `/api/` (service routes) | `/api/` per-service paths | auth/ingestor/analytics/portfolio/ai-copilot/background-jobs |
| `/api/bff/` | `/api/bff/` | host |
| `/api/bff/desktop/` | `/api/bff/desktop/` | host |
| `/api/bff/mobile/` | `/api/bff/mobile/` | host |
| `/`, `/auth-profile/`, `/terminal/`, `/portfolio/`, `/ai-copilot/` | same paths | host + respective MFs |

Ingresses are grouped per frontend/backend boundary; `rewrite-target`
annotations replicate any `proxy_pass` path rewriting. SSE locations get
buffering-off + 3600s timeout annotations.

### 3. Namespaces

- `vlr-system`: ingress-nginx, (optional) observability.
- `vlr-apps`: all app + data workloads.

Rationale: single app namespace keeps ClusterIP DNS simple
(`<svc>.vlr-apps.svc.cluster.local`) while isolating platform components.

### 4. Workload shapes

| Service | Kind | Storage |
|---|---|---|
| auth-service, ingestor, analytics, portfolio, ai-copilot, background-jobs | Deployment ×1+ | none |
| host, 4× MF | Deployment ×1 | none |
| PostgreSQL | StatefulSet | PVC per DB volume (one PG instance, multiple DBs) |
| ClickHouse | StatefulSet | PVC |
| Redis | StatefulSet (AOF) | PVC |
| RabbitMQ | StatefulSet | PVC (definitions import optional) |
| Kafka | StatefulSet (KRaft, single broker for dev; 3-broker overlay note) | PVC |
| MinIO | StatefulSet | PVC |
| Mem0 | Deployment | uses Postgres/pgvector or its own store per existing config |
| Ollama | Deployment + optional GPU note | model volume (emptyDir acceptable; PVC optional) |

**Rationale**: StatefulSets for anything with disks; Deployments for
stateless services. Single-node-friendly defaults; overlays can raise
replicas. RabbitMQ/Kafka managed operators (e.g., RabbitMQ Cluster Operator,
Strimzi) are explicitly deferred — plain StatefulSets keep k3s footprint
small.

### 5. Configuration & secrets

- Non-secret env → `ConfigMap` `vlr-config` (service URLs as
  `*.vlr-apps.svc.cluster.local`, feature flags).
- Secrets (DB passwords, JWT keys, MinIO keys, API keys) → `Secret`
  `vlr-secrets`, created out-of-band; `deploy/k8s/secrets.example.yaml`
  documents keys. `envFrom: secretRef` on workloads.
- Image references parameterized via kustomize `images:` transformer so
  overlays point at a registry.

### 6. Probes & resilience

- Liveness/readiness on each service's existing `/health` endpoint
  (all NestJS services expose health controllers; Next.js frontends get
  TCP or `/` HTTP probes).
- `resources.requests/limits` conservative defaults (256Mi–1Gi) documented
  per workload; overlays tune for the target node size.
- `topologySpreadConstraints`/`podAntiAffinity` noted as optional overlay
  for multi-node.

### 7. Networking

- `ClusterIP` Services per workload; gRPC services expose their existing
  ports.
- NetworkPolicy baseline (default-deny ingress within `vlr-apps`, allow
  from ingress namespace + intra-namespace) — included but permissive
  default to avoid breaking service mesh-less gRPC/Kafka flows; tighten in
  prod overlay.
- `kubectl port-forward` documented for local debugging parity with
  compose port mappings.

### 8. Desktop/mobile parity

Desktop BFF (`/api/bff/desktop/`) and mobile BFF (`/api/bff/mobile/`) are
host-app routes — they ride the same Ingress as web BFF. No client-side
changes needed; `EXPO_PUBLIC_BFF_URL` / desktop config point at the ingress
host.

## Risks / Trade-offs

- **Kafka single-broker KRaft** is dev-grade; production needs 3 brokers or
  managed Kafka — called out in overlay comments.
- **PVCs on k3s** depend on the cluster's default StorageClass
  (local-path on k3s works for single-node; multi-node needs NFS/Longhorn).
- **Ingress path parity** must be verified route-by-route against
  `nginx.conf`; a parity checklist is a task.
- **Module Federation remote URLs** may need absolute URLs — overlays set
  the public host so remotes resolve through the ingress.

## Migration / Rollout

1. `kubectl apply -k deploy/k8s/overlays/dev` on the k3s cluster.
2. Apply DB migrations via existing Prisma/ClickHouse migration jobs
   (run as one-off Jobs or `kubectl exec`).
3. Smoke-test each ingress route; compare with `nginx.conf` checklist.
4. docker-compose remains untouched for local dev; cutover is per-env.
