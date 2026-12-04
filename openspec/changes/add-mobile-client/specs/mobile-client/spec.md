# Spec Delta

## Purpose

React Native (Expo) mobile application that gives VLR Finance users native iOS/Android access to the platform's features, with secure OS-level token storage and automatic token refresh.

## ADDED Requirements

### Requirement: Mobile authentication via token exchange
The mobile client SHALL authenticate users through the mobile BFF endpoints and receive access and refresh tokens in the JSON response body.

#### Scenario: Successful login
- **WHEN** user submits valid credentials on the login screen
- **THEN** the client POSTs credentials to the mobile BFF login endpoint
- **AND** the client receives `access_token`, `refresh_token`, and user data in the JSON response
- **AND** the client stores the refresh token in secure storage
- **AND** the client uses the access token for subsequent API requests

#### Scenario: Registration
- **WHEN** user submits valid registration data
- **THEN** the client POSTs data to the mobile BFF register endpoint
- **AND** the client receives the created user data without tokens
- **AND** the user is directed to the login screen

#### Scenario: Invalid credentials
- **WHEN** user submits invalid credentials
- **THEN** the client displays an authentication error
- **AND** no tokens are stored

### Requirement: Secure refresh token storage
The mobile client SHALL store the refresh token in expo-secure-store (iOS Keychain / Android Keystore), never in plain AsyncStorage or other unencrypted storage.

#### Scenario: Token persisted after login
- **WHEN** login succeeds
- **THEN** the refresh token is written to expo-secure-store
- **AND** the token is not present in plain text in AsyncStorage, logs, or any unencrypted file

#### Scenario: Token loaded on app start
- **WHEN** the app starts and a stored refresh token exists
- **THEN** the client attempts to exchange it for a new access token via the refresh endpoint
- **AND** if refresh succeeds the user session is restored without re-login

#### Scenario: Token cleared on logout
- **WHEN** user logs out or refresh fails permanently
- **THEN** the stored refresh token is deleted from secure storage
- **AND** all cached user data is cleared

### Requirement: Automatic token refresh with request queueing
The mobile client SHALL pause requests on 401 responses, perform a single token refresh, and retry queued requests with the new access token.

#### Scenario: Access token expired mid-session
- **WHEN** an API request returns 401 and a refresh token exists
- **THEN** all subsequent requests are paused
- **AND** exactly one refresh request is sent to the refresh endpoint
- **AND** after successful refresh, paused requests are retried with the new access token

#### Scenario: Refresh fails
- **WHEN** the refresh endpoint returns an error
- **THEN** the client clears secure storage and user state
- **AND** the user is redirected to the login screen
- **AND** queued requests are rejected

#### Scenario: Concurrent 401 responses
- **WHEN** multiple requests return 401 simultaneously
- **THEN** only one refresh call is made
- **AND** all waiting requests resume after the refresh completes

#### Scenario: Refresh endpoint recursion guard
- **WHEN** the refresh endpoint itself returns 401
- **THEN** the client does not attempt another refresh
- **AND** the session is cleared and the user is sent to login

### Requirement: Authenticated API consumption
The mobile client SHALL attach the access token as a Bearer header to all authenticated API requests and consume mobile BFF resource endpoints.

#### Scenario: Authenticated resource request
- **WHEN** the client requests a protected resource (portfolio, terminal stream, AI chat)
- **THEN** the request includes `Authorization: Bearer <access_token>`
- **AND** the request targets the mobile BFF namespace

#### Scenario: Public screens bypass refresh
- **WHEN** login or register endpoints return 401
- **THEN** the client does not trigger the token refresh flow

### Requirement: Logout
The mobile client SHALL support logout of the current session and logout-all sessions.

#### Scenario: Logout current session
- **WHEN** user confirms logout
- **THEN** the client calls the mobile BFF logout endpoint with the access token
- **AND** clears the stored refresh token and local state
- **AND** shows the login screen

#### Scenario: Logout all sessions
- **WHEN** user confirms logout-all
- **THEN** the client calls the mobile BFF logout-all endpoint with the access token
- **AND** clears all sessions server-side and locally
- **AND** shows the login screen
