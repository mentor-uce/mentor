import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

// Run only against an explicitly launched installed app and synthetic local services.
const cdp = new URL(process.env.MENTOR_DESKTOP_CDP_URL || 'http://127.0.0.1:9226');
const api = new URL(process.env.MENTOR_DESKTOP_API_URL || 'http://localhost:8080/api/v1');
const identity = new URL(process.env.MENTOR_DESKTOP_IDENTITY_URL || 'http://localhost:8081');
for (const url of [cdp, api, identity]) {
  assert.equal(url.protocol, 'http:');
  assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Acceptance services must be loopback');
  assert(!url.username && !url.password && !url.search && !url.hash);
}
assert(process.env.MENTOR_DESKTOP_TEST_PASSWORD, 'Set the disposable local student test password; never use a personal account');
const output = resolve(process.env.MENTOR_DESKTOP_EVIDENCE_DIR || '.desktop-evidence/release');
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP(cdp.href, { timeout: 15000 });
let stage = 'installed application startup';
try {
  const page = browser.contexts().flatMap(c => c.pages()).find(p => p.url().startsWith('http://tauri.localhost/'));
  assert(page, 'The installed Mentor application must already be running');
  page.setDefaultTimeout(20000);
  const documentResponse = await page.reload();
  const csp = documentResponse?.headers()['content-security-policy'];
  assert(csp?.includes('connect-src'), 'The installed release must enforce CSP');
  assert(!csp.includes("'unsafe-eval'"));
  await page.waitForFunction(() => typeof window.__TAURI_INTERNALS__?.invoke === 'function');
  await page.getByRole('button', { name: 'Iniciar sesión con cuenta UCE', exact: true }).waitFor();
  const anonymous = await page.evaluate(async (base) => {
    const hello = await fetch(`${base}/hello`);
    const protectedResponse = await fetch(`${base}/auth/me`);
    return { hello: hello.status, body: await hello.json(), anonymous: protectedResponse.status };
  }, api.href.replace(/\/+$/, ''));
  assert.equal(anonymous.hello, 200);
  assert.deepEqual(anonymous.body, { message: 'Mentor backend is running' });
  assert.equal(anonymous.anonymous, 401);

  stage = 'synthetic Keycloak PKCE login';
  const [tokenResult, actualHello] = await Promise.all([
    page.waitForResponse(r => new URL(r.url()).origin === identity.origin && r.url().includes('/protocol/openid-connect/token') && r.request().method() === 'POST'),
    page.waitForResponse(r => r.url() === `${api.href.replace(/\/+$/, '')}/hello`),
    (async () => {
      await page.getByRole('button', { name: 'Iniciar sesión con cuenta UCE', exact: true }).click();
      await page.waitForURL(url => url.origin === identity.origin && url.pathname.endsWith('/protocol/openid-connect/auth'));
      const authUrl = new URL(page.url());
      assert.equal(authUrl.searchParams.get('code_challenge_method'), 'S256');
      assert.equal(new URL(authUrl.searchParams.get('redirect_uri')).origin, 'http://tauri.localhost');
      await page.locator('#username').fill(process.env.MENTOR_DESKTOP_TEST_USERNAME || 'student.local');
      await page.locator('#password').fill(process.env.MENTOR_DESKTOP_TEST_PASSWORD);
      await page.locator('#kc-login').click();
      await page.waitForURL(url => url.origin === 'http://tauri.localhost' && url.pathname === '/dashboard');
      await page.getByRole('heading', { name: 'Bienvenido a Mentor' }).waitFor();
    })(),
  ]);
  assert.equal(tokenResult.status(), 200);
  const { access_token: token } = await tokenResult.json();
  assert.equal(actualHello.status(), 200);
  assert.equal(actualHello.headers()['access-control-allow-origin'], 'http://tauri.localhost');
  stage = 'protected API and Socket.IO';
  const authenticated = await page.evaluate(async ({ base, accessToken }) => {
    const response = await fetch(`${base}/auth/me`, { headers: { Authorization: `Bearer ${accessToken}` } });
    return { status: response.status, roles: (await response.json()).roles };
  }, { base: api.href.replace(/\/+$/, ''), accessToken: token });
  assert.equal(authenticated.status, 200);
  assert(authenticated.roles.includes('STUDENT'));
  await page.getByRole('button', { name: 'Probar ping-pong', exact: true }).click();
  await page.getByText('Prueba ping-pong exitosa', { exact: true }).waitFor();
  stage = 'enforced CSP network probe';
  const blockedByCsp = await page.evaluate(async () => {
    const probe = 'https://unapproved.example.invalid/probe';
    let listener;
    let timer;
    const violation = new Promise(resolve => {
      listener = event => {
        if (event.effectiveDirective === 'connect-src' && event.disposition === 'enforce' && [probe, new URL(probe).origin].includes(event.blockedURI)) resolve('connect-src');
      };
      document.addEventListener('securitypolicyviolation', listener);
      timer = setTimeout(() => resolve('missing'), 3000);
    });
    try {
      await fetch(probe).catch(() => {});
      return await violation;
    } finally {
      document.removeEventListener('securitypolicyviolation', listener);
      clearTimeout(timer);
    }
  });
  assert.equal(blockedByCsp, 'connect-src');
  await page.screenshot({ path: resolve(output, 'installed-desktop.png'), fullPage: true });
  stage = 'native sign-out return';
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).first().click();
  await page.waitForURL(url => url.origin === 'http://tauri.localhost' && url.pathname === '/login');
  await page.getByRole('button', { name: 'Iniciar sesión con cuenta UCE', exact: true }).waitFor();
  await writeFile(resolve(output, 'release-acceptance.json'), JSON.stringify({
    verifiedAt: new Date().toISOString(), runtime: 'Installed Windows Tauri release / WebView2',
    nativeOrigin: 'http://tauri.localhost', cspEnforced: true, unapprovedNetworkBlocked: true,
    helloStatus: 200, anonymousStatus: 401, pkceMethod: 'S256', authenticatedStatus: 200,
    actualSpaHelloVerified: true, actualSpaSocketPingPongVerified: true,
    nativeLogoutReturnVerified: true,
    fixture: 'Disposable local student account; no personal credentials',
  }, null, 2));
  console.log(`Installed release acceptance passed: native SPA, CSP, REST, PKCE and Socket.IO. Evidence: ${output}`);
} catch {
  // Playwright action errors can include fill values and OIDC navigation URLs.
  console.error(`Installed desktop acceptance failed during ${stage}. Credentials and authentication URLs are omitted.`);
  process.exitCode = 1;
} finally { await browser.close(); }
