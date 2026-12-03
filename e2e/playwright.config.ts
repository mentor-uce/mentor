import { defineConfig } from '@playwright/test';

// The stack is started by docker-compose.ci.yml (see .github/workflows/fullstack-integration.yml),
// so there is no webServer block here: the tests only talk to the ports published on localhost.
export default defineConfig({
  testDir: './tests',
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { outputFolder: 'playwright-report', open: 'never' }]],
  outputDir: 'test-results',
  use: {
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
});
