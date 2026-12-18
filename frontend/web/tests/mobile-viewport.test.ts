import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(testsDir, '..');

it('configures viewport-fit=cover in index.html for mobile WebView safe areas', () => {
  const indexHtml = readFileSync(path.join(webRoot, 'index.html'), 'utf-8');
  expect(indexHtml).toContain('viewport-fit=cover');
});

it('defines safe-area insets and coarse-pointer 44px touch targets in globals.css', () => {
  const globalsCss = readFileSync(
    path.join(webRoot, 'src', 'styles', 'globals.css'),
    'utf-8',
  );
  expect(globalsCss).toContain('safe-area-inset-top');
  expect(globalsCss).toContain('pointer: coarse');
  expect(globalsCss).toContain('min-height: 44px');
});
