// pa11y-ci config. Start the local server first: node scripts/serve.mjs
// Uses the locally installed Chrome (set PA11Y_CHROME to override the path).
const base = process.env.A11Y_BASE || 'http://127.0.0.1:4173';
const pages = ['', 'education.html', 'learning.html', 'projects.html', 'about.html', 'plans.html', 'contact.html', '404.html'];
const urls = ['kk', 'ru', 'en'].flatMap((l) => pages.map((p) => `${base}/${l}/${p}`));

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
  urls: [`${base}/`, `${base}/404.html`, ...urls],
};
