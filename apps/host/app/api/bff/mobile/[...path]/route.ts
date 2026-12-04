import { isTokenExpired, getBearerToken } from '../../../../../lib/bff/desktop';

const SERVICE_MAP: Record<string, string> = {
  portfolio: process.env.PORTFOLIO_SERVICE_URL ?? 'http://localhost:3005',
  terminal: process.env.INGESTOR_SERVICE_URL ?? 'http://localhost:3003',
  ai: process.env.AI_SERVICE_URL ?? 'http://localhost:3007',
  analytics: process.env.ANALYTICS_SERVICE_URL ?? 'http://localhost:3006',
};

async function handler(
  request: Request,
  { params }: { params: Promise<{ path: string[] }> },
) {
  const { path } = await params;
  const serviceKey = path[0];
  const baseUrl = SERVICE_MAP[serviceKey];
  if (!baseUrl) {
    return new Response('Not found', { status: 404 });
  }

  const token = getBearerToken(request);
  if (isTokenExpired(token)) {
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const upstreamPath = `/${path.slice(1).join('/')}`;
  const url = new URL(request.url);
  const target = `${baseUrl}${upstreamPath}${url.search}`;

  const headers = new Headers(request.headers);
  headers.delete('host');
  headers.delete('cookie');
  if (token) headers.set('authorization', `Bearer ${token}`);

  const hasBody = !['GET', 'HEAD'].includes(request.method);
  const upstream = await fetch(target, {
    method: request.method,
    headers,
    body: hasBody ? await request.arrayBuffer() : undefined,
    // @ts-expect-error duplex needed for streaming bodies
    duplex: 'half',
  });

  const responseHeaders = new Headers(upstream.headers);
  responseHeaders.delete('set-cookie');

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers: responseHeaders,
  });
}

export const GET = handler;
export const POST = handler;
export const PUT = handler;
export const PATCH = handler;
export const DELETE = handler;
