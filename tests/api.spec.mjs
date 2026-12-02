// Server-side tests of the shipped contact.php, run under `php -S` by tests/php/start-php.mjs.
// No real e-mail is sent: PHP's sendmail_path points to a mock that appends to a log file.
// Skipped automatically when PHP is not installed.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync, rmSync, writeFileSync, renameSync, readdirSync, utimesSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, content, url, API } from './helpers.mjs';
import { ENDPOINT, API_DIR, RATE_DIR, MAIL_DIR, FAIL_FLAG, ERROR_LOG, TEST_CONFIG } from './php/paths.mjs';

test.describe.configure({ mode: 'serial' });
test.skip(!process.env.PHP_TEST_PORT, 'PHP is not installed: contact.php tests skipped');

const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const valid = (o = {}) => ({ name: 'Test Visitor', email: 'visitor@example.com', message: 'Hello, this is a valid test message.', lang: 'en', website: '', ...o });
const post = (request, fields) => request.post(ENDPOINT, { form: fields });

function reset() {
  rmSync(RATE_DIR, { recursive: true, force: true });
  rmSync(MAIL_DIR, { recursive: true, force: true });
  rmSync(FAIL_FLAG, { force: true });
}
// one file per mail written by the mock sendmail, oldest first
const mails = () =>
  existsSync(MAIL_DIR)
    ? readdirSync(MAIL_DIR)
        .map((f) => join(MAIL_DIR, f))
        .sort((a, b) => statSync(a).mtimeMs - statSync(b).mtimeMs)
        .map((f) => readFileSync(f, 'utf8').trim())
    : [];
const parseMail = (raw) => {
  const [head, ...rest] = raw.split(/\r?\n\r?\n/);
  return { head, body: rest.join('\n\n') };
};

/** Response must be clean JSON: no PHP warnings, notices or HTML before or after it. */
async function json(res) {
  const text = await res.text();
  expect(text, 'PHP diagnostics leaked into the response').not.toMatch(/Warning|Notice|Deprecated|Fatal|Parse error|Stack trace/i);
  expect(res.headers()['content-type']).toMatch(/^application\/json; charset=utf-8/i);
  expect(res.headers()['x-content-type-options']).toBe('nosniff');
  return JSON.parse(text);
}

test.beforeEach(() => reset());

