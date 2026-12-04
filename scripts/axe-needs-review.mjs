#!/usr/bin/env node
// One-off direct axe-core run (same standard as pa11y: WCAG 2 A/AA) over every page in both colour schemes.
// Exit 1 if there is any violation or any needs-review result of a rule other than color-contrast.
// Usage: node scripts/serve.mjs &   then   node scripts/axe-needs-review.mjs [baseUrl]
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const axeSource = readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = process.argv[2] || 'http://127.0.0.1:4173';
const pages = ['', 'education.html', 'learning.html', 'projects.html', 'about.html', 'plans.html', 'contact.html', '404.html'];
const paths = ['/', '/404.html', ...['kk', 'ru', 'en'].flatMap((l) => pages.map((p) => `/${l}/${p}`))];
const browser = await chromium.launch({ channel: process.env.PW_CHANNEL ?? 'chrome' });
let violations = 0;
let foreign = 0;
let needsReview = 0;
console.log(`axe-core ${require('axe-core/package.json').version}, tags wcag2a + wcag2aa, ${paths.length} URLs x 2 colour schemes x 2 viewports`);
for (const scheme of ['dark', 'light']) {
  for (const width of [1440, 390]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: scheme, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const path of paths) {
      await page.goto(base + path);
      await page.waitForTimeout(150);
      await page.evaluate(axeSource);
      const r = await page.evaluate(() => axe.run({ runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa'] } }));
      const nr = r.incomplete.flatMap((v) => v.nodes.map((n) => `${v.id}:${(n.any[0] && n.any[0].data && n.any[0].data.messageKey) || '?'} ${n.target.join(' ')}`));
      violations += r.violations.reduce((n, v) => n + v.nodes.length, 0);
      foreign += r.incomplete.filter((v) => v.id !== 'color-contrast').reduce((n, v) => n + v.nodes.length, 0);
      needsReview += nr.length;
      console.log(`${scheme.padEnd(5)} ${String(width).padStart(4)} ${path.padEnd(22)} violations ${r.violations.reduce((n, v) => n + v.nodes.length, 0)}  needs-review ${nr.length}`);
      for (const v of r.violations) console.log(`    VIOLATION ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`);
      for (const line of nr) console.log(`    needs review ${line}`);
    }
    await ctx.close();
  }
}
await browser.close();
console.log(`\nTotal: ${violations} violations, ${needsReview} needs-review results (${foreign} of a rule other than color-contrast)`);
process.exit(violations || foreign ? 1 : 0);
