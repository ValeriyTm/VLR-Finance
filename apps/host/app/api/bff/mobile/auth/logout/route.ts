import { proxyToAuth, getBearerToken } from '../../../../../lib/bff/desktop';

export async function POST(request: Request) {
  const token = getBearerToken(request);
  const body = await request.text();
  return proxyToAuth('/api/v1/auth/logout', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    body,
  });
}
