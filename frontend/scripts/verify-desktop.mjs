import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright-core';

// Connect only to the explicitly enabled, local WebView2 test endpoint.
const cdp = new URL(process.env.MENTOR_DESKTOP_CDP_URL || 'http://127.0.0.1:9225');
const app = new URL(process.env.MENTOR_DESKTOP_APP_URL || 'http://localhost:5173');
const api = new URL(process.env.MENTOR_DESKTOP_API_URL || 'http://localhost:8080/api/v1');
for (const url of [cdp, app, api]) {
  assert(['localhost', '127.0.0.1', '[::1]'].includes(url.hostname), 'Desktop acceptance uses local test services only');
  assert.equal(url.protocol, 'http:', 'Expected the local development HTTP fixture');
  assert(!url.username && !url.password, 'Credentials must not appear in test URLs');
}
const output = resolve(process.env.MENTOR_DESKTOP_EVIDENCE_DIR || '.desktop-evidence');
await mkdir(output, { recursive: true });
const browser = await chromium.connectOverCDP(cdp.href, { timeout: 15000 });
try {
  const pages = browser.contexts().flatMap((context) => context.pages());
  const page = pages.find((candidate) => {
    try { return new URL(candidate.url()).origin === app.origin; } catch { return false; }
  });
  assert(page, 'The running native application must already host the Mentor SPA');
  page.setDefaultTimeout(15000);
  await page.waitForFunction(() => typeof window.__TAURI_INTERNALS__?.invoke === 'function');
  await page.locator('#root').waitFor({ state: 'visible' });
  assert((await page.locator('#root').innerText()).trim().length > 0, 'SPA did not render');
  const helloUrl = `${api.href.replace(/\/+$/, '')}/hello`;
  const responsePromise = page.waitForResponse((response) => response.url() === helloUrl, { timeout: 20000 });
  // Exercise the real SPA adapter inside Tauri's own WebView; no mocked transport.
  const [result, response] = await Promise.all([
    page.evaluate(async () => {
      const { gatewayApiAdapter } = await import('/src/adapters/gatewayApiAdapter.ts');
      return gatewayApiAdapter.checkHello();
    }),
    responsePromise,
  ]);
  assert.equal(response.status(), 200, 'Desktop-to-backend hello request failed');
  const body = await response.json();
  assert.deepEqual(body, { message: 'Mentor backend is running' });
  assert.equal(result.reachable, true);
  assert.equal(result.message, body.message);
  assert.equal(response.headers()['access-control-allow-origin'], app.origin, 'Backend CORS did not accept the native dev origin');
  await page.screenshot({ path: resolve(output, 'native-webview.png'), fullPage: true });
  const evidence = {
    verifiedAt: new Date().toISOString(), nativeRuntime: 'Tauri v2 / Windows WebView2',
    nativeBridgeVerified: true, appUrl: page.url(), requestUrl: helloUrl,
    httpStatus: response.status(), corsOrigin: response.headers()['access-control-allow-origin'],
    body, adapterResult: result,
  };
  await writeFile(resolve(output, 'connectivity.json'), `${JSON.stringify(evidence, null, 2)}\n`);
  console.log('Native Tauri SPA rendered and its real gateway adapter received HTTP 200 with the expected backend contract.');
  console.log(`Evidence saved to ${output}`);
} finally {
  // Disconnect the test connection; leave the application itself running.
  await browser.close();
}
