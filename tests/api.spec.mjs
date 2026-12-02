// Server-side tests of the shipped contact.php, run under `php -S` by tests/php/start-php.mjs.
// No real e-mail is sent: PHP's sendmail_path points to a mock that appends to a log file.
// Skipped automatically when PHP is not installed.
import { test, expect } from '@playwright/test';
import { readFileSync, existsSync, rmSync, writeFileSync, renameSync, readdirSync, utimesSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LANGS, content, url, API, fillValid, submit } from './helpers.mjs';
import { ENDPOINT, API_DIR, RATE_DIR, MAIL_DIR, FAIL_FLAG, ERROR_LOG, TEST_CONFIG, SMTP_DIR, SMTP_REJECT_AUTH, SMTP_HANG, SMTP_USER, SMTP_PASS, smtpConfig } from './php/paths.mjs';

test.describe.configure({ mode: 'serial' });
test.skip(!process.env.PHP_TEST_PORT, 'PHP is not installed: contact.php tests skipped');

const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const valid = (o = {}) => ({ name: 'Test Visitor', email: 'visitor@example.com', message: 'Hello, this is a valid test message.', lang: 'en', website: '', ...o });
const post = (request, fields) => request.post(ENDPOINT, { form: fields });

function reset() {
  rmSync(RATE_DIR, { recursive: true, force: true });
  rmSync(MAIL_DIR, { recursive: true, force: true });
  rmSync(FAIL_FLAG, { force: true });
  rmSync(SMTP_REJECT_AUTH, { force: true });
  rmSync(SMTP_HANG, { force: true });
  if (existsSync(SMTP_DIR)) for (const f of readdirSync(SMTP_DIR)) rmSync(join(SMTP_DIR, f), { force: true });
  if (existsSync(API_DIR) && existsSync(join(API_DIR, 'config.php'))) writeFileSync(join(API_DIR, 'config.php'), TEST_CONFIG); // default: mail() path
}
const useConfig = (text) => writeFileSync(join(API_DIR, 'config.php'), text);
// messages accepted by the fake SMTP server, oldest first, with headers and the decoded body
const smtpMessages = () =>
  existsSync(SMTP_DIR)
    ? readdirSync(SMTP_DIR).sort().map((f) => {
        const m = JSON.parse(readFileSync(join(SMTP_DIR, f), 'utf8'));
        const [head, ...rest] = m.data.split('\r\n\r\n');
        const unfolded = head.replace(/\r\n[ \t]+/g, ' ');
        const raw = rest.join('\r\n\r\n');
        const body = /^Content-Transfer-Encoding: base64/im.test(unfolded) ? Buffer.from(raw.replace(/\s+/g, ''), 'base64').toString('utf8') : raw;
        const subject = ((unfolded.match(/^Subject: (.*)$/m) || [])[1] || '').replace(/=\?UTF-8\?B\?([^?]+)\?=\s*/gi, (_, b) => Buffer.from(b, 'base64').toString('utf8'));
        return { ...m, head: unfolded, body, subject };
      })
    : [];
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

  test('TC-40 [NFR-05] output and injection: nothing is echoed, mail is plain text, a CR/LF name stays on one body line, name and message never reach headers (structural), bad UTF-8 is a 400', async ({ request }) => {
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

    // These assertions can fail: if clean() stopped removing CR/LF, "Bcc: ..." would become its own body line.
    const lines = sent[1].body.split(/\r?\n/);
    expect(lines[0], 'CR/LF in the name is removed, the name stays on one line').toBe('Name: BobBcc: evil@example.testX-Evil: 1');
    expect(lines[1]).toBe('E-mail: visitor@example.com');
    expect(lines[2]).toBe('Language: en');
    expect(lines[3], 'blank line separates the fields from the message').toBe('');

    const bad = await request.post(ENDPOINT, { headers: FORM, data: 'name=%FF%FE&email=visitor%40example.com&message=hello+world+again' });
    expect(bad.status()).toBe(400);
    expect((await json(bad)).errors.name).toBeTruthy();

    const arrays = await request.post(ENDPOINT, { headers: FORM, data: 'name%5B%5D=x&email%5B%5D=y&message%5B%5D=z' });
    expect(arrays.status()).toBe(400);
    await json(arrays);
  });

  test('TC-52 [NFR-05, TEST-01] structural: visitor name and message are only validated and placed in the plain-text body, never in a header, subject or sender', async () => {
    const src = readFileSync(new URL('../src/php/contact.php', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s*(\/\/|#).*$/gm, '');
    const user = /\$(name|message)\b/;
    const allowed = [/^\$(name|message) = clean\(/, /^if \(\$(name|message) === ''\)/, /^\} elseif \(\$(name|message) === ''\)/, /mb_strlen\(\$(name|message)\)/, /^\$body = "Name: \{\$name\}\\nE-mail: \{\$email\}\\nLanguage: \{\$lang\}\\n\\n\{\$message\}\\n";$/];
    const uses = src.split('\n').map((l) => l.trim()).filter((l) => user.test(l));
    expect(uses.length, 'the test must see the code it guards').toBeGreaterThanOrEqual(6);
    for (const l of uses) expect(allowed.some((re) => re.test(l)), `unexpected use of visitor name/message: ${l}`).toBe(true);

    // The helper that talks to SMTP and the mail() header block never receive them by name.
    const smtpFn = src.match(/function send_smtp\([\s\S]*?\n\}\n/);
    expect(smtpFn, 'send_smtp() found').not.toBeNull();
    expect(smtpFn[0]).not.toMatch(user);
    const headerBlock = src.match(/\$headers = \[[\s\S]*?\];/);
    expect(headerBlock, 'mail() header block found').not.toBeNull();
    expect(headerBlock[0]).not.toMatch(user);
    expect(headerBlock[0]).not.toContain('$body');
    // Subject and sender come from the server configuration only.
    expect(src).toMatch(/^\$subjectText = \(string\) \(\$config\['subject'\] \?\? '[^']*'\);$/m);
    expect(src).toMatch(/\$m->setFrom\(\$s\['user'\]/);
    expect(src).toMatch(/\$m->Subject = \$subject;/);
    // The only visitor value that reaches a header is the validated e-mail (Reply-To).
    expect(src).toMatch(/FILTER_VALIDATE_EMAIL/);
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
    // In production page and endpoint share one origin, so the proxy presents the browser's request as same-origin (SEC-02).
    await page.route(API, async (route) => {
      const headers = { ...route.request().headers(), origin: new URL(ENDPOINT).origin, 'sec-fetch-site': 'same-origin' };
      await route.fulfill({ response: await route.fetch({ url: ENDPOINT, headers }) });
    });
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

  test('TC-44 [D-07, FR-10, AC-10] SMTP: a valid message is sent through the SMTP server with the right From, Reply-To, subject and body', async ({ request }) => {
    useConfig(smtpConfig());
    const res = await post(request, valid({ lang: 'kk', name: 'Қасым Ә', message: 'Сынақ хабарлама: ә ғ қ ң ө ұ ү һ і <b>x</b>' }));
    expect(res.status()).toBe(200);
    expect(await json(res)).toEqual({ ok: true, message: content.kk.contact.status.success });
    const sent = smtpMessages();
    expect(sent).toHaveLength(1);
    const m = sent[0];
    expect(m.authUser).toBe(SMTP_USER);
    expect(m.authPass).toBe(SMTP_PASS);
    expect(m.mailFrom, 'envelope sender is the SMTP account').toBe(SMTP_USER);
    expect(m.rcptTo).toEqual(['test-recipient@example.test']);
    expect(m.head).toMatch(new RegExp(`^From: ${SMTP_USER.replace('.', '\\.')}\\s*$`, 'm'));
    expect(m.head).toMatch(/^Reply-To: visitor@example\.com\s*$/m);
    expect(m.head).toMatch(/^To: test-recipient@example\.test\s*$/m);
    expect(m.head).toMatch(/^Content-Type: text\/plain; charset=utf-8/im);
    expect(m.subject).toBe('Website contact form (TEST)');
    expect(m.body).toContain('Name: Қасым Ә');
    expect(m.body).toContain('E-mail: visitor@example.com');
    expect(m.body).toContain('Language: kk');
    expect(m.body).toContain('Сынақ хабарлама: ә ғ қ ң ө ұ ү һ і <b>x</b>');
    expect(mails(), 'the PHP mail() path must not be used when smtp_host is set').toHaveLength(0);
  });

  test('TC-45 [NFR-05] SMTP: header injection is rejected or neutralised, From and recipients cannot be changed by the visitor', async ({ request }) => {
    useConfig(smtpConfig());
    for (const email of ['a@b.com\r\nBcc: evil@example.test', 'a@b.com\nCc: evil@example.test', 'evil@example.test>\r\nBcc: x@y.zz']) {
      const res = await post(request, valid({ email }));
      expect(res.status(), JSON.stringify(email)).toBe(400);
      await json(res);
    }
    expect(smtpMessages(), 'rejected input must not reach the SMTP server').toHaveLength(0);
    const res = await post(request, valid({ name: 'Bob\r\nFrom: ceo@example.test\r\nBcc: evil@example.test', message: 'Hello there, normal message.\r\nBcc: evil2@example.test\r\n\r\nInjected body' }));
    expect(res.status()).toBe(200);
    const [m] = smtpMessages();
    expect(m.rcptTo).toEqual(['test-recipient@example.test']);
    expect(m.mailFrom).toBe(SMTP_USER);
    expect(m.head).not.toMatch(/^(Bcc|Cc|X-Evil):/im);
    expect(m.head.match(/^From:/gim)).toHaveLength(1);
    expect(m.head).toMatch(new RegExp(`^From: ${SMTP_USER.replace('.', '\\.')}\\s*$`, 'm'));
    expect(m.head).not.toContain('ceo@example.test');
    const bodyLines = m.body.split(/\r?\n/);
    expect(bodyLines[0], 'CR/LF in the name is removed before it reaches the body').toBe('Name: BobFrom: ceo@example.testBcc: evil@example.test');
    expect(bodyLines[1]).toBe('E-mail: visitor@example.com');
    expect(bodyLines[2]).toBe('Language: en');
  });

  test('TC-46 [D-07, D-06] SMTP failures return send_failed, keep the visitor quota, and log only a short reason', async ({ request }) => {
    test.setTimeout(60_000);
    const secret = 'Hello, this is a private test message 7f3a.';
    const cases = [
      ['connection refused', () => useConfig(smtpConfig({ smtp_port: 4199 }))],
      ['authentication rejected', () => { useConfig(smtpConfig()); writeFileSync(SMTP_REJECT_AUTH, '1'); }],
      ['TLS required but server is plain (credentials must never be sent in clear)', () => useConfig(smtpConfig({ smtp_secure: 'ssl' }))],
    ];
    for (const [label, arrange] of cases) {
      reset();
      arrange();
      for (let i = 0; i < 4; i++) {
        const res = await post(request, valid({ lang: 'ru', message: secret }));
        expect(res.status(), `${label} #${i + 1}`).toBe(502);
        expect(await json(res)).toMatchObject({ ok: false, code: 'send_failed', message: content.ru.contact.status.error });
      }
      expect(smtpMessages(), label).toHaveLength(0);
      rmSync(SMTP_REJECT_AUTH, { force: true });
      useConfig(smtpConfig());
      for (let i = 0; i < 3; i++) expect((await post(request, valid())).status(), `${label}: quota intact, send ${i + 1}`).toBe(200);
      expect(smtpMessages(), label).toHaveLength(3);
    }
    // server accepts the connection but never answers: the 10 s timeout must end the request with send_failed
    reset();
    useConfig(smtpConfig());
    writeFileSync(SMTP_HANG, '1');
    const t0 = Date.now();
    const res = await post(request, valid({ message: secret }));
    const seconds = (Date.now() - t0) / 1000;
    expect(res.status()).toBe(502);
    expect((await json(res)).code).toBe('send_failed');
    expect(seconds, 'timeout around 10 s').toBeGreaterThan(8);
    expect(seconds).toBeLessThan(25);
    rmSync(SMTP_HANG, { force: true });
    // the plain-text credential check: the TLS case above must not have leaked the login
    const log = existsSync(ERROR_LOG) ? readFileSync(ERROR_LOG, 'utf8') : '';
    expect(log).toContain('smtp send failed');
    expect(log, 'password must never be logged').not.toContain(SMTP_PASS);
    expect(log, 'visitor message must never be logged').not.toContain(secret);
    expect(log, 'visitor e-mail must never be logged').not.toContain('visitor@example.com');
    for (const l of log.split('\n').filter((x) => x.includes('smtp send failed'))) expect(l.length, l).toBeLessThan(260);
  });

  test('TC-47 [D-07, NFR-05] SMTP configuration is validated: unusable settings give a generic 500, plain SMTP only to loopback', async ({ request }) => {
    const bad = [
      ['plain SMTP to a non-loopback host', { smtp_host: 'smtp.mail-provider.example', smtp_secure: 'none' }],
      ['missing secure mode', { smtp_secure: '' }],
      ['missing password', { smtp_pass: '' }],
      ['login that is not an e-mail address', { smtp_user: 'not-an-address' }],
      ['host with illegal characters', { smtp_host: '127.0.0.1;rm -rf' }],
      ['port out of range', { smtp_port: 70000 }],
    ];
    for (const [label, over] of bad) {
      reset();
      useConfig(smtpConfig(over));
      const res = await post(request, valid({ lang: 'en' }));
      expect(res.status(), label).toBe(500);
      expect(await json(res)).toMatchObject({ ok: false, code: 'server', message: content.en.contact.status.error });
    }
    expect(smtpMessages()).toHaveLength(0);
    // without smtp_host the mail() path still works (existing behaviour)
    reset();
    expect((await post(request, valid())).status()).toBe(200);
    expect(mails()).toHaveLength(1);
  });

  test('TC-48 [D-07, ADR-08] the vendored PHPMailer is unmodified and the vendor folder is closed to the web', async () => {
    const dir = new URL('../src/php/vendor/phpmailer/', import.meta.url);
    const sha = async (f) => (await import('node:crypto')).createHash('sha256').update(readFileSync(new URL(f, dir))).digest('hex');
    expect(await sha('src/PHPMailer.php')).toBe('451486c23f7f82e822ddb0667237714d2ce265920c9ed9cf1128b4c5fc46b657');
    expect(await sha('src/SMTP.php')).toBe('db2f51574ce9e004d32432dea93b354644aa0e05bc311e900b1254c77e5ad51d');
    expect(await sha('src/Exception.php')).toBe('22ab858ae438d98f58f41f38ad2191d1b0d59570aebea0463a7948cfae1021b7');
    expect(await sha('LICENSE')).toBe('a1a33180d02960ab1c5de36cf20b1a2f0fe9888d83826ad263da5db52f1b183b');
    const deny = readFileSync(new URL('../.htaccess', dir), 'utf8');
    expect(deny).toContain('Require all denied');
    expect(existsSync(new URL('../../../../dist/api/vendor/.htaccess', dir).pathname), 'deny rule is part of the release').toBe(true);
  });

  test('TC-49 [NFR-05, SEC-02] cross-origin POSTs are refused with a generic localized 403; same-origin and header-less requests still work', async ({ request }) => {
    const own = new URL(ENDPOINT).origin;
    for (const lang of LANGS) {
      const generic = content[lang].contact.status.error;
      const bad = [
        { Origin: 'https://evil.example' },
        { Origin: 'null' },
        { Origin: own.replace(/:\d+$/, ':1') }, // same host, other port
        { Origin: own, 'Sec-Fetch-Site': 'cross-site' },
        { 'Sec-Fetch-Site': 'cross-site' },
      ];
      for (const headers of bad) {
        const res = await request.post(ENDPOINT, { form: valid({ lang }), headers });
        expect(res.status(), JSON.stringify(headers)).toBe(403);
        expect(await json(res)).toEqual({ ok: false, code: 'forbidden', message: generic });
      }
    }
    expect(mails(), 'no mail for refused posts').toHaveLength(0);
    expect(existsSync(RATE_DIR) ? readdirSync(RATE_DIR) : [], 'refused posts use no rate-limit slot').toHaveLength(0);

    // allowed: same origin, same origin with fetch metadata, and no Origin at all
    for (const headers of [{ Origin: own }, { Origin: own, 'Sec-Fetch-Site': 'same-origin' }, {}]) {
      const res = await request.post(ENDPOINT, { form: valid(), headers });
      expect(res.status(), JSON.stringify(headers)).toBe(200);
      expect((await json(res)).ok).toBe(true);
    }
    expect(mails()).toHaveLength(3);
  });

  test('TC-50 [FR-10, NFR-10, A11Y-02] content negotiation: browsers (Accept text/html) get a small localized HTML page, API clients and fetch() get JSON', async ({ request }) => {
    for (const lang of LANGS) {
      const c = content[lang].contact;
      const ok = await request.post(ENDPOINT, { form: valid({ lang }), headers: { Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' } });
      expect(ok.status()).toBe(200);
      expect(ok.headers()['content-type']).toMatch(/^text\/html; charset=utf-8/i);
      expect(ok.headers()['vary']).toMatch(/accept/i);
      const html = await ok.text();
      expect(html).not.toMatch(/Warning|Notice|Deprecated|Fatal|Parse error|Stack trace/i);
      expect(html).toContain(`<html lang="${lang}">`);
      expect(html).toContain(c.status.success);
      expect(html).toContain(`href="/${lang}/contact.html"`);
      expect(html).toContain(c.status.back);
      expect(html, 'CSP-safe: no inline script, style or handlers').not.toMatch(/<script|<style|\sstyle=|\son[a-z]+=/i);
      expect(html).not.toContain('Test Visitor'); // visitor input is never echoed

      const bad = await request.post(ENDPOINT, { form: valid({ lang, name: '' }), headers: { Accept: 'text/html' } });
      expect(bad.status()).toBe(400);
      expect(await bad.text()).toContain(c.validation.name_required);
    }
    // anything that does not ask for HTML keeps the JSON contract
    for (const headers of [{ Accept: 'application/json' }, { Accept: 'text/html, application/json' }, { Accept: '*/*' }, {}]) {
      rmSync(RATE_DIR, { recursive: true, force: true }); // 4 valid posts from one IP would hit the 3-per-hour limit
      const res = await request.post(ENDPOINT, { form: valid(), headers });
      expect(res.status(), JSON.stringify(headers)).toBe(200);
      expect((await json(res)).ok).toBe(true);
    }
    // errors that happen before the language is known are still a page, in English
    const get = await request.get(ENDPOINT, { headers: { Accept: 'text/html' } });
    expect(get.status()).toBe(405);
    expect(await get.text()).toContain('<html lang="en">');
  });

  for (const lang of LANGS) {
    test(`TC-51 [FR-10, NFR-10, A11Y-02] no-JS submit shows a localized result page with a link back to the contact page (${lang})`, async ({ browser }) => {
      const ctx = await browser.newContext({ javaScriptEnabled: false });
      const page = await ctx.newPage();
      const c = content[lang].contact;
      // page is on :4173, PHP on :4174; in production they share one origin (see TC-42)
      await page.route(API, async (route) => {
        const headers = { ...route.request().headers(), origin: new URL(ENDPOINT).origin, 'sec-fetch-site': 'same-origin' };
        await route.fulfill({ response: await route.fetch({ url: ENDPOINT, headers }) });
      });
      await page.goto(url(lang, 'contact'));
      await page.locator('form.contact-form button[type="submit"]').click(); // empty form: server-side validation page
      await expect(page).toHaveURL(/\/api\/contact\.php$/);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('h1')).toHaveText(content[lang].contact.h1);
      await expect(page.locator('.form-status')).toContainText(c.validation.name_required);
      await expect(page.locator('.form-status')).toContainText(c.validation.email_required);
      expect(mails()).toHaveLength(0);
      await page.getByRole('link', { name: c.status.back }).click();
      await expect(page).toHaveURL(url(lang, 'contact'));

      await fillValid(page);
      await submit(page);
      await expect(page.locator('.form-status')).toHaveText(c.status.success);
      expect(mails()).toHaveLength(1);
      await page.getByRole('link', { name: c.status.back }).click();
      await expect(page).toHaveURL(url(lang, 'contact'));
      await ctx.close();
    });
  }

  test('TC-43 [NFR-05] no PHP warnings, notices or fatal errors were logged during the whole run', async () => {
    const log = existsSync(ERROR_LOG) ? readFileSync(ERROR_LOG, 'utf8') : '';
    const unexpected = log
      .split('\n')
      .filter(Boolean)
      .filter((l) => !/contact\.php: (config\.php missing or invalid|mail\(\) failed|smtp send failed: .*)/.test(l) && !/Development Server|Accepted|Closing/.test(l));
    expect(unexpected).toEqual([]);
    // Proof that the earlier tests of this serial file ran and wrote to this log (otherwise the check above is vacuous).
    expect(log.match(/contact\.php: smtp send failed: /g)?.length ?? 0, 'run the whole file, not TC-43 alone').toBeGreaterThanOrEqual(2);
    expect(log).toContain('contact.php: config.php missing or invalid');
    expect(log).not.toContain(SMTP_PASS);
  });
});
