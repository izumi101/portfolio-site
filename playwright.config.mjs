import { defineConfig } from '@playwright/test';

// Uses the locally installed Google Chrome (no browser download). Override with PW_CHANNEL="" to use bundled browsers.
const channel = process.env.PW_CHANNEL ?? 'chrome';

export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.mjs',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list'], ['json', { outputFile: 'test-results/results.json' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    ...(channel ? { channel } : {}),
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'SITE_URL=http://127.0.0.1:4173 node scripts/build.mjs && node scripts/serve.mjs',
    url: 'http://127.0.0.1:4173/en/',
    reuseExistingServer: true,
    timeout: 60_000,
  },
});
