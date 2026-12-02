import { test, expect } from '@playwright/test';
import { LANGS, PAGES, ALL_PAGES, content, url } from './helpers.mjs';

const KK_LETTERS = 'әғқңөұүһіӘҒҚҢӨҰҮҺІ'.split('');

test.describe('Content and internationalization', () => {
  test('TC-06 [AC-04] Kazakh pages contain no English or Russian UI text or placeholders', async ({ page }) => {
    const english = ['Skip to content', 'Home', 'Education', 'Learning', 'Projects', 'About me', 'Plans', 'Contact', 'Privacy', 'Send'];
    const russian = ['Главная', 'Образование', 'Обучение', 'Проекты', 'Обо мне', 'Планы', 'Контакты', 'Отправить', 'Конфиденциальность'];
    const corpus = [];
    for (const p of ALL_PAGES) {
      await page.goto(p === '404' ? '/kk/404.html' : url('kk', p));
      const text = await page.locator('body').innerText();
      corpus.push(text);
      expect(text, `${p}: TODO marker`).not.toMatch(/TODO/);
      for (const w of english) expect(text, `${p}: English "${w}"`).not.toMatch(new RegExp(`(^|[^\\p{L}])${w}([^\\p{L}]|$)`, 'u'));
      for (const w of russian) expect(text, `${p}: Russian "${w}"`).not.toContain(w);
    }
    const all = corpus.join('\n');
    const missing = 'әғқңөұүі'.split('').filter((c) => !all.includes(c));
    expect(missing, 'Kazakh letters absent from Kazakh pages').toEqual([]);
  });

  const EDU = {
    en: ['Kazakh-British Technical University', 'Information Systems', '3rd year', 'Gymnasium No. 11'],
    ru: ['Казахстанско-Британский технический университет', 'Информационные системы', '3-й курс', 'Гимназия № 11'],
    kk: ['Қазақстан-Британ техникалық университеті', 'Ақпараттық жүйелер', '3-курс', '№11 гимназия'],
  };
  for (const lang of LANGS) {
    test(`TC-07 [AC-05] Education shows university, major, year and school (${lang})`, async ({ page }) => {
      await page.goto(url(lang, 'education'));
      const text = await page.locator('main').innerText();
      for (const s of EDU[lang]) expect(text).toContain(s);
    });

    test(`TC-08 [AC-06] every Learning subject has a description (${lang})`, async ({ page }) => {
      await page.goto(url(lang, 'learning'));
      const items = page.locator('.entries > li');
      await expect(items).toHaveCount(6);
      for (let i = 0; i < 6; i++) {
        const title = (await items.nth(i).locator('h2').innerText()).trim();
        const desc = (await items.nth(i).locator('p').innerText()).trim();
        expect(title).toBe(content[lang].learning.items[i].title);
        expect(desc.length, `description of "${title}"`).toBeGreaterThanOrEqual(10);
      }
    });

    test(`TC-09 [AC-07] projects have description and technologies; external links are only the allowed ones (${lang})`, async ({ page }) => {
      await page.goto(url(lang, 'projects'));
      const items = page.locator('.entries > li');
      await expect(items).toHaveCount(4);
      for (let i = 0; i < 4; i++) {
        await expect(items.nth(i).locator('p').first()).not.toBeEmpty();
        expect(await items.nth(i).locator('.tags li').count(), `project ${i} technologies`).toBeGreaterThan(0);
      }
      const links = await page.locator('main a[href^="http"]').evaluateAll((as) => as.map((a) => ({ href: a.href, rel: a.rel, target: a.target })));
      const allowed = ['https://github.com/izumi101/EventHub', 'https://github.com/HiEventsDev/Hi.Events'];
      expect(links.map((l) => l.href).sort()).toEqual([...allowed].sort());
      for (const l of links) {
        expect(l.rel).toContain('noopener');
        expect(l.target).toBe('_blank');
      }
      await expect(page.locator('main img')).toHaveCount(0);
      await expect(page.locator('main')).toContainText('AGPL-3.0');
    });

    test(`TC-10 [AC-08] Contact has form, GitHub link and privacy statement; no phone, address or e-mail (${lang})`, async ({ page }) => {
      await page.goto(url(lang, 'contact'));
      const c = content[lang].contact;
      await expect(page.getByLabel(c.form.name)).toBeVisible();
      await expect(page.getByLabel(c.form.email)).toBeVisible();
      await expect(page.getByLabel(c.form.message)).toBeVisible();
      await expect(page.locator('main a[href="https://github.com/izumi101"]')).toBeVisible();
      await expect(page.locator('#privacy')).toContainText(c.privacy.text);
      // privacy scan over every page of this language
      for (const p of ALL_PAGES) {
        await page.goto(p === '404' ? `/${lang}/404.html` : url(lang, p));
        const html = await page.content();
        const text = await page.locator('body').innerText();
        expect(html, `${p}: mailto`).not.toMatch(/mailto:/i);
        expect(text, `${p}: e-mail address`).not.toMatch(/[\w.+-]+@[\w-]+\.[\w.]+/);
        expect(text, `${p}: phone-like number`).not.toMatch(/(\+?\d[\s().-]?){9,}/);
      }
    });
  }

  for (const lang of LANGS) {
    test(`TC-11 [FR-09, NFR-09] lang, UTF-8, title, description, single h1, hreflang on every page (${lang})`, async ({ page }) => {
      const titles = new Set();
      for (const p of ALL_PAGES) {
        const path = p === '404' ? `/${lang}/404.html` : url(lang, p);
        const res = await page.goto(path);
        expect(res.headers()['content-type'], `${p} content-type`).toMatch(/charset=utf-8/i);
        await expect(page.locator('html')).toHaveAttribute('lang', lang);
        await expect(page.locator('meta[charset]')).toHaveAttribute('charset', /utf-8/i);
        expect(await page.evaluate(() => document.characterSet)).toBe('UTF-8');
        const meta = content[lang].meta.pages[p];
        await expect(page).toHaveTitle(meta.title);
        await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', meta.description);
        await expect(page.locator('h1')).toHaveCount(1);
        titles.add(meta.title);
        if (p !== '404') {
          const alts = await page.locator('link[rel="alternate"][hreflang]').evaluateAll((ls) => ls.map((l) => [l.hreflang, l.getAttribute('href')]));
          expect(alts.map((a) => a[0]).sort()).toEqual(['en', 'kk', 'ru', 'x-default']);
          for (const [, href] of alts) expect(href, 'hreflang must be absolute').toMatch(/^https?:\/\//);
          await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', `http://127.0.0.1:4173${path}`);
        }
      }
      expect(titles.size, 'page titles are unique').toBe(ALL_PAGES.length);
    });
  }

  for (const rootPage of ['/', '/404.html']) {
    test(`TC-11b [AC-14, NFR-03] root page ${rootPage}: one h1 (site name), three h2 with lang, skip link first (A11Y-01)`, async ({ browser }) => {
      // JavaScript off: the root index otherwise redirects by locale before we can inspect it.
      const ctx = await browser.newContext({ javaScriptEnabled: false });
      const page = await ctx.newPage();
      await page.goto(rootPage);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('h2')).toHaveCount(3);
      const langs = await page.locator('h2').evaluateAll((hs) => hs.map((h) => h.getAttribute('lang')));
      expect(langs).toEqual(LANGS);
      const skip = page.locator('a.skip-link');
      await expect(skip).toHaveAttribute('href', '#main');
      await expect(page.locator('main#main')).toHaveCount(1);
      await page.keyboard.press('Tab');
      await expect(skip).toBeFocused();
      await ctx.close();
    });
  }

  test('TC-12 [NFR-09, AC-04] Kazakh letters render as real glyphs, not missing-glyph boxes', async ({ page }) => {
    await page.goto('/kk/');
    const broken = await page.evaluate((letters) => {
      const family = getComputedStyle(document.body).fontFamily;
      const draw = (ch) => {
        const c = document.createElement('canvas');
        c.width = 40;
        c.height = 40;
        const ctx = c.getContext('2d');
        ctx.font = `24px ${family}`;
        ctx.fillText(ch, 4, 28);
        return Array.from(ctx.getImageData(0, 0, 40, 40).data).join(',');
      };
      const notdef = draw('\u{10FFFF}');
      return letters.filter((ch) => draw(ch) === notdef);
    }, KK_LETTERS);
    expect(broken).toEqual([]);
  });
});
