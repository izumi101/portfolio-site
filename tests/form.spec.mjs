import { test, expect } from '@playwright/test';
import { LANGS, content, url, API, fillValid, submit } from './helpers.mjs';

for (const lang of LANGS) {
  const c = content[lang].contact;

  test.describe(`Contact form (${lang})`, () => {
    test(`TC-13 [AC-09, FR-10] invalid input shows localized errors next to fields and sends nothing (${lang})`, async ({ page }) => {
      let requests = 0;
      await page.route(API, (route) => {
        requests++;
        return route.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true}' });
      });
      await page.goto(url(lang, 'contact'));

      // all empty
      await submit(page);
      await expect(page.locator('#f-name-error')).toHaveText(c.validation.name_required);
      await expect(page.locator('#f-email-error')).toHaveText(c.validation.email_required);
      await expect(page.locator('#f-message-error')).toHaveText(c.validation.message_required);
      await expect(page.locator('#f-name')).toBeFocused();

      // invalid e-mail only
      await fillValid(page);
      await page.locator('#f-email').fill('not-an-email');
      await submit(page);
      await expect(page.locator('#f-email-error')).toHaveText(c.validation.email_invalid);
      await expect(page.locator('#f-email')).toHaveAttribute('aria-invalid', 'true');
      await expect(page.locator('#f-name-error')).toBeHidden();
      await expect(page.locator('#f-email')).toBeFocused();

      // too-short message
      await page.locator('#f-email').fill('visitor@example.com');
      await page.locator('#f-message').fill('short');
      await submit(page);
      await expect(page.locator('#f-message-error')).toHaveText(c.validation.message_short);

      expect(requests, 'no request may be sent while input is invalid').toBe(0);
    });

    test(`TC-14 [AC-10, FR-10] valid input is POSTed and a localized success message appears (${lang})`, async ({ page }) => {
      let body = '';
      let method = '';
      await page.route(API, (route) => {
        method = route.request().method();
        body = route.request().postData() || '';
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, message: c.status.success }) });
      });
      await page.goto(url(lang, 'contact'));
      await fillValid(page);
      await submit(page);
      await expect(page.locator('.form-status')).toHaveText(c.status.success);
      expect(method).toBe('POST');
      expect(body).toContain('name="lang"');
      expect(body).toContain(lang);
      expect(body).toContain('name="website"');
      await expect(page.locator('#f-name')).toHaveValue('');
    });

    test(`TC-15 [FR-10] server and network failures show a localized error with a fallback hint, never an e-mail (${lang})`, async ({ page }) => {
      const failureText = `${c.status.error} ${c.status.fallback}`;
      const cases = [
        ['500 JSON', (r) => r.fulfill({ status: 500, contentType: 'application/json', body: '{"ok":false,"code":"server"}' }), failureText],
        ['502 JSON', (r) => r.fulfill({ status: 502, contentType: 'application/json', body: '{"ok":false,"code":"send_failed"}' }), failureText],
        ['503 HTML', (r) => r.fulfill({ status: 503, contentType: 'text/html', body: '<h1>Unavailable</h1>' }), failureText],
        ['200 but not JSON', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: 'oops' }), failureText],
        ['network error', (r) => r.abort('connectionfailed'), failureText],
        ['429 rate limited', (r) => r.fulfill({ status: 429, contentType: 'application/json', body: '{"ok":false,"code":"rate_limited"}' }), c.status.rate_limited],
      ];
      await page.goto(url(lang, 'contact'));
      for (const [name, handler, expected] of cases) {
        await page.route(API, handler);
        await fillValid(page);
        await submit(page);
        await expect(page.locator('.form-status'), name).toHaveText(expected);
        expect(await page.locator('.form-status').innerText(), name).not.toMatch(/@|mailto/);
        await expect(page.locator('form.contact-form button[type="submit"]'), name).toBeEnabled();
        await page.unroute(API);
      }
      // server-side validation errors are shown next to the fields
      await page.route(API, (r) =>
        r.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ ok: false, code: 'invalid', errors: { email: c.validation.email_invalid } }) }),
      );
      await fillValid(page);
      await submit(page);
      await expect(page.locator('#f-email-error')).toHaveText(c.validation.email_invalid);
      await page.unroute(API);
      // real dev server without PHP answers 503: same graceful behaviour
      await fillValid(page);
      await submit(page);
      await expect(page.locator('.form-status')).toHaveText(failureText);
    });
  });
}
