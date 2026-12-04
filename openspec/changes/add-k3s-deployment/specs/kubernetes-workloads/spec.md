# Spec Delta: kubernetes-workloads

## ADDED Requirements

### Requirement: Backend microservice workloads

The system SHALL deploy all six backend microservices — auth-service,
ingestor-service, analytics-service, portfolio-service, ai-copilot-service,
and background-jobs-service — as Kubernetes Deployments with:

- container ports matching their docker-compose service ports
- readiness and liveness probes on their health endpoints
- resource requests and limits suitable for a small cluster
- environment variables equivalent to those in the docker-compose files
- horizontal scaling via `replicas` (default 1, tunable per overlay)

#### Scenario: Service becomes ready

- **WHEN** a backend pod starts and its health endpoint responds
- **THEN** the readiness probe passes and the pod receives traffic via its Service

#### Scenario: Crash recovery

- **WHEN** a backend container exits unexpectedly
- **THEN** Kubernetes restarts it automatically per the restart policy

### Requirement: Micro-frontend workloads

The system SHALL deploy the host app and the four micro-frontends
(auth-profile-mf, terminal-mf, portfolio-mf, ai-copilot-mf) as Kubernetes
Deployments + Services, preserving the Module Federation remote URLs they
use at runtime.

#### Scenario: Federation remotes resolve

- **WHEN** the host app loads in the cluster
- **THEN** each micro-frontend remote URL resolves to the in-cluster Service
  (via overlay-configured env vars or ingress paths)

### Requirement: Stateful backing infrastructure

Stateful services SHALL be deployed with persistent storage:

- PostgreSQL (per-service databases) — StatefulSet + PVC
- ClickHouse — StatefulSet + PVC
- Redis — Deployment or StatefulSet + PVC/AOF as appropriate
- RabbitMQ — StatefulSet + PVC (or operator-managed; decision in design.md)
- Kafka — StatefulSet(s) + PVC, or a managed/KRaft single-node dev topology
- MinIO — StatefulSet + PVC (S3-compatible object storage)
- Mem0 — Deployment (stateless wrapper around its store)
- Ollama — Deployment + GPU/CPU note + model volume or init job

#### Scenario: Data survives pod restart

- **WHEN** a stateful pod is rescheduled to another node
- **THEN** its PVC reattaches and data is preserved

### Requirement: Internal service discovery

Inter-service communication (REST, gRPC, SSE) SHALL use Kubernetes Services
and ClusterIP DNS names instead of docker-compose network aliases.

#### Scenario: gRPC between services

- **WHEN** ai-copilot-service calls auth-service ValidateUserTariff over gRPC
- **THEN** it resolves `auth-service.vlr-apps.svc.cluster.local` and connects successfully

### Requirement: Compose parity for local dev

The existing `docker-compose.*.yaml` files SHALL remain the local
development path and SHALL NOT be modified by this change. k8s manifests are
additive.

#### Scenario: Local dev unaffected

- **WHEN** a developer runs `docker compose -f docker-compose.full.yaml up`
- **THEN** the stack behaves exactly as before this change
