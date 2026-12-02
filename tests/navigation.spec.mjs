import { test, expect } from '@playwright/test';
import { LANGS, PAGES, content, url } from './helpers.mjs';

test.describe('Navigation and language switching', () => {
  for (const lang of LANGS) {
    test(`TC-01 [AC-01] first screen at 360x640 shows name, intro, programme and language selector (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 360, height: 640 });
      await page.goto(url(lang, 'index'));
      const inView = async (loc) => {
        await expect(loc).toBeVisible();
        const box = await loc.boundingBox();
        expect(box.y + box.height, 'bottom edge inside 640px viewport').toBeLessThanOrEqual(640);
      };
      await inView(page.locator('h1'));
      await expect(page.locator('h1')).toHaveText('Ali Nurkadyr');
      await inView(page.locator('.hero .role'));
      await expect(page.locator('.hero .role')).toHaveText(content[lang].home.role);
      await inView(page.locator('.hero .lead'));
      await inView(page.locator('.lang-switch'));
      await expect(page.locator('.lang-switch a')).toHaveCount(3);
    });
  }

  for (const from of LANGS) {
    for (const to of LANGS.filter((l) => l !== from)) {
      test(`TC-02 [AC-02] switching ${from} -> ${to} keeps the same page on all 7 pages`, async ({ page }) => {
        for (const p of PAGES) {
          await page.goto(url(from, p));
          await expect(page.locator('html')).toHaveAttribute('lang', from);
          await page.locator(`.lang-switch a[data-lang="${to}"]`).click();
          await expect(page, `${from}/${p} -> ${to}`).toHaveURL(url(to, p));
          await expect(page.locator('html')).toHaveAttribute('lang', to);
        }
      });
    }
  }

  test('TC-03 [AC-03] chosen language is remembered and used by the root page', async ({ page }) => {
    await page.goto('/en/projects.html');
    await page.locator('.lang-switch a[data-lang="ru"]').click();
    await expect(page).toHaveURL('/ru/projects.html');
    expect(await page.evaluate(() => localStorage.getItem('lang'))).toBe('ru');
    await page.goto('/');
    await expect(page).toHaveURL('/ru/');
    await page.locator('.lang-switch a[data-lang="kk"]').click();
    await page.goto('/');
    await expect(page).toHaveURL('/kk/');
  });

  test('TC-04 [AC-03] root page falls back to browser language, then English; ignores bad stored value', async ({ browser }) => {
    const cases = [['kk-KZ', '/kk/'], ['ru-RU', '/ru/'], ['en-GB', '/en/'], ['fr-FR', '/en/']];
    for (const [locale, expected] of cases) {
      const ctx = await browser.newContext({ locale });
      const page = await ctx.newPage();
      await page.goto('/');
      await expect(page, `locale ${locale}`).toHaveURL(expected);
      await ctx.close();
    }
    const ctx = await browser.newContext({ locale: 'ru-RU' });
    const page = await ctx.newPage();
    await page.addInitScript(() => localStorage.setItem('lang', 'xx'));
    await page.goto('/');
    await expect(page).toHaveURL('/ru/');
    await ctx.close();
  });

  for (const lang of LANGS) {
    test(`TC-05 [NFR-02] every page is one click from home, nav marks the current page (${lang})`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 800 });
      for (const p of PAGES.slice(1)) {
        await page.goto(url(lang, 'index'));
        await page.locator(`.site-nav a[href="${url(lang, p)}"]`).click();
        await expect(page).toHaveURL(url(lang, p));
        await expect(page.locator('h1')).toHaveCount(1);
        await expect(page.locator('.site-nav a[aria-current="page"]')).toHaveCount(1);
        await expect(page.locator('.site-nav a[aria-current="page"]')).toHaveAttribute('href', url(lang, p));
      }
    });
  }
});
