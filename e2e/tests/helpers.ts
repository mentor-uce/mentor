import { createHash, randomBytes } from 'node:crypto';
import { test as base, expect, type APIRequestContext, type Browser } from '@playwright/test';

// Addresses published by docker-compose.ci.yml. They can be overridden for a local run.
export const API_URL = process.env.E2E_API_URL ?? 'http://localhost:8080';
export const WEB_ORIGIN = process.env.E2E_WEB_ORIGIN ?? 'http://localhost:5173';
export const KEYCLOAK_URL = process.env.E2E_KEYCLOAK_URL ?? 'http://localhost:8081';
export const SOCKET_URL = process.env.E2E_SOCKET_URL ?? 'http://localhost:9092';
export const REALM = process.env.KEYCLOAK_REALM ?? 'mentor';
export const CLIENT_ID = 'mentor-web';

export const TEST_USER = 'student.local';
export const TUTOR_USER = 'tutor.local';
// Throwaway values from scripts/ci/ci.env (the workflow exports them before running the tests).
const TEST_PASSWORD = process.env.MENTOR_TEST_STUDENT_PASSWORD;
const TUTOR_PASSWORD = process.env.MENTOR_TEST_TUTOR_PASSWORD;

const base64Url = (data: Buffer): string => data.toString('base64url');

/**
 * Real Authorization Code + PKCE (S256) login against Keycloak, driven by a browser:
 * the Keycloak form is filled in, the redirect back to the web app is captured, and the
 * code is exchanged for an access token with the code verifier. Returns the access token.
 */
export async function loginWithPkce(
  browser: Browser,
  request: APIRequestContext,
  username: string = TEST_USER,
  password: string | undefined = TEST_PASSWORD,
): Promise<string> {
  if (!password) {
    throw new Error(`No password for ${username}. Run with: set -a; source scripts/ci/ci.env; set +a`);
  }

  const verifier = base64Url(randomBytes(48));
  const challenge = base64Url(createHash('sha256').update(verifier).digest());
  const state = base64Url(randomBytes(12));
  const redirectUri = `${WEB_ORIGIN}/e2e-callback`;

  const authUrl = new URL(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/auth`);
  authUrl.search = new URLSearchParams({
    client_id: CLIENT_ID,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid',
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  }).toString();

  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    // The redirect target is only needed to read the authorization code from its URL.
    let callbackUrl = '';
    await page.route(`${WEB_ORIGIN}/**`, async (route) => {
      const url = route.request().url();
      if (new URL(url).pathname === '/e2e-callback') {
        callbackUrl = url;
        await route.fulfill({ status: 200, contentType: 'text/plain', body: 'callback captured' });
      } else {
        // The Keycloak login theme also loads assets from the web origin: let them through.
        await route.continue();
      }
    });

    // The browser follows the redirect to the callback URL: read the code from the request itself.
    page.on('request', (req) => {
      const url = req.url();
      if (new URL(url).pathname === '/e2e-callback' && url.includes('code=')) {
        callbackUrl = url;
      }
    });

    await page.goto(authUrl.toString());
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
    try {
      await expect.poll(() => callbackUrl, { timeout: 20_000 }).toContain('code=');
    } catch (error) {
      // Show where the login stopped (e.g. an error message or a required action page).
      const pageText = await page.locator('body').innerText().catch(() => '');
      throw new Error(
        `The Keycloak login did not redirect back with a code. Page: ${page.url()}\n` +
          `Page text: ${pageText.slice(0, 600)}\n${String(error)}`,
      );
    }

    const callback = new URL(callbackUrl);
    expect(callback.searchParams.get('state')).toBe(state);
    const code = callback.searchParams.get('code');
    expect(code).toBeTruthy();

    const tokenResponse = await request.post(`${KEYCLOAK_URL}/realms/${REALM}/protocol/openid-connect/token`, {
      form: {
        grant_type: 'authorization_code',
        client_id: CLIENT_ID,
        code: code as string,
        redirect_uri: redirectUri,
        code_verifier: verifier,
      },
    });
    expect(tokenResponse.status()).toBe(200);
    const body = (await tokenResponse.json()) as { access_token?: string };
    expect(body.access_token).toBeTruthy();
    return body.access_token as string;
  } finally {
    await context.close();
  }
}

/** `test` with an `accessToken` fixture: one PKCE login shared by every test of the run. */
export const test = base.extend<object, { accessToken: string; tutorToken: string }>({
  accessToken: [
    async ({ browser, playwright }, use) => {
      const request = await playwright.request.newContext();
      try {
        await use(await loginWithPkce(browser, request));
      } finally {
        await request.dispose();
      }
    },
    { scope: 'worker' },
  ],
  // A second, independent login: the seeded tutor.local user (TUTOR role).
  tutorToken: [
    async ({ browser, playwright }, use) => {
      const request = await playwright.request.newContext();
      try {
        await use(await loginWithPkce(browser, request, TUTOR_USER, TUTOR_PASSWORD));
      } finally {
        await request.dispose();
      }
    },
    { scope: 'worker' },
  ],
});

export { expect };
