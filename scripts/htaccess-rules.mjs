// Structural check of the root .htaccess, shared by verify-release.mjs and the Playwright test TC-54.
// Dependency-free and read-only: it only parses text and returns a list of problems (empty = OK).

// Security headers that must stay exactly as they are, on every response (outside any <FilesMatch>).
export const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests",
};

const strip = (conf) => conf.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
const FILES_MATCH = /<FilesMatch "([^"]*)">([\s\S]*?)<\/FilesMatch>/g;
const IF_HEADERS = /<IfModule mod_headers\.c>([\s\S]*?)<\/IfModule>/g;

export function checkHtaccess(conf) {
  const problems = [];
  const body = strip(conf);

  // 1. Security headers: once each, unchanged, inside <IfModule mod_headers.c>, not scoped to a file pattern.
  const guarded = [...body.matchAll(IF_HEADERS)].map((m) => m[1]);
  const unscoped = guarded.map((b) => b.replace(FILES_MATCH, '')).join('\n');
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    const all = [...body.matchAll(new RegExp(`^\\s*Header always set ${name} "(.*)"\\s*$`, 'gm'))];
    const ok = [...unscoped.matchAll(new RegExp(`^\\s*Header always set ${name} "(.*)"\\s*$`, 'gm'))];
    if (all.length !== 1 || ok.length !== 1) problems.push(`${name}: expected exactly one "Header always set" inside <IfModule mod_headers.c> for every file (found ${all.length})`);
    else if (ok[0][1] !== value) problems.push(`${name}: value changed to "${ok[0][1]}"`);
  }

  // 2. HTML revalidation: exactly one <FilesMatch "\.html$"> inside <IfModule mod_headers.c> that removes any
  //    Apache-set Cache-Control and sends "no-cache"; no other Cache-Control directive anywhere (CSS/JS keep
  //    the host's cache, their URLs are versioned).
  const htmlBlocks = guarded.flatMap((b) => [...b.matchAll(FILES_MATCH)]).filter((m) => m[1] === '\\.html$');
  if (htmlBlocks.length !== 1) problems.push(`expected one <FilesMatch "\\.html$"> inside <IfModule mod_headers.c>, found ${htmlBlocks.length}`);
  else {
    const lines = htmlBlocks[0][2].split('\n').map((l) => l.trim()).filter(Boolean);
    const want = ['Header unset Cache-Control', 'Header always set Cache-Control "no-cache"'];
    if (lines.join('\n') !== want.join('\n')) problems.push(`<FilesMatch "\\.html$"> must contain exactly: ${want.join(' / ')} (found: ${lines.join(' / ') || 'nothing'})`);
  }
  const cacheLines = body.split('\n').filter((l) => /Cache-Control/i.test(l) || /^\s*Expires/i.test(l));
  if (cacheLines.length !== 2) problems.push(`unexpected caching directives outside the HTML rule: ${cacheLines.map((l) => l.trim()).join(' / ')}`);

  return problems;
}
