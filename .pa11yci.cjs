// pa11y-ci config. Start the local server first: node scripts/serve.mjs
// Uses the locally installed Chrome (set PA11Y_CHROME to override the path).
const base = process.env.A11Y_BASE || 'http://127.0.0.1:4173';
const pages = ['', 'education.html', 'learning.html', 'projects.html', 'about.html', 'plans.html', 'contact.html', '404.html'];
// Scoped exception (prompt #11, approved by the owner): the language pages have a canvas, a glow or a gradient behind
// text (hero, page-header bands, alternate sections). axe-core cannot measure contrast over those and reports "needs
// review" (imgNode, bgGradient), which pa11y counts as errors by default. On these pages only, axe's needs-review
// results are capped at warning; real violations stay errors. pa11y cannot filter by rule, so scripts/axe-needs-review.mjs
// asserts that the only needs-review rule is color-contrast and that there are 0 violations, and TC-55 measures the
// worst-case background pixel behind every text element in those areas. The root 404 page stays strict.
const needsReviewAsWarning = { levelCapWhenNeedsReview: 'warning' };
const urls = ['kk', 'ru', 'en'].flatMap((l) => pages.map((p) => ({ url: `${base}/${l}/${p}`, ...needsReviewAsWarning })));

module.exports = {
  defaults: {
    standard: 'WCAG2AA',
    runners: ['axe', 'htmlcs'],
    timeout: 60000,
    chromeLaunchConfig: {
      executablePath: process.env.PA11Y_CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
      args: ['--no-sandbox'],
    },
  },
  // `/` redirects by script to a language home page, so it is checked with the same cap; `/404.html` stays strict.
  urls: [{ url: `${base}/`, ...needsReviewAsWarning }, `${base}/404.html`, ...urls],
};
