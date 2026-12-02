import { test, expect } from '@playwright/test';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { checkHtaccess, SECURITY_HEADERS } from '../scripts/htaccess-rules.mjs';
import { LANGS, ALL_PAGES, content, url } from './helpers.mjs';

test.describe('404, no-JS and links', () => {
  test('TC-25 [AC-14, FR-11] unknown URL returns 404 with links to every language home', async ({ page }) => {
    const res = await page.goto('/ru/does-not-exist.html');
    expect(res.status()).toBe(404);
    for (const l of LANGS) await expect(page.locator(`main a[href="/${l}/"]`)).toBeVisible();
    await page.locator('main a[href="/ru/"]').click();
    await expect(page).toHaveURL('/ru/');
  });

  for (const lang of LANGS) {
    test(`TC-25b [AC-14] localized 404 page has heading and link to home (${lang})`, async ({ page }) => {
      await page.goto(`/${lang}/404.html`);
      await expect(page.locator('html')).toHaveAttribute('lang', lang);
      await expect(page.locator('h1')).toHaveText(content[lang]['404'].h1);
      const home = page.locator('main a.button');
      await expect(home).toHaveText(content[lang]['404'].home);
      await expect(home).toHaveAttribute('href', `/${lang}/`);
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    });
  }

  test('TC-26 [NFR-10] without JavaScript the site is readable, navigable and the root offers language links', async ({ browser }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 320, height: 640 } });
    const page = await ctx.newPage();
    await page.goto('/');
    await expect(page, 'no redirect without JS').toHaveURL(/\/$/);
    for (const l of LANGS) await expect(page.locator(`main a[href="/${l}/"]`)).toBeVisible();
    await page.locator('main a[href="/kk/"]').click();
    await expect(page).toHaveURL('/kk/');
    await expect(page.locator('.menu-toggle'), 'menu button must not show without JS').toBeHidden();
    await expect(page.locator('#site-nav ul')).toBeVisible();
    for (const a of await page.locator('#site-nav a').all()) await expect(a).toBeVisible();
    await page.locator('.lang-switch a[data-lang="en"]').click();
    await expect(page).toHaveURL('/en/');
    await page.locator('#site-nav a[href="/en/contact.html"]').click();
    const form = page.locator('form.contact-form');
    await expect(form).toBeVisible();
    await expect(form).toHaveAttribute('method', /post/i);
    await expect(form).toHaveAttribute('action', '/api/contact.php');
    const { sw, cw } = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    expect(sw).toBeLessThanOrEqual(cw);
    await ctx.close();
  });

  test('TC-27 [NFR-10] all internal links, stylesheets and scripts resolve; external links are only the allowed GitHub URLs', async ({ page, request }) => {
    const internal = new Set();
    const external = new Set();
    const collect = async () => {
      const refs = await page.evaluate(() =>
        [...document.querySelectorAll('a[href], link[href], script[src]')].map((e) => e.getAttribute('href') ?? e.getAttribute('src')),
      );
      for (const r of refs) {
        if (r.startsWith('data:')) continue;
        if (r.startsWith('http://127.0.0.1:4173/')) internal.add(r.slice('http://127.0.0.1:4173'.length).split('#')[0]); // own origin (canonical, hreflang)
        else if (/^https?:/.test(r)) external.add(r);
        else if (r.startsWith('#')) expect(await page.locator(r).count(), `fragment ${r}`).toBe(1);
        else internal.add(r.split('#')[0]);
      }
    };
    for (const l of LANGS) {
      for (const p of ALL_PAGES) {
        await page.goto(p === '404' ? `/${l}/404.html` : url(l, p));
        await collect();
      }
    }
    await page.goto('/');
    await collect();
    for (const href of internal) {
      const res = await request.get(href);
      expect(res.status(), href).toBe(200);
    }
    expect([...external].sort()).toEqual(
      ['https://github.com/HiEventsDev/Hi.Events', 'https://github.com/izumi101', 'https://github.com/izumi101/EventHub'].sort(),
    );
    test.info().annotations.push({ type: 'note', description: `${internal.size} internal URLs checked` });
  });

  test('TC-53 [NFR-10] stylesheet and script URLs carry the first 8 hex characters of the sha256 of the file they load', async ({ request }) => {
    // Expected links per page: language pages load the stylesheet, js-flag.js and main.js; the root index the
    // stylesheet and redirect.js; the root 404 page only the stylesheet.
    const pages = [['/', 2], ['/404.html', 1], ...LANGS.flatMap((l) => ALL_PAGES.map((p) => [p === '404' ? `/${l}/404.html` : url(l, p), 3]))];
    const versions = new Map(); // file -> versions used in the HTML
    for (const [path, count] of pages) {
      const html = await (await request.get(path)).text();
      const refs = [...html.matchAll(/<link rel="stylesheet" href="([^"]*)"|<script\b[^>]*\bsrc="([^"]*)"/g)].map((m) => m[1] ?? m[2]);
      expect(refs, `${path}: stylesheet and script links`).toHaveLength(count);
      for (const ref of refs) {
        const m = ref.match(/^(\/(?:css|js)\/[a-z0-9-]+\.(?:css|js))\?v=([0-9a-f]{8})$/);
        expect(m, `${path}: ${ref} must look like /css|js/<file>?v=<8 hex>`).not.toBeNull();
        if (!versions.has(m[1])) versions.set(m[1], new Set());
        versions.get(m[1]).add(m[2]);
      }
    }
    expect([...versions.keys()].sort()).toEqual(['/css/styles.css', '/js/js-flag.js', '/js/main.js', '/js/redirect.js']);
    for (const [file, used] of versions) {
      const res = await request.get(file);
      expect(res.status(), file).toBe(200);
      const hash = createHash('sha256').update(await res.body()).digest('hex').slice(0, 8);
      expect([...used], `${file}: every page uses the version of the file the server returns`).toEqual([hash]);
    }
  });

  test('TC-54 [NFR-10, NFR-05] structural: .htaccess sends Cache-Control: no-cache for .html only and keeps every security header', async ({ request }) => {
    const src = readFileSync(new URL('../src/static/.htaccess', import.meta.url), 'utf8');
    const dist = readFileSync(new URL('../dist/.htaccess', import.meta.url), 'utf8');
    expect(dist, 'dist/.htaccess is the source file, unchanged').toBe(src);
    expect(checkHtaccess(src)).toEqual([]);

    // The check must fail when the rule or a security header is broken.
    const rule = 'Header always set Cache-Control "no-cache"';
    const mutations = {
      'rule removed': src.replace(rule, ''),
      'rule for every file': src.replace('<FilesMatch "\\.html$">', '<FilesMatch ".">'),
      'unset removed': src.replace('Header unset Cache-Control', ''),
      'no IfModule guard': src.replace(/<IfModule mod_headers\.c>\n(\s*<FilesMatch)/, '$1'),
      'CSS/JS no-cache too': src.replace('</IfModule>\n\n# --- Block', '  Header always set Cache-Control "no-cache"\n</IfModule>\n\n# --- Block'),
      'CSP weakened': src.replace("script-src 'self'", "script-src 'self' 'unsafe-inline'"),
      'X-Frame-Options removed': src.replace(/^\s*Header always set X-Frame-Options.*\n/m, ''),
    };
    for (const [name, mutated] of Object.entries(mutations)) {
      expect(mutated, `mutation "${name}" applies`).not.toBe(src);
      expect(checkHtaccess(mutated).length, `mutation "${name}" is detected`).toBeGreaterThan(0);
    }

    // The dev server applies the same rule: HTML (also index.html behind /, /kk/, /ru/, /en/ and the 404 page)
    // is revalidated, versioned CSS/JS are not touched, security headers are on every response.
    for (const path of ['/', ...LANGS.map((l) => `/${l}/`), '/en/projects.html', '/404.html', '/no-such-page']) {
      const res = await request.get(path);
      expect(res.headers()['cache-control'], path).toBe('no-cache');
      expect(res.headers()['content-security-policy'], path).toBe(SECURITY_HEADERS['Content-Security-Policy']);
    }
    for (const path of ['/css/styles.css', '/js/main.js', '/js/js-flag.js', '/js/redirect.js']) {
      const res = await request.get(path);
      expect(res.headers()['cache-control'], path).toBeUndefined();
      expect(res.headers()['x-frame-options'], path).toBe('DENY');
    }
  });

  test('TC-28 [FR-09] sitemap lists every page in every language with alternates; robots.txt points to it (built with SITE_URL)', async ({ request }) => {
    const sitemap = await (await request.get('/sitemap.xml')).text();
    expect((sitemap.match(/<loc>/g) || []).length).toBe(21);
    expect((sitemap.match(/hreflang="/g) || []).length).toBe(63);
    expect(sitemap).not.toContain('404.html');
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toContain('Sitemap: http://127.0.0.1:4173/sitemap.xml');
  });
});
