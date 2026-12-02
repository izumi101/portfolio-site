import { test, expect } from '@playwright/test';
import { LANGS, PAGES, ALL_PAGES, url } from './helpers.mjs';

const pagePath = (lang, p) => (p === '404' ? `/${lang}/404.html` : url(lang, p));
const noHScroll = (page) => page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));

test.describe('Responsive layout', () => {
  for (const lang of LANGS) {
    test(`TC-16 [AC-11, NFR-01] no horizontal scroll at 320 px on every page (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      for (const p of ALL_PAGES) {
        await page.goto(pagePath(lang, p));
        const { sw, cw } = await noHScroll(page);
        expect(sw, `${lang}/${p} scrollWidth`).toBeLessThanOrEqual(cw);
      }
      // with an error message and every field error visible (widest content on the contact page)
      await page.goto(url(lang, 'contact'));
      await page.locator('form.contact-form button[type="submit"]').click();
      const { sw, cw } = await noHScroll(page);
      expect(sw).toBeLessThanOrEqual(cw);
    });
  }

  test('TC-17 [AC-11] mobile menu works by touch at 320 px and by keyboard', async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true });
    const page = await ctx.newPage();
    await page.goto('/en/');
    const toggle = page.locator('.menu-toggle');
    const navList = page.locator('#site-nav ul');
    await expect(toggle).toBeVisible();
    await expect(navList).toBeHidden();
    expect((await toggle.boundingBox()).height).toBeGreaterThanOrEqual(44);
    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(navList).toBeVisible();
    for (const a of await page.locator('#site-nav a').all()) {
      expect((await a.boundingBox()).height, 'touch target height').toBeGreaterThanOrEqual(24);
    }
    // Escape closes and returns focus to the button
    await page.keyboard.press('Escape');
    await expect(navList).toBeHidden();
    await expect(toggle).toBeFocused();
    // open again and navigate by tapping a link
    await toggle.tap();
    await page.locator('#site-nav a[href="/en/projects.html"]').tap();
    await expect(page).toHaveURL('/en/projects.html');
    await ctx.close();
  });

  for (const width of [768, 1280, 1440]) {
    test(`TC-18 [NFR-01] layout at ${width} px: no horizontal scroll, full nav, centred readable column`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      for (const lang of LANGS) {
        for (const p of PAGES) {
          await page.goto(url(lang, p));
          const { sw, cw } = await noHScroll(page);
          expect(sw, `${lang}/${p}`).toBeLessThanOrEqual(cw);
        }
      }
      await page.goto('/en/');
      await expect(page.locator('.menu-toggle')).toBeHidden();
      await expect(page.locator('#site-nav a')).toHaveCount(7);
      for (const a of await page.locator('#site-nav a').all()) await expect(a).toBeVisible();
      const columns = await page.locator('.cards').evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
      expect(columns).toBe(3);
      const box = await page.locator('main').boundingBox();
      expect(box.width).toBeLessThanOrEqual(680);
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
    });
  }
});
