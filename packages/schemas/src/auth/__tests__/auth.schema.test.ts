import { describe, it, expect } from 'vitest';
import {
  registerSchema,
  loginSchema,
  refreshTokensSchema,
  logoutSchema,
  accessTokenPayloadSchema,
  refreshTokenPayloadSchema,
  userSchema,
  tokensSchema,
  authResponseSchema,
  rbacMatrix,
} from '../auth.schema';

describe('registerSchema', () => {
  it('accepts valid input', () => {
    expect(
      registerSchema.safeParse({
        email: 'a@b.com',
        password: 'password123',
        name: 'Ann',
      }).success,
    ).toBe(true);
  });

  it('accepts input without name', () => {
    expect(
      registerSchema.safeParse({ email: 'a@b.com', password: 'password123' })
        .success,
    ).toBe(true);
  });

  it('rejects invalid email', () => {
    expect(
      registerSchema.safeParse({ email: 'nope', password: 'password123' })
        .success,
    ).toBe(false);
  });

  it('rejects short password', () => {
    expect(
      registerSchema.safeParse({ email: 'a@b.com', password: 'short' })
        .success,
    ).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts valid credentials', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.com', password: 'x' }).success,
    ).toBe(true);
  });

  it('rejects empty password', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.com', password: '' }).success,
    ).toBe(false);
  });
});

describe('refreshTokensSchema / logoutSchema', () => {
  it('require non-empty refreshToken', () => {
    expect(refreshTokensSchema.safeParse({ refreshToken: '' }).success).toBe(
      false,
    );
    expect(refreshTokensSchema.safeParse({ refreshToken: 'rt' }).success).toBe(
      true,
    );
    expect(logoutSchema.safeParse({ refreshToken: '' }).success).toBe(false);
    expect(logoutSchema.safeParse({ refreshToken: 'rt' }).success).toBe(true);
  });
});

describe('token payload schemas', () => {
  it('access token payload requires sub/jti/role/iat/exp', () => {
    expect(
      accessTokenPayloadSchema.safeParse({
        sub: 'u1',
        jti: 'j1',
        role: 'USER',
        iat: 1,
        exp: 2,
      }).success,
    ).toBe(true);
    expect(accessTokenPayloadSchema.safeParse({ sub: 'u1' }).success).toBe(
      false,
    );
  });

  it('refresh token payload requires family and nonce', () => {
    expect(
      refreshTokenPayloadSchema.safeParse({
        sub: 'u1',
        jti: 'j1',
        family: 'f1',
        nonce: 'n1',
        iat: 1,
        exp: 2,
      }).success,
    ).toBe(true);
    expect(
      refreshTokenPayloadSchema.safeParse({
        sub: 'u1',
        jti: 'j1',
        iat: 1,
        exp: 2,
      }).success,
    ).toBe(false);
  });
});

describe('userSchema / tokensSchema / authResponseSchema', () => {
  const user = {
    id: '123e4567-e89b-12d3-a456-426614174000',
    email: 'a@b.com',
    name: null,
    role: 'USER',
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it('validates a user', () => {
    expect(userSchema.safeParse(user).success).toBe(true);
    expect(userSchema.safeParse({ ...user, id: 'not-uuid' }).success).toBe(
      false,
    );
  });

  it('validates tokens and auth response', () => {
    expect(
      tokensSchema.safeParse({ accessToken: 'a', refreshToken: 'r' }).success,
    ).toBe(true);
    expect(
      authResponseSchema.safeParse({
        user,
        tokens: { accessToken: 'a', refreshToken: 'r' },
      }).success,
    ).toBe(true);
    // snake_case must NOT validate — guards the contract regression we fixed
    expect(
      authResponseSchema.safeParse({
        user,
        access_token: 'a',
        refresh_token: 'r',
      }).success,
    ).toBe(false);
  });
});

describe('rbacMatrix', () => {
  it('exposes public auth endpoints', () => {
    expect(rbacMatrix.public).toContain('/auth/register');
    expect(rbacMatrix.public).toContain('/auth/login');
    expect(rbacMatrix.public).toContain('/auth/refresh');
  });
});
