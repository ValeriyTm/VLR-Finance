import { proxyToAuth } from '../../../../../lib/bff/desktop';

export async function POST(request: Request) {
  const body = await request.text();
  return proxyToAuth('/api/v1/auth/register', {
    method: 'POST',
    body,
  });
}
