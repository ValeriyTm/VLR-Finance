import { describe, it, expect } from 'vitest';
import {
  decodeTokenExpiry,
  isTokenExpired,
  getBearerToken,
} from '../desktop';

function makeJwt(exp?: number): string {
  const payload = Buffer.from(JSON.stringify({ exp, sub: 'u1' })).toString(
    'base64url',
  );
  return `header.${payload}.sig`;
}

describe('decodeTokenExpiry', () => {
  it('returns exp claim', () => {
    expect(decodeTokenExpiry(makeJwt(2000000000))).toBe(2000000000);
  });
  it('returns null for malformed token', () => {
    expect(decodeTokenExpiry('not-a-jwt')).toBeNull();
  });
});

describe('isTokenExpired', () => {
  it('expired token returns true', () => {
    expect(isTokenExpired(makeJwt(1000))).toBe(true);
  });
  it('future token returns false', () => {
    expect(isTokenExpired(makeJwt(2000000000))).toBe(false);
  });
  it('missing token returns true', () => {
    expect(isTokenExpired(null)).toBe(true);
    expect(isTokenExpired(undefined)).toBe(true);
  });
});

describe('getBearerToken', () => {
  it('extracts token from header', () => {
    const req = new Request('http://x', {
      headers: { authorization: 'Bearer abc123' },
    });
    expect(getBearerToken(req)).toBe('abc123');
  });
  it('returns null without header', () => {
    expect(getBearerToken(new Request('http://x'))).toBeNull();
  });
});
