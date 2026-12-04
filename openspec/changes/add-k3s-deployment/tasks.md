# Tasks

## 1. Kustomize Structure & Platform

- [x] 1.1 Created `deploy/k8s/` tree: `base/` (kustomization.yaml, `namespace.yaml` with `vlr-system`+`vlr-apps`), `overlays/dev`, `overlays/prod`, `secrets.example.yaml`
- [x] 1.2 Kustomization files wire bases/overlays; `commonLabels app.kubernetes.io/part-of: vlr-finance`; per-resource explicit namespaces (no `namespace:` transformer, which would have broken the ingress-nginx namespace)
- [x] 1.3 Image flow documented in `base/kustomization.yaml` comments + README; `images:` transformers set per overlay (`vlr/<app>:dev` dev, `registry.example.com/vlr/*:1.0.0` prod placeholder)

## 2. Ingress Controller & Routing

- [x] 2.1 ingress-nginx controller manifests added (`ingress-controller.yaml`, namespace `ingress-nginx`, pinned v1.11.2, SA/RBAC/Deployment/Service/IngressClass, LB type, resource limits, ConfigMap with 3600s timeouts)
- [x] 2.2 Per-service Ingress resources replicate all `/api/*` routes with `rewrite-target: /$2` matching nginx `proxy_pass` prefix-stripping (auth:3001, portfolio:3005, analytics:3005, ai:3007, ingestor:3003, jobs:3009)
- [x] 2.3 BFF Ingresses for `/api/bff/desktop`, `/api/bff/mobile`, `/api/bff` → host:3000 with `proxy-buffering off` + `proxy-cache off` + 3600s timeout annotations
- [x] 2.4 MF Ingresses for `/auth-profile/`, `/terminal/`, `/portfolio/`, `/ai-copilot/` → respective MFs (prefix-stripped) + `/` → host:3000
- [x] 2.5 TLS: prod overlay contains commented tls/host patch template + cert Secret instructions; dev uses HTTP (k3s servicelb)
- [x] 2.6 Route-parity checklist embedded as comment header in `ingress.yaml` + table in `deploy/k8s/README.md`

## 3. Configuration & Secrets

- [x] 3.1 `ConfigMap vlr-config` created with in-cluster service DNS names, infra URLs, feature flags
- [x] 3.2 `secrets.example.yaml` documents all required keys; `vlr-secrets` referenced via `secretKeyRef`/`envFrom`; dev overlay ships dev-only `secret-dev.yaml`; prod overlay commits no secrets
- [x] 3.3 Baseline NetworkPolicy for `vlr-apps` (ingress from `vlr-system` + `ingress-nginx` + intra-namespace, egress allow-all); runtime verification deferred

## 4. Backend Workloads

- [x] 4.1 Deployments + Services for all 6 services with compose-equivalent env (in-cluster DNS), explicit `PORT` env matching container ports
- [x] 4.2 Liveness/readiness probes on `/health` for all backend services; resource requests/limits set
- [x] 4.3 Inter-service connectivity designed via ClusterIP DNS (`postgres-auth`, `kafka:29092`, `rabbitmq:5672`, etc. in `vlr-config`); runtime gRPC/REST verification deferred — note: auth-service gRPC transport isn't bound in `main.ts` (pre-existing gap, documented in README)

## 5. Frontend Workloads

- [x] 5.1 host Deployment + Service with BFF env (`AUTH_SERVICE_URL` etc.) pointing at in-cluster services
- [x] 5.2 Deployments + Services for all 4 MFs; `NEXT_PUBLIC_API_URL` set to ingress-relative paths (`/api/auth`, `/api/ingestor`, `/api/portfolio`, `/api/ai`)
- [x] 5.3 MF federation runtime verification deferred (requires cluster)

## 6. Stateful Infrastructure

- [x] 6.1 3× PostgreSQL StatefulSets + PVCs (auth, portfolio, pgvector-ai) matching compose (separate instances, not one multi-DB — faithful to compose)
- [x] 6.2 ClickHouse StatefulSet + PVC (init script mount noted as overlay TODO)
- [x] 6.3 Redis StatefulSet + PVC with AOF
- [x] 6.4 RabbitMQ StatefulSet + PVC (creds via Secret)
- [x] 6.5 Kafka StatefulSet KRaft single-broker (env replicated from compose, `KAFKA_LOG_DIRS` on PVC) + ksqldb-server Deployment
- [x] 6.6 MinIO StatefulSet + PVC + `minio-init` Job creating logs/images buckets
- [x] 6.7 Mem0 Deployment — placeholder image with TODO (compose references `mem0:8080` but never defines the service)
- [x] 6.8 Ollama Deployment + `ollama-models` PVC (model pull documented)
- [x] 6.9 Debezium Deployment + Vector Deployment (minimal vector.toml ConfigMap placeholder) included for compose parity
- [x] 6.10 PVC-rebind verification deferred (requires cluster)

## 7. Documentation & Verification

- [x] 7.1 `deploy/k8s/README.md`: prerequisites, secrets creation, build/push, `kubectl apply -k`, port-forward cheat sheet, migration commands, smoke-test checklist, known gaps
- [ ] 7.2 End-to-end smoke test on k3s — deferred until a cluster is available
- [x] 7.3 `docker-compose.*.yaml` untouched — all changes under `deploy/k8s/` only
