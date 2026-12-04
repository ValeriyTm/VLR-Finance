# Spec Delta: kubernetes-platform

## ADDED Requirements

### Requirement: Cluster layout and namespaces

The system SHALL organize all VLR Finance workloads into dedicated Kubernetes
namespaces: `vlr-system` for platform components (ingress controller,
observability) and `vlr-apps` for application and data workloads. All
manifests SHALL be expressed as Kustomize bases/overlays under
`deploy/k8s/` and be applicable with `kubectl apply -k`.

#### Scenario: Apply base manifests

- **WHEN** an operator runs `kubectl apply -k deploy/k8s/base` against a k3s cluster
- **THEN** all namespaces, services, and workloads are created without manual steps

#### Scenario: Overlay for environment-specific values

- **WHEN** an operator applies `deploy/k8s/overlays/<env>`
- **THEN** environment-specific images, hostnames, and secret references are patched over the base without duplicating manifests

### Requirement: Ingress controller replaces Nginx gateway

The system SHALL route external traffic through a Kubernetes Ingress
Controller (nginx-ingress) instead of the docker-compose Nginx gateway. All
routes currently defined in `infrastructure/docker/nginx.conf` SHALL have
Ingress equivalents: `/api/*` service routes, `/api/bff/`, `/api/bff/desktop/`,
`/api/bff/mobile/`, and each micro-frontend federation path.

#### Scenario: API route parity

- **WHEN** a request arrives at the cluster ingress for `/api/v1/auth/login`
- **THEN** it is routed to the auth-service with the same headers and path rewriting as the Nginx gateway

#### Scenario: BFF routes parity

- **WHEN** a request arrives for `/api/bff/mobile/auth/login` or `/api/bff/desktop/...`
- **THEN** it reaches the host app BFF handlers with SSE streaming unbuffered

#### Scenario: Micro-frontend routes parity

- **WHEN** a request arrives for `/`, `/auth-profile/`, `/terminal/`, `/portfolio/`, or `/ai-copilot/`
- **THEN** it is routed to the corresponding frontend service exactly as the Nginx config does

### Requirement: Streaming-friendly ingress behavior

Ingress resources serving SSE endpoints (terminal ticks, AI chat) SHALL
disable proxy buffering and set long read timeouts via controller annotations,
matching the `proxy_buffering off` / `proxy_read_timeout 3600s` behavior of
the Nginx gateway.

#### Scenario: SSE stream passes through

- **WHEN** a client opens an SSE connection through the ingress to the AI chat endpoint
- **THEN** events are delivered incrementally without buffering or premature timeout

### Requirement: Secrets and configuration management

Application configuration SHALL be provided via Kubernetes Secrets and
ConfigMaps. Secret values SHALL NOT be committed to the repository; a
`deploy/k8s/secrets.example.yaml` SHALL document required keys, and real
secrets SHALL be created out-of-band (e.g., `kubectl create secret`).

#### Scenario: Missing secret blocks rollout safely

- **WHEN** a required Secret does not exist
- **THEN** dependent pods fail to start with a clear volume-mount error rather than silently using defaults

### Requirement: TLS termination

The ingress SHALL support TLS termination. For development, a self-signed or
k3s `servicelb`/`traefik`-style local cert MAY be used; production overlays
SHALL reference a real certificate Secret.

#### Scenario: HTTPS access

- **WHEN** TLS is configured in an overlay
- **THEN** the ingress serves HTTPS and redirects or accepts HTTP per overlay policy
