// Shared locations for the PHP test harness. Everything lives in the OS temp dir, outside the repository.
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const PHP_PORT = 4174;
export const TMP = join(tmpdir(), 'portfolio-php-test');
export const DOCROOT = join(TMP, 'docroot');
export const API_DIR = join(DOCROOT, 'api');
export const RATE_DIR = join(TMP, 'ratelimit');
export const MAIL_DIR = join(TMP, 'mails'); // the mock sendmail writes one file per mail (atomic under concurrency)
export const FAIL_FLAG = join(TMP, 'mail.fail'); // while this file exists the mock sendmail fails
export const ERROR_LOG = join(TMP, 'php-error.log');
export const SENDMAIL = join(TMP, 'mock-sendmail.sh');
export const ENDPOINT = `http://127.0.0.1:${PHP_PORT}/api/contact.php`;

// Fake SMTP server (tests/php/fake-smtp.mjs). Dummy credentials: not real, never valid anywhere.
export const SMTP_PORT = 4175;
export const SMTP_DIR = join(TMP, 'smtp');
export const SMTP_REJECT_AUTH = join(TMP, 'smtp.reject-auth');
export const SMTP_HANG = join(TMP, 'smtp.hang');
export const SMTP_USER = 'smtp-sender@example.test';
export const SMTP_PASS = 'dummy-smtp-password-not-real';
export const smtpConfig = (over = {}) => {
  const c = { smtp_host: '127.0.0.1', smtp_port: SMTP_PORT, smtp_secure: 'none', smtp_user: SMTP_USER, smtp_pass: SMTP_PASS, ...over };
  return TEST_CONFIG.replace("    'to'", Object.entries(c).map(([k, v]) => `    '${k}' => ${JSON.stringify(v)},\n`).join('') + "    'to'");
};

export const TEST_CONFIG = `<?php
// TEST CONFIG: dummy addresses, written by tests/php/start-php.mjs outside the repository.
return [
    'to' => 'test-recipient@example.test',
    'from' => 'no-reply@example.test',
    'subject' => 'Website contact form (TEST)',
    'salt' => 'test-salt-not-a-secret',
    'rate_dir' => ${JSON.stringify(RATE_DIR)},
];
`;
