import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { proxyToAuth } from '../desktop';

describe('proxyToAuth', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock);
    fetchMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('forwards method, body and JSON content type to auth service', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"accessToken":"a","refreshToken":"r"}', {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const res = await proxyToAuth('/api/v1/auth/login', {
      method: 'POST',
      body: '{"email":"a@b.com","password":"x"}',
    });

    expect(res.status).toBe(200);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toContain('/api/v1/auth/login');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"email":"a@b.com","password":"x"}');
    expect(init.headers['Content-Type']).toBe('application/json');
  });

  it('passes through upstream error status and body', async () => {
    fetchMock.mockResolvedValue(
      new Response('{"message":"Invalid credentials"}', {
        status: 401,
        headers: { 'content-type': 'application/json' },
      }),
    );
    const res = await proxyToAuth('/api/v1/auth/login', {
      method: 'POST',
      body: '{}',
    });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ message: 'Invalid credentials' });
  });

  it('forwards Authorization header for logout', async () => {
    fetchMock.mockResolvedValue(new Response('{}', { status: 200 }));
    await proxyToAuth('/api/v1/auth/logout', {
      method: 'POST',
      headers: { Authorization: 'Bearer tok' },
      body: '{"refreshToken":"rt"}',
    });
    const [, init] = fetchMock.mock.calls[0];
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(init.body).toBe('{"refreshToken":"rt"}');
  });
});
