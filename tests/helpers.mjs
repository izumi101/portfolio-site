import { readFileSync } from 'node:fs';

export const LANGS = ['kk', 'ru', 'en'];
export const PAGES = ['index', 'education', 'learning', 'projects', 'about', 'plans', 'contact'];
export const ALL_PAGES = [...PAGES, '404'];

export const content = Object.fromEntries(
  LANGS.map((l) => [l, JSON.parse(readFileSync(new URL(`../content/${l}.json`, import.meta.url), 'utf8'))]),
);

export const url = (lang, page) => (page === 'index' ? `/${lang}/` : `/${lang}/${page}.html`);
export const API = '**/api/contact.php';

/** Fill the contact form with valid data. */
export async function fillValid(page) {
  await page.locator('#f-name').fill('Test Visitor');
  await page.locator('#f-email').fill('visitor@example.com');
  await page.locator('#f-message').fill('Hello, this is a test message.');
}

export const submit = (page) => page.locator('form.contact-form button[type="submit"]').click();
