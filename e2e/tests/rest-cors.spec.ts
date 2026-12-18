import { API_URL, WEB_ORIGIN, expect, test } from './helpers';

// MEN-75: REST endpoints answer through the real backend and honour the CORS allow-list.
test.describe('REST and CORS', () => {
  test('GET /api/v1/hello is public and allows the web origin', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/hello`, { headers: { Origin: WEB_ORIGIN } });
    expect(response.status()).toBe(200);
    expect(response.headers()['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });

  test('preflight for /api/v1/hello succeeds for the web origin', async ({ request }) => {
    const response = await request.fetch(`${API_URL}/api/v1/hello`, {
      method: 'OPTIONS',
      headers: { Origin: WEB_ORIGIN, 'Access-Control-Request-Method': 'GET' },
    });
    expect(response.status()).toBe(200);
    expect(response.headers()['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });

  test('an origin outside the allow-list gets no CORS permission', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/hello`, { headers: { Origin: 'https://evil.example' } });
    expect(response.headers()['access-control-allow-origin']).toBeUndefined();
  });

  test('GET /api/v1/payments/status needs a token', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/payments/status`, { headers: { Origin: WEB_ORIGIN } });
    expect(response.status()).toBe(401);
  });

  test('GET /api/v1/payments/status answers 200 with a token and allows the web origin', async ({
    request,
    accessToken,
  }) => {
    const response = await request.get(`${API_URL}/api/v1/payments/status`, {
      headers: { Origin: WEB_ORIGIN, Authorization: `Bearer ${accessToken}` },
    });
    expect(response.status()).toBe(200);
    expect(response.headers()['access-control-allow-origin']).toBe(WEB_ORIGIN);
  });
});
