import { test, expect } from '@playwright/test';
import { LANGS, PAGES, ALL_PAGES, content, url } from './helpers.mjs';

const pagePath = (lang, p) => (p === '404' ? `/${lang}/404.html` : url(lang, p));

test.describe('Accessibility', () => {
  for (const lang of LANGS) {
    test(`TC-19 [AC-12, NFR-03] first Tab stop is the skip link and it jumps to main on every page (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      for (const p of ALL_PAGES) {
        await page.goto(pagePath(lang, p));
        await page.keyboard.press('Tab');
        const first = await page.evaluate(() => ({ cls: document.activeElement.className, href: document.activeElement.getAttribute('href') }));
        expect(first, `${lang}/${p}`).toEqual({ cls: 'skip-link', href: '#main' });
        await expect(page.locator('.skip-link')).toHaveText(content[lang].ui.skip_link);
        // the link slides in over 150 ms, so wait until its position settles
        await expect
          .poll(async () => (await page.locator('.skip-link').boundingBox()).y, { message: 'skip link is on screen when focused' })
          .toBeGreaterThanOrEqual(0);
        await page.keyboard.press('Enter');
        await expect(page).toHaveURL(/#main$/);
        await expect(page.locator('main')).toBeFocused();
      }
    });

    test(`TC-20 [AC-12, NFR-03] every focusable element is reachable by Tab and shows a visible focus indicator (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      for (const p of ['index', 'projects', 'contact']) {
        await page.goto(url(lang, p));
        const expected = await page.evaluate(() =>
          [...document.querySelectorAll('a[href], button, input, textarea, select')].filter(
            (el) => el.getAttribute('tabindex') !== '-1' && el.type !== 'hidden' && el.getClientRects().length > 0,
          ).length,
        );
        const seen = new Set();
        for (let i = 0; i < expected; i++) {
          await page.keyboard.press('Tab');
          const info = await page.evaluate(() => {
            const el = document.activeElement;
            const s = getComputedStyle(el);
            return { id: [...document.querySelectorAll('*')].indexOf(el), style: s.outlineStyle, width: parseFloat(s.outlineWidth), tag: el.tagName };
          });
          seen.add(info.id);
          expect(info.style, `${lang}/${p} stop ${i + 1} (${info.tag}) outline`).not.toBe('none');
          expect(info.width, `${lang}/${p} stop ${i + 1} outline width`).toBeGreaterThanOrEqual(2);
        }
        expect(seen.size, `${lang}/${p}: distinct focus stops`).toBe(expected);
      }
    });
  }

  test('TC-21 [AC-13] every image has alt text (the site currently has no images, so the rule holds vacuously)', async ({ page }) => {
    let images = 0;
    for (const lang of LANGS) {
      for (const p of ALL_PAGES) {
        await page.goto(pagePath(lang, p));
        const imgs = await page.locator('img').evaluateAll((els) => els.map((e) => e.getAttribute('alt')));
        images += imgs.length;
        for (const alt of imgs) expect(alt).not.toBeNull();
        expect(await page.locator('svg:not([aria-hidden="true"])').count(), 'inline SVG must be hidden or labelled').toBe(0);
      }
    }
    test.info().annotations.push({ type: 'note', description: `images found: ${images}` });
  });

  for (const scheme of ['light', 'dark']) {
    test(`TC-22 [NFR-03] text contrast is at least 4.5:1 on every page (${scheme} mode)`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      for (const p of ALL_PAGES) {
        await page.goto(pagePath('en', p));
        if (p === 'contact') await page.locator('form.contact-form button[type="submit"]').click(); // show error colours
        const failures = await page.evaluate(() => {
          const parse = (c) => c.match(/[\d.]+/g).map(Number);
          const lum = ([r, g, b]) => {
            const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
            return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
          };
          const bgOf = (el) => {
            for (let n = el; n; n = n.parentElement) {
              const c = parse(getComputedStyle(n).backgroundColor);
              if (c.length < 4 || c[3] > 0) return c;
            }
            return [255, 255, 255, 1];
          };
          const out = [];
          let checked = 0;
          const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
          for (let t = walker.nextNode(); t; t = walker.nextNode()) {
            if (!t.nodeValue.trim()) continue;
            const el = t.parentElement;
            const s = getComputedStyle(el);
            if (s.display === 'none' || s.visibility === 'hidden' || !el.getClientRects().length) continue;
            if (el.closest('.visually-hidden, .hp, [hidden]')) continue;
            checked++;
            const fg = parse(s.color);
            const bg = bgOf(el);
            const [l1, l2] = [lum(fg), lum(bg)].sort((a, b) => b - a);
            const ratio = (l1 + 0.05) / (l2 + 0.05);
            if (ratio < 4.5) out.push(`${el.tagName}.${el.className} "${t.nodeValue.trim().slice(0, 30)}" ${ratio.toFixed(2)}`);
          }
          return { out, checked };
        });
        expect(failures.checked, `${scheme}/${p}: text nodes inspected`).toBeGreaterThan(3);
        expect(failures.out, `${scheme}/${p}`).toEqual([]);
      }
    });
  }

  test('TC-23 [FR-12] animations are subtle and disabled with prefers-reduced-motion', async ({ page }) => {
    const dur = () => page.locator('.button').first().evaluate((el) => getComputedStyle(el).transitionDuration);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.goto('/en/');
    const normal = parseFloat(await dur());
    expect(normal).toBeGreaterThan(0);
    expect(normal).toBeLessThanOrEqual(0.3);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(parseFloat(await dur())).toBe(0);
  });

  test('TC-24 [NFR-05, NFR-10] no console errors, failed requests or CSP violations on any page', async ({ page }) => {
    const problems = [];
    page.on('console', (m) => m.type() === 'error' && problems.push(`console: ${m.text()}`));
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('response', (r) => r.status() >= 400 && !r.url().endsWith('/404.html') && !/\/missing/.test(r.url()) && problems.push(`HTTP ${r.status()}: ${r.url()}`));
    await page.addInitScript(() => document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`)));
    const res = await page.goto('/en/');
    expect(res.headers()['content-security-policy'], 'CSP header is served').toContain("default-src 'none'");
    for (const lang of LANGS) for (const p of PAGES) await page.goto(url(lang, p));
    await page.goto('/');
    await page.waitForURL(/\/(kk|ru|en)\/$/);
    expect(problems).toEqual([]);
  });
});
