import { test, expect } from '@playwright/test';
import { LANGS, ALL_PAGES, url } from './helpers.mjs';

// TC-55 [NFR-03]: worst-case contrast of text over the glow, the star pattern, the gradient sections and the starfield canvas.
// axe-core cannot measure these areas ("needs review"), and TC-22 ignores gradients and alpha, so this test measures pixels:
// every text element inside .hero, .page-header and .section--alt gets its text made transparent, the page is
// screenshotted, and the real text colour is compared with EVERY distinct pixel of the element's box (inset 3 px so the
// element's own border is not counted). Normal text needs 4.5:1, large text 3:1. Math.sin is forced to 1 so every star is
// drawn at its maximum alpha.
const REGIONS = '.hero, .page-header, .section--alt';
const pagePath = (lang, p) => (p === '404' ? `/${lang}/404.html` : url(lang, p));

async function collect(page) {
  return page.evaluate((regions) => {
    const parse = (c) => c.match(/[\d.]+/g).map(Number);
    const items = [];
    for (const el of document.querySelectorAll(`:is(${regions}) *`)) {
      if (!el.matches('h1, h2, h3, p, a, li, span, dt, dd, label, button, strong, small')) continue;
      if (!Array.from(el.childNodes).some((n) => n.nodeType === 3 && n.nodeValue.trim())) continue;
      if (el.closest('.visually-hidden')) continue;
      const s = getComputedStyle(el);
      const r = el.getBoundingClientRect();
      if (s.display === 'none' || s.visibility === 'hidden' || r.width < 8 || r.height < 8) continue;
      const size = parseFloat(s.fontSize);
      const bold = parseInt(s.fontWeight, 10) >= 700;
      items.push({
        label: `${el.tagName.toLowerCase()}.${el.className} "${el.textContent.trim().slice(0, 24)}"`,
        x: r.left + scrollX, y: r.top + scrollY, w: r.width, h: r.height,
        color: parse(s.color).slice(0, 3), large: size >= 24 || (size >= 18.66 && bold),
      });
    }
    // hide every piece of text (and the icons that follow currentColor) so only the background layers remain
    for (const el of document.querySelectorAll('body *')) {
      el.style.setProperty('color', 'transparent', 'important');
      el.style.setProperty('-webkit-text-fill-color', 'transparent', 'important');
      el.style.setProperty('text-decoration-color', 'transparent', 'important');
    }
    return items;
  }, REGIONS);
}

// Decoding happens on a blank page: the site's CSP does not apply there.
async function worstCase(aux, png, items) {
  return aux.evaluate(async ({ b64, items }) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0);
    const lin = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = (r, g, b) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    return items.map((it) => {
      const x = Math.max(0, Math.floor(it.x + 3));
      const y = Math.max(0, Math.floor(it.y + 3));
      const w = Math.max(1, Math.min(img.width - x, Math.floor(it.w - 6)));
      const h = Math.max(1, Math.min(img.height - y, Math.floor(it.h - 6)));
      const d = ctx.getImageData(x, y, w, h).data;
      const lt = lum(...it.color);
      const seen = new Set();
      let worst = Infinity;
      let px = null;
      for (let i = 0; i < d.length; i += 4) {
        const key = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2];
        if (seen.has(key)) continue;
        seen.add(key);
        const lp = lum(d[i], d[i + 1], d[i + 2]);
        const ratio = (Math.max(lt, lp) + 0.05) / (Math.min(lt, lp) + 0.05);
        if (ratio < worst) { worst = ratio; px = [d[i], d[i + 1], d[i + 2]]; }
      }
      return { label: it.label, ratio: worst, need: it.large ? 3 : 4.5, px, color: it.color };
    });
  }, { b64: png.toString('base64'), items });
}

for (const lang of LANGS) {
  for (const scheme of ['dark', 'light']) {
    for (const width of [1440, 390]) {
      test(`TC-55 [NFR-03] worst-case text contrast over glow, stars and gradients (${lang}, ${scheme}, ${width} px)`, async ({ page, context }) => {
        test.setTimeout(120_000);
        const aux = await context.newPage();
        await aux.goto('about:blank');
        await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
        await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'no-preference' });
        await page.addInitScript(() => { Math.sin = () => 1; });
        let inspected = 0;
        const failures = [];
        for (const p of ALL_PAGES) {
          await page.goto(pagePath(lang, p));
          await page.waitForFunction(() => !document.querySelector('canvas.starfield') || document.querySelector('.has-starfield'));
          await page.waitForTimeout(700);
          const items = await collect(page);
          inspected += items.length;
          expect(items.length, `${lang}/${p}: text elements found in the decorated areas`).toBeGreaterThan(0);
          // two samples a second apart: the stars drift
          for (let sample = 0; sample < 2; sample++) {
            const png = await page.screenshot({ fullPage: true });
            for (const r of await worstCase(aux, png, items)) {
              if (r.ratio < r.need) failures.push(`${p} ${r.label}: ${r.ratio.toFixed(2)} < ${r.need} (text ${r.color}, pixel ${r.px})`);
            }
            if (sample === 0) await page.waitForTimeout(1000);
          }
        }
        test.info().annotations.push({ type: 'note', description: `${inspected} text elements measured` });
        expect(inspected, 'text elements found in the decorated areas').toBeGreaterThan(0);
        expect(failures).toEqual([]);
      });
    }
  }
}
