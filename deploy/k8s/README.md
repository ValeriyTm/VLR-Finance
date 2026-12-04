# VLR Finance — k3s Deployment

Kubernetes manifests (Kustomize) for deploying VLR Finance to k3s.
`docker-compose.*.yaml` remains the local-development path and is unchanged.

## Layout

```
deploy/k8s/
  base/                  # all workloads: namespaces, config, ingress, apps, data
    namespace.yaml       # vlr-system + vlr-apps
    configmap.yaml       # vlr-config (non-secret env)
    networkpolicy.yaml   # baseline vlr-apps policy
    ingress-controller.yaml  # ingress-nginx (namespace ingress-nginx)
    ingress.yaml         # route parity with infrastructure/docker/nginx.conf
    infra-data.yaml      # postgres x3, redis, kafka(KRaft), ksqldb, rabbitmq,
                         # minio(+init job), clickhouse, debezium, vector
    infra-ai.yaml        # mem0, ollama(+models PVC)
    apps-backend.yaml    # 6 NestJS microservices
    apps-frontend.yaml   # host + 4 micro-frontends
  overlays/
    dev/                 # dev secrets + vlr/*:dev images
    prod/                # registry images, TLS patch template, NO secrets
  secrets.example.yaml   # required Secret keys
```

## Prerequisites

- k3s cluster (`curl -sfL https://get.k3s.io | sh -`) with a default
  StorageClass (k3s `local-path` works on single-node).
- `kubectl` configured for the cluster.
- Container images built and pushed to a registry the cluster can pull
  (or loaded onto the node for single-node dev).

## Secrets

The `vlr-secrets` Secret is **not** committed (except dev-only values in
`overlays/dev`). Create it out-of-band:

```bash
kubectl create secret generic vlr-secrets -n vlr-apps \
  --from-literal=POSTGRES_PASSWORD=... \
  --from-literal=JWT_ACCESS_SECRET=... \
  --from-literal=JWT_REFRESH_SECRET=... \
  --from-literal=RABBITMQ_USER=... \
  --from-literal=RABBITMQ_PASSWORD=... \
  --from-literal=MINIO_ROOT_USER=... \
  --from-literal=MINIO_ROOT_PASSWORD=... \
  --from-literal=LANGFUSE_PUBLIC_KEY=... \
  --from-literal=LANGFUSE_SECRET_KEY=...
```

See `secrets.example.yaml` for the full key list.

## Deploy (dev)

```bash
# 1. Build & push images (example for one app; repeat per app or use a CI job)
docker build -f apps/auth-service/Dockerfile -t vlr/auth-service:dev .
docker push vlr/auth-service:dev   # or `k3s ctr images import` on single-node

# 2. Apply the dev overlay
kubectl apply -k deploy/k8s/overlays/dev

# 3. Wait for rollouts
kubectl -n vlr-apps rollout status deploy/auth-service
kubectl -n vlr-apps get pods
```

For prod, edit `overlays/prod/kustomization.yaml` (registry + tag) and create
`vlr-secrets` manually first, then `kubectl apply -k deploy/k8s/overlays/prod`.

## Access

The ingress-nginx controller is a `LoadBalancer` service. On k3s single-node
it is reachable via the node IP (klipper servicelb) or:

```bash
kubectl -n ingress-nginx port-forward svc/ingress-nginx-controller 8080:80
# then open http://localhost:8080
```

### Route parity with the Nginx gateway

| Path | Backend |
|---|---|
| `/api/auth/*` | auth-service:3001 |
| `/api/portfolio/*` | portfolio-service:3005 |
| `/api/analytics/*` | analytics-service:3005 |
| `/api/ai/*` | ai-copilot-service:3007 (SSE) |
| `/api/ingestor/*` | ingestor-service:3003 (SSE) |
| `/api/jobs/*` | background-jobs-service:3009 |
| `/api/bff/desktop/*` | host:3000 (SSE) |
| `/api/bff/mobile/*` | host:3000 (SSE) |
| `/api/bff/*` | host:3000 |
| `/auth-profile/*` | auth-profile-mf:3002 |
| `/terminal/*` | terminal-mf:3004 |
| `/portfolio/*` | portfolio-mf:3006 |
| `/ai-copilot/*` | ai-copilot-mf:3008 |
| `/` | host:3000 |

API paths are prefix-stripped (`/api/auth/login` → `/login`) exactly like the
compose Nginx `proxy_pass` rules. SSE locations have buffering disabled and
a 3600s read timeout.

## Port-forward cheat sheet

```bash
kubectl -n vlr-apps port-forward svc/postgres-auth 5432:5432
kubectl -n vlr-apps port-forward svc/clickhouse 8123:8123
kubectl -n vlr-apps port-forward svc/minio 9000:9000
kubectl -n vlr-apps port-forward svc/kafka 9092:9092
kubectl -n vlr-apps port-forward svc/rabbitmq 5672:5672
kubectl -n vlr-apps port-forward svc/debezium 8083:8083
kubectl -n vlr-apps port-forward svc/ollama 11434:11434
```

## Database migrations

Run Prisma/ClickHouse migrations as one-off jobs or via exec:

```bash
kubectl -n vlr-apps exec deploy/auth-service -- npx prisma migrate deploy
kubectl -n vlr-apps exec deploy/analytics-service -- <clickhouse-migrate-cmd>
```

## Smoke test checklist

- [ ] `kubectl -n vlr-apps get pods` — all Running/Ready
- [ ] `curl http://<ingress>/health` → 200
- [ ] `curl -X POST http://<ingress>/api/bff/mobile/auth/register` → JSON tokens (no Set-Cookie)
- [ ] login → refresh → logout flow via `/api/bff/mobile/auth/*`
- [ ] SSE stream on `/api/ai/*` chat and `/api/ingestor/*` ticks
- [ ] Host shell loads all 4 micro-frontend remotes
- [ ] Delete a stateful pod → PVC reattaches, data intact

## Known gaps / follow-ups

- **Mem0**: `infra-ai.yaml` uses a placeholder image (`mem0/mem0-api:latest`)
  with a TODO — point it at the actual Mem0 deployment used by the project.
- **Ollama models**: pull post-deploy (`kubectl exec deploy/ollama -- ollama pull <model>`).
- **gRPC**: auth-service exposes only HTTP in these manifests; if/when the
  gRPC transport is bound in `main.ts`, add its port to the Service.
- **Kafka**: single-broker KRaft (dev-grade). For prod use 3 brokers or a
  managed Kafka — see design.md.
- **Observability** (Prometheus/Grafana/Tempo/Loki/Vector full config):
  Vector runs with a minimal config; the compose observability stack is not
  migrated — add an overlay when needed.
- **ClickHouse init**: mount `infrastructure/scripts/init-clickhouse.sh`
  via ConfigMap in the overlay that needs the analytics schema.
- **Ingress controller**: manifests are a trimmed ingress-nginx install;
  alternatively apply the official upstream YAML and restrict its
  IngressClass usage.
