import { API_URL, TEST_USER, WEB_ORIGIN, expect, test } from './helpers';

// MEN-76: PKCE login in Keycloak and the protected identity endpoint.
test.describe('Keycloak PKCE login and /api/v1/auth/me', () => {
  test('the access token obtained with PKCE is accepted by /api/v1/auth/me', async ({ request, accessToken }) => {
    const response = await request.get(`${API_URL}/api/v1/auth/me`, {
      headers: { Origin: WEB_ORIGIN, Authorization: `Bearer ${accessToken}` },
    });
    expect(response.status()).toBe(200);
    const me = (await response.json()) as { id: string; username: string; roles: string[] };
    expect(me.username).toBe(TEST_USER);
    expect(me.roles).toContain('STUDENT');
    expect(me.id).toBeTruthy();
  });

  test('/api/v1/auth/me without a token is rejected with 401', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/auth/me`, { headers: { Origin: WEB_ORIGIN } });
    expect(response.status()).toBe(401);
  });

  test('/api/v1/auth/me with an invalid token is rejected with 401', async ({ request }) => {
    const response = await request.get(`${API_URL}/api/v1/auth/me`, {
      headers: { Origin: WEB_ORIGIN, Authorization: 'Bearer not-a-real-token' },
    });
    expect(response.status()).toBe(401);
  });
});
