#!/usr/bin/env node
// Checks that dist/ is a production release for SITE_URL and prints the exact upload list.
// Usage: SITE_URL=https://example.site.je node scripts/build.mjs && SITE_URL=https://example.site.je node scripts/verify-release.mjs
// Read-only: it never connects to any server and never changes files.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { checkHtaccess } from './htaccess-rules.mjs';
import { fileURLToPath } from 'node:url';
import { join, relative, sep, extname } from 'node:path';

const DIST = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const SITE_URL = (process.env.SITE_URL || '').replace(/\/+$/, '');
const problems = [];
const fail = (m) => problems.push(m);

if (!/^https:\/\/[a-z0-9.-]+$/.test(SITE_URL)) fail('SITE_URL must be set to the https:// production address (no path), for example https://alinurkadyr.site.je');
if (!existsSync(DIST)) fail('dist/ does not exist: run the build first');

const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]));
const files = existsSync(DIST) ? walk(DIST).map((f) => relative(DIST, f).split(sep).join('/')).sort() : [];
const text = (f) => readFileSync(join(DIST, f), 'utf8');
const TEXT = new Set(['.html', '.css', '.js', '.json', '.xml', '.txt', '.php', '']);

for (const required of ['index.html', '404.html', '.htaccess', 'robots.txt', 'sitemap.xml', 'css/styles.css', 'js/main.js', 'js/js-flag.js', 'js/redirect.js', 'api/contact.php', 'api/messages.json',
  'api/vendor/.htaccess', 'api/vendor/phpmailer/LICENSE', 'api/vendor/phpmailer/VENDORED.txt', 'api/vendor/phpmailer/src/Exception.php', 'api/vendor/phpmailer/src/PHPMailer.php', 'api/vendor/phpmailer/src/SMTP.php']) {
  if (!files.includes(required)) fail(`missing file: ${required}`);
}
for (const lang of ['kk', 'ru', 'en']) {
  for (const p of ['index', 'education', 'learning', 'projects', 'about', 'plans', 'contact', '404']) {
    if (!files.includes(`${lang}/${p}.html`)) fail(`missing page: ${lang}/${p}.html`);
  }
}
const vendorFiles = files.filter((f) => f.startsWith('api/vendor/'));
if (vendorFiles.length !== 6) fail(`api/vendor has ${vendorFiles.length} files, expected exactly 6 (3 PHPMailer sources, LICENSE, VENDORED.txt, .htaccess)`);
if (files.includes('api/vendor/.htaccess') && !/Require all denied/.test(text('api/vendor/.htaccess'))) fail('api/vendor/.htaccess does not deny access');
for (const f of files) {
  if (/(^|\/)config\.php(\.example)?$/.test(f)) fail(`must NOT be uploaded: ${f}`);
  if (/\.(md|mjs|log|bak|map)$|node_modules|\.DS_Store/.test(f)) fail(`unexpected file in release: ${f}`);
  if (!TEXT.has(extname(f)) && !/\.(svg|png|jpg|webp|ico)$/.test(f)) fail(`unexpected file type: ${f}`);
  if (TEXT.has(extname(f)) && f !== 'api/contact.php' && !f.startsWith('api/vendor/')) { // vendored library text is checked by hash in TC-48
    const t = text(f);
    if (/localhost|127\.0\.0\.1/.test(t)) fail(`${f}: contains a local address (built with the wrong SITE_URL?)`);
    if (/TODO\(Ali\)/.test(t)) fail(`${f}: contains TODO(Ali)`);
    if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(t) && f !== '.htaccess') fail(`${f}: contains an e-mail address`);
  }
}
// Cache busting (build.mjs): every stylesheet and script URL carries the first 8 hex characters of the file's sha256.
// A missing or stale version would let browsers keep an old file from the host's 30-day cache.
const assetVersions = new Set();
for (const f of files.filter((x) => x.endsWith('.html'))) {
  const refs = [...text(f).matchAll(/<link rel="stylesheet" href="([^"]*)"|<script\b[^>]*\bsrc="([^"]*)"/g)].map((m) => m[1] ?? m[2]);
  if (!refs.some((r) => r.startsWith('/css/styles.css'))) fail(`${f}: no stylesheet link`);
  for (const ref of refs) {
    const v = /^\/((?:css|js)\/[a-z0-9-]+\.(?:css|js))\?v=([0-9a-f]{8})$/.exec(ref);
    if (!v) fail(`${f}: asset URL without a content version: ${ref}`);
    else if (!files.includes(v[1])) fail(`${f}: ${ref} points to a file that is not in dist/`);
    else {
      const hash = createHash('sha256').update(readFileSync(join(DIST, v[1]))).digest('hex').slice(0, 8);
      if (v[2] !== hash) fail(`${f}: ${ref} does not match the file (its sha256 starts with ${hash})`);
      else assetVersions.add(ref);
    }
  }
}
if (files.includes('en/index.html')) {
  const en = text('en/index.html');
  if (!en.includes(`<link rel="canonical" href="${SITE_URL}/en/">`)) fail('en/index.html: canonical link does not match SITE_URL');
  if ((en.match(/hreflang="/g) || []).length < 4) fail('en/index.html: hreflang alternates missing');
}
if (files.includes('sitemap.xml')) {
  const sm = text('sitemap.xml');
  const locs = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  if (locs.length !== 21) fail(`sitemap.xml has ${locs.length} URLs, expected 21`);
  if (locs.some((l) => !l.startsWith(`${SITE_URL}/`))) fail('sitemap.xml: a URL does not start with SITE_URL');
}
if (files.includes('robots.txt') && !text('robots.txt').includes(`Sitemap: ${SITE_URL}/sitemap.xml`)) fail('robots.txt: sitemap line does not match SITE_URL');
if (files.includes('.htaccess') && !/RewriteRule \^ https:\/\//.test(text('.htaccess'))) fail('.htaccess: HTTPS redirect rule missing');
// Cache-Control: no-cache for .html only, security headers unchanged (same check as TC-54).
if (files.includes('.htaccess')) for (const p of checkHtaccess(text('.htaccess'))) fail(`.htaccess: ${p}`);

console.log(`Release check for ${SITE_URL || '(no SITE_URL)'}: ${files.length} files`);
let total = 0;
for (const f of files) {
  const size = statSync(join(DIST, f)).size;
  total += size;
  console.log(`  ${String(size).padStart(7)}  ${f}`);
}
console.log(`  ${String(total).padStart(7)}  total bytes`);
console.log(`Asset versions: ${[...assetVersions].sort().join(', ') || '(none)'}`);
if (problems.length) {
  console.error(`\nRELEASE CHECK FAILED (${problems.length}):`);
  for (const p of problems) console.error(`  - ${p}`);
  process.exit(1);
}
console.log('\nRelease check OK. config.php is not in dist/: create it on the server by hand.');
