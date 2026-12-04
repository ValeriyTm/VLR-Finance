import { proxyToAuth, getBearerToken } from '../../../../../lib/bff/desktop';

export async function POST(request: Request) {
  const token = getBearerToken(request);
  return proxyToAuth('/api/v1/auth/logout-all', {
    method: 'POST',
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
}
