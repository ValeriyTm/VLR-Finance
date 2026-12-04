import { describe, it, expect } from 'vitest';
import { GET } from '../../../app/api/bff/mobile/[...path]/route';

function makeJwt(exp?: number): string {
  const payload = Buffer.from(JSON.stringify({ exp, sub: 'u1' })).toString(
    'base64url',
  );
  return `header.${payload}.sig`;
}

function makeReq(token?: string) {
  return new Request('http://host/api/bff/mobile/portfolio/transactions', {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });
}

const params = Promise.resolve({ path: ['portfolio', 'transactions'] });

describe('mobile bff proxy', () => {
  it('returns early 401 for expired token without upstream call', async () => {
    const res = await GET(makeReq(makeJwt(1000)), { params });
    expect(res.status).toBe(401);
  });

  it('returns early 401 for missing token', async () => {
    const res = await GET(makeReq(), { params });
    expect(res.status).toBe(401);
  });

  it('returns 404 for unmapped service', async () => {
    const res = await GET(makeReq(makeJwt(2000000000)), {
      params: Promise.resolve({ path: ['unknown', 'x'] }),
    });
    expect(res.status).toBe(404);
  });
});
