# Spec Delta

## Purpose

Next.js route handlers under `/api/bff/desktop/*` that proxy desktop client requests to backend services, exchanging tokens in JSON bodies instead of cookies.

## ADDED Requirements

### Requirement: Desktop auth endpoints
The desktop BFF SHALL expose register, login, refresh, logout, and logout-all endpoints that proxy to the Auth Service and return tokens in JSON bodies.

#### Scenario: Register
- **WHEN** client POSTs registration data to `/api/bff/desktop/auth/register`
- **THEN** the BFF validates input and forwards to Auth Service
- **AND** returns 201 with user data and no tokens

#### Scenario: Login
- **WHEN** client POSTs credentials to `/api/bff/desktop/auth/login`
- **THEN** the BFF forwards to Auth Service
- **AND** returns 200 with `{ user, access_token, refresh_token }` in the JSON body
- **AND** no cookies are set

#### Scenario: Refresh
- **WHEN** client POSTs `{ "refreshToken": "..." }` to `/api/bff/desktop/auth/refresh`
- **THEN** the BFF forwards the refresh token in the request body to Auth Service
- **AND** returns 200 with `{ access_token, refresh_token }` in the JSON body

#### Scenario: Logout
- **WHEN** client POSTs to `/api/bff/desktop/auth/logout` with `Authorization: Bearer <access_token>`
- **THEN** the BFF forwards the request to Auth Service
- **AND** returns 204 on success

#### Scenario: Logout all
- **WHEN** client POSTs to `/api/bff/desktop/auth/logout-all` with `Authorization: Bearer <access_token>`
- **THEN** the BFF forwards the request to Auth Service
- **AND** returns 204 on success

### Requirement: Access token expiry pre-check
The desktop BFF SHALL decode the access token to check its expiry before proxying requests, returning 401 early without hitting the backend when the token is expired.

#### Scenario: Expired access token on protected route
- **WHEN** a request arrives with an expired access token
- **THEN** the BFF returns 401 immediately
- **AND** the backend service is not called

#### Scenario: Valid access token
- **WHEN** a request arrives with a valid access token
- **THEN** the BFF proxies the request with `Authorization: Bearer <token>` to the backend
- **AND** returns the backend response to the client

### Requirement: Desktop resource proxy endpoints
The desktop BFF SHALL proxy desktop resource requests (terminal stream, portfolio, AI chat) to the corresponding backend services using Bearer token authentication.

#### Scenario: Portfolio request
- **WHEN** client requests a portfolio endpoint under `/api/bff/desktop/portfolio/*`
- **THEN** the BFF validates the access token expiry
- **AND** proxies the request to the portfolio backend with the Bearer token
- **AND** returns the backend response

#### Scenario: Terminal stream request
- **WHEN** client opens the terminal stream under `/api/bff/desktop/terminal/*`
- **THEN** the BFF proxies the SSE stream to the backend
- **AND** streams events back to the client without buffering

#### Scenario: AI chat request
- **WHEN** client POSTs a chat message under `/api/bff/desktop/ai/*`
- **THEN** the BFF proxies the request to the AI Copilot Service
- **AND** streams the SSE response back to the client

### Requirement: No cookie usage for desktop BFF
The desktop BFF SHALL NOT set or read authentication cookies; all tokens travel in JSON bodies and Authorization headers.

#### Scenario: Login response inspection
- **WHEN** the login endpoint returns tokens
- **THEN** tokens appear only in the JSON body
- **AND** no `Set-Cookie` headers are present