test.describe('contact.php (real PHP, mocked sendmail)', () => {
  for (const lang of LANGS) {
    const c = content[lang].contact;

    test(`TC-29 [FR-10, AC-10] valid input is accepted, mail is handed to the mock only, JSON is localized (${lang})`, async ({ request }) => {
      const res = await post(request, valid({ lang }));
      expect(res.status()).toBe(200);
      expect(await json(res)).toEqual({ ok: true, message: c.status.success });
      const sent = mails();
      expect(sent).toHaveLength(1);
      const { head, body } = parseMail(sent[0]);
      expect(head).toMatch(/^To: test-recipient@example\.test\s*$/m);
      expect(head).toMatch(/^Reply-To: visitor@example\.com\s*$/m);
      expect(head).toMatch(/^Subject: =\?UTF-8\?B\?/m);
      expect(head).toMatch(/^Content-Type: text\/plain; charset=UTF-8/m);
      expect(body).toContain('Test Visitor');
      expect(body).toContain('Hello, this is a valid test message.');
    });

    test(`TC-30 [AC-09, FR-10] invalid e-mail is rejected with a localized field error and nothing is sent (${lang})`, async ({ request }) => {
      for (const email of ['not-an-email', 'a@b', 'a b@c.de', '"><script>alert(1)</script>@x.com', 'a@b.com\r\nBcc: evil@example.test']) {
        const res = await post(request, valid({ lang, email }));
        expect(res.status(), email).toBe(400);
        const body = await json(res);
        expect(body.ok).toBe(false);
        expect(body.code).toBe('invalid');
        expect(body.errors.email, email).toBe(c.validation.email_invalid);
        expect(body.errors.name).toBeUndefined();
        expect(body.errors.message).toBeUndefined();
        expect(JSON.stringify(body), 'input must not be echoed').not.toContain('script');
      }
      expect(mails()).toHaveLength(0);
    });

    test(`TC-31 [AC-09, FR-10] empty, whitespace-only and missing fields give localized required errors (${lang})`, async ({ request }) => {
      for (const fields of [{ lang }, { lang, name: '', email: '', message: '' }, { lang, name: '   ', email: ' ', message: '\n\t ' }]) {
        const res = await post(request, fields);
        expect(res.status()).toBe(400);
        const { errors } = await json(res);
        expect(errors).toEqual({ name: c.validation.name_required, email: c.validation.email_required, message: c.validation.message_required });
      }
      expect(mails()).toHaveLength(0);
    });
  }

  test('TC-32 [FR-10] length limits: boundaries accepted, one over rejected, oversized body gets 413', async ({ request }) => {
    const c = content.en.contact;
    const expectOk = async (fields, label) => {
      reset();
      const res = await post(request, valid(fields));
      expect(res.status(), label).toBe(200);
      await json(res);
    };
    await expectOk({ name: 'ә'.repeat(100) }, 'name of exactly 100 multibyte characters');
    await expectOk({ message: 'x'.repeat(2000) }, 'message of exactly 2000');
    await expectOk({ message: 'x'.repeat(10) }, 'message of exactly 10');

    reset();
    let res = await post(request, valid({ name: 'ә'.repeat(101) }));
    expect(res.status()).toBe(400);
    let body = await json(res);
    expect(body.errors.name, 'too-long name needs its own message, not "please enter your name"').toBe(c.validation.name_too_long);

    res = await post(request, valid({ email: `${'a'.repeat(250)}@b.co` }));
    expect(res.status()).toBe(400);
    expect((await json(res)).errors.email).toBe(c.validation.email_invalid);

    res = await post(request, valid({ message: 'x'.repeat(2001) }));
    expect(res.status()).toBe(400);
    expect((await json(res)).errors.message).toBe(c.validation.message_too_long);

    res = await post(request, valid({ message: 'x'.repeat(9) }));
    expect(res.status()).toBe(400);
    expect((await json(res)).errors.message).toBe(c.validation.message_short);

    res = await post(request, valid({ message: 'x'.repeat(25000) }));
    expect(res.status()).toBe(413);
    expect((await json(res)).code).toBe('too_large');
    expect(mails()).toHaveLength(0);
  });

  test('TC-33 [R-07] honeypot: bots get a fake success, no mail is sent and no rate-limit slot is used', async ({ request }) => {
    for (let i = 0; i < 5; i++) {
      const res = await post(request, valid({ website: 'http://spam.example' }));
      expect(res.status()).toBe(200);
      expect((await json(res)).ok).toBe(true);
    }
    // website[] (array) must not raise a PHP warning and must count as a bot
    const arr = await request.post(ENDPOINT, { headers: FORM, data: 'name=A&email=a%40b.co&message=hello+world+again&website%5B%5D=x' });
    expect(arr.status()).toBe(200);
    expect((await json(arr)).ok).toBe(true);
    expect(mails()).toHaveLength(0);
    expect(existsSync(RATE_DIR) ? readdirSync(RATE_DIR).length : 0, 'honeypot must not create rate-limit entries').toBe(0);
    for (let i = 0; i < 3; i++) expect((await post(request, valid())).status()).toBe(200);
  });

  for (const lang of LANGS) {
    test(`TC-34 [R-07] rate limit: 4th valid request within an hour gets 429 and a localized message (${lang})`, async ({ request }) => {
      for (let i = 0; i < 3; i++) expect((await post(request, valid({ lang }))).status(), `request ${i + 1}`).toBe(200);
      const res = await post(request, valid({ lang }));
      expect(res.status()).toBe(429);
      expect(res.headers()['retry-after']).toBe('3600');
      const body = await json(res);
      expect(body).toMatchObject({ ok: false, code: 'rate_limited', message: content[lang].contact.status.rate_limited });
      expect(mails()).toHaveLength(3);
    });
  }

  test('TC-35 [R-07] rate limit details: invalid requests do not count, entries expire after one hour, stores only hashes, is race-safe', async ({ request }) => {
    for (let i = 0; i < 6; i++) expect((await post(request, valid({ email: 'bad' }))).status()).toBe(400);
    for (let i = 0; i < 3; i++) expect((await post(request, valid())).status()).toBe(200);
    expect((await post(request, valid())).status()).toBe(429);

    // only a hash of the IP is stored: no raw IP in file names or contents
    const files = readdirSync(RATE_DIR);
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f).toMatch(/^rl_[0-9a-f]{64}$/);
      expect(readFileSync(join(RATE_DIR, f), 'utf8')).toMatch(/^[0-9\n]+$/);
      expect(f + readFileSync(join(RATE_DIR, f), 'utf8')).not.toContain('127.0.0.1');
    }

    // age everything by two hours: old entries are ignored and stale files are deleted
    const old = Math.floor(Date.now() / 1000) - 7200;
    for (const f of files) {
      writeFileSync(join(RATE_DIR, f), `${old}\n${old}\n${old}`);
      utimesSync(join(RATE_DIR, f), old, old);
    }
    writeFileSync(join(RATE_DIR, 'rl_stale'), String(old));
    utimesSync(join(RATE_DIR, 'rl_stale'), old, old);
    expect((await post(request, valid())).status(), 'allowed again after an hour').toBe(200);
    expect(existsSync(join(RATE_DIR, 'rl_stale')), 'stale entry deleted').toBe(false);

    // concurrency: exactly 3 of 6 simultaneous requests may pass
    reset();
    const statuses = (await Promise.all(Array.from({ length: 6 }, () => post(request, valid())))).map((r) => r.status()).sort();
    expect(statuses).toEqual([200, 200, 200, 429, 429, 429]);
    expect(mails()).toHaveLength(3);
  });

  test('TC-36 [FR-10] a failed send returns 502 with the localized error and does not use up the visitor quota', async ({ request }) => {
    writeFileSync(FAIL_FLAG, '1');
    for (let i = 0; i < 4; i++) {
      const res = await post(request, valid({ lang: 'ru' }));
      expect(res.status()).toBe(502);
      expect(await json(res)).toMatchObject({ ok: false, code: 'send_failed', message: content.ru.contact.status.error });
    }
    rmSync(FAIL_FLAG);
    for (let i = 0; i < 3; i++) expect((await post(request, valid())).status(), 'quota must be intact after failures').toBe(200);
  });

  test('TC-37 [NFR-05] only POST is accepted: other methods get 405 with Allow: POST and no mail', async ({ request }) => {
    for (const method of ['GET', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD']) {
      const res = await request.fetch(ENDPOINT, { method, ...(method === 'GET' || method === 'HEAD' || method === 'OPTIONS' ? {} : { form: valid() }) });
      expect(res.status(), method).toBe(405);
      expect(res.headers()['allow'], method).toBe('POST');
      if (method !== 'HEAD') expect(await json(res)).toEqual({ ok: false, code: 'method_not_allowed' });
    }
    expect(mails()).toHaveLength(0);
  });

  test('TC-38 [NFR-05, ADR-06] missing or invalid config.php gives a generic localized 500 and leaks nothing', async ({ request }) => {
    const cfg = join(API_DIR, 'config.php');
    try {
      renameSync(cfg, `${cfg}.off`);
      for (const lang of LANGS) {
        const res = await post(request, valid({ lang }));
        expect(res.status()).toBe(500);
        const text = JSON.stringify(await json(res));
        expect(JSON.parse(text)).toMatchObject({ ok: false, code: 'server', message: content[lang].contact.status.error });
        expect(text).not.toMatch(/config|\/|\\|tmp|php/i);
      }
      writeFileSync(cfg, TEST_CONFIG.replace('test-recipient@example.test', 'not-an-address'));
      expect((await post(request, valid())).status(), 'invalid destination address').toBe(500);
      writeFileSync(cfg, '<?php return "not an array";');
      expect((await post(request, valid())).status(), 'config that is not an array').toBe(500);
    } finally {
      rmSync(cfg, { force: true });
      renameSync(`${cfg}.off`, cfg);
    }
    expect(mails()).toHaveLength(0);
    const log = existsSync(ERROR_LOG) ? readFileSync(ERROR_LOG, 'utf8') : '';
    expect(log, 'visitor data must not be written to the error log').not.toContain('visitor@example.com');
  });

  test('TC-39 [FR-09] unknown, missing or array lang falls back to English; messages.json missing falls back to built-in English', async ({ request }) => {
    for (const lang of ['xx', '', undefined]) {
      const res = await post(request, { email: 'bad', name: 'A', message: 'hello world again', ...(lang === undefined ? {} : { lang }) });
      expect((await json(res)).errors.email).toBe(content.en.contact.validation.email_invalid);
    }
    const res = await request.post(ENDPOINT, { headers: FORM, data: 'lang%5B%5D=ru&name=A&email=bad&message=hello+world+again' });
    expect((await json(res)).errors.email).toBe(content.en.contact.validation.email_invalid);

    const mj = join(API_DIR, 'messages.json');
    try {
      renameSync(mj, `${mj}.off`);
      const r2 = await post(request, valid({ email: 'bad', lang: 'kk' }));
      expect(r2.status()).toBe(400);
      expect((await json(r2)).errors.email).toBeTruthy();
    } finally {
      renameSync(`${mj}.off`, mj);
    }
  });

  test('TC-40 [NFR-05] output escaping and injection: scripts are never echoed, mail is plain text, headers cannot be injected, bad UTF-8 is a 400', async ({ request }) => {
    const xss = { name: '<script>alert(1)</script>', message: '<img src=x onerror=alert(1)> & " \' </script> ünïcödé ә' };
    const res = await post(request, valid(xss));
    expect(res.status()).toBe(200);
    const text = JSON.stringify(await json(res));
    expect(text).not.toMatch(/<script|<img|onerror/i);

    const injected = await post(request, valid({ name: 'Bob\r\nBcc: evil@example.test\r\nX-Evil: 1', message: 'Hello there, normal message.\r\nBcc: evil2@example.test' }));
    expect(injected.status()).toBe(200);
    const sent = mails().map(parseMail);
    expect(sent).toHaveLength(2);
    for (const m of sent) {
      expect(m.head, 'injected header').not.toMatch(/^(Bcc|X-Evil|Cc):/im);
      expect(m.head).toMatch(/^Content-Type: text\/plain/m);
    }
    expect(sent.some((m) => m.body.includes('<script>alert(1)</script>')), 'plain text mail keeps the raw text; it is never rendered as HTML').toBe(true);

    const bad = await request.post(ENDPOINT, { headers: FORM, data: 'name=%FF%FE&email=visitor%40example.com&message=hello+world+again' });
    expect(bad.status()).toBe(400);
    expect((await json(bad)).errors.name).toBeTruthy();

    const arrays = await request.post(ENDPOINT, { headers: FORM, data: 'name%5B%5D=x&email%5B%5D=y&message%5B%5D=z' });
    expect(arrays.status()).toBe(400);
    await json(arrays);
  });

  test('TC-41 [NFR-05, ADR-06] the shipped file is untouched by the test setup and holds no secrets or mock code', async () => {
    const shipped = readFileSync(new URL('../dist/api/contact.php', import.meta.url));
    const source = readFileSync(new URL('../src/php/contact.php', import.meta.url));
    const served = readFileSync(join(API_DIR, 'contact.php'));
    expect(Buffer.compare(shipped, source)).toBe(0);
    expect(Buffer.compare(served, source)).toBe(0);
    expect(source.toString()).not.toMatch(/sendmail_path|mock|example\.test|test-recipient/i);
    expect(existsSync(new URL('../dist/api/config.php', import.meta.url).pathname)).toBe(false);
    expect(existsSync(new URL('../dist/api/config.php.example', import.meta.url).pathname)).toBe(false);
  });

  test('TC-42 [AC-09, AC-10, FR-10] browser form talks to the real PHP: success, server-side field error, rate limit', async ({ page }) => {
    // the page is on :4173, PHP on :4174: forward the request unchanged (same method, headers and multipart body)
    await page.route(API, async (route) => route.fulfill({ response: await route.fetch({ url: ENDPOINT }) }));
    const c = content.kk.contact;
    await page.goto(url('kk', 'contact'));

    // server-only validation (too-long name passes the client checks)
    // the input has maxlength=100 and fill() respects it, so set the value directly to reach the server-side limit
    await page.locator('#f-name').evaluate((el) => { el.value = 'ә'.repeat(101); });
    await page.locator('#f-email').fill('visitor@example.com');
    await page.locator('#f-message').fill('Hello, this is a valid test message.');
    await page.locator('form.contact-form button[type="submit"]').click();
    await expect(page.locator('#f-name-error')).toHaveText(c.validation.name_too_long);
    expect(mails()).toHaveLength(0);

    for (let i = 0; i < 3; i++) {
      await page.locator('#f-name').fill('Test Visitor');
      await page.locator('form.contact-form button[type="submit"]').click();
      // the submit handler hides the status first, so wait until the new result is visible (not the previous one)
      await expect(page.locator('.form-status')).toBeVisible();
      await expect(page.locator('.form-status')).toHaveText(c.status.success);
      await page.locator('#f-email').fill('visitor@example.com');
      await page.locator('#f-message').fill('Hello, this is a valid test message.');
    }
    expect(mails()).toHaveLength(3);
    await page.locator('#f-name').fill('Test Visitor');
    await page.locator('form.contact-form button[type="submit"]').click();
    await expect(page.locator('.form-status')).toBeVisible();
    await expect(page.locator('.form-status')).toHaveText(c.status.rate_limited);
  });

  test('TC-43 [NFR-05] no PHP warnings, notices or fatal errors were logged during the whole run', async () => {
    const log = existsSync(ERROR_LOG) ? readFileSync(ERROR_LOG, 'utf8') : '';
    const unexpected = log
      .split('\n')
      .filter(Boolean)
      .filter((l) => !/contact\.php: (config\.php missing or invalid|mail\(\) failed)/.test(l) && !/Development Server|Accepted|Closing|Failed to open stream/.test(l));
    expect(unexpected).toEqual([]);
  });
});
