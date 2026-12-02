import { defineConfig } from '@playwright/test';
import { spawnSync } from 'node:child_process';

// contact.php tests need a real PHP. Without it they are skipped (never silently "passed").
const hasPhp = spawnSync(process.env.PHP_BIN || 'php', ['-v']).status === 0;
if (hasPhp) process.env.PHP_TEST_PORT = '4174';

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
  webServer: [
    {
      command: 'SITE_URL=http://127.0.0.1:4173 node scripts/build.mjs && node scripts/serve.mjs',
      url: 'http://127.0.0.1:4173/en/',
      reuseExistingServer: true,
      timeout: 60_000,
    },
    ...(hasPhp
      ? [{ command: 'node tests/php/start-php.mjs', port: 4174, reuseExistingServer: false, timeout: 90_000 }]
      : []),
  ],
});
