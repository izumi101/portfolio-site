#!/usr/bin/env node
// Test harness: runs the SHIPPED dist/api/contact.php under `php -S` with
//  - a dummy config.php (outside the repository, in the OS temp dir)
//  - a mock sendmail (php.ini sendmail_path) that only appends to a log file, so no e-mail is ever sent.
// The shipped file is copied byte for byte; nothing is patched. Requires `php` (override with PHP_BIN).
import { spawn } from 'node:child_process';
import { mkdirSync, rmSync, cpSync, writeFileSync, chmodSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { startFakeSmtp } from './fake-smtp.mjs';
import { PHP_PORT, TMP, DOCROOT, API_DIR, RATE_DIR, MAIL_DIR, FAIL_FLAG, ERROR_LOG, SENDMAIL, TEST_CONFIG } from './paths.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const php = process.env.PHP_BIN || 'php';

// The static server (port 4173) is started by Playwright after building dist/; wait until the build is done.
async function waitForBuild() {
  for (let i = 0; i < 120; i++) {
    try {
      if ((await fetch('http://127.0.0.1:4173/api/messages.json')).ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error('dist/api/messages.json not available: the build did not finish');
}

await waitForBuild();
rmSync(TMP, { recursive: true, force: true });
mkdirSync(API_DIR, { recursive: true });
cpSync(join(ROOT, 'dist', 'api'), API_DIR, { recursive: true }); // contact.php + messages.json exactly as built
writeFileSync(join(API_DIR, 'config.php'), TEST_CONFIG);
writeFileSync(
  SENDMAIL,
  `#!/bin/sh\nif [ -f "${FAIL_FLAG}" ]; then cat >/dev/null; exit 1; fi\nmkdir -p "${MAIL_DIR}"\ncat > "${MAIL_DIR}/mail.$$"\nexit 0\n`,
);
chmodSync(SENDMAIL, 0o755);
await startFakeSmtp(); // loopback only; accepted messages are written to files, never relayed

const child = spawn(
  php,
  [
    '-S', `127.0.0.1:${PHP_PORT}`, '-t', DOCROOT,
    '-d', `sendmail_path=${SENDMAIL} -t -i`,
    '-d', `error_log=${ERROR_LOG}`, '-d', 'log_errors=1',
    '-d', 'display_errors=1', // worst case on purpose: any warning would corrupt the JSON and fail the tests
    '-d', 'error_reporting=E_ALL',
    '-d', 'opcache.enable=0', // tests rewrite config.php between requests; do not serve a cached copy
  ],
  { stdio: 'inherit', env: { ...process.env, PHP_CLI_SERVER_WORKERS: '4' } },
);
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 0));
