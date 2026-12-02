#!/usr/bin/env node
// Dependency-free static server for local checks and tests: serves dist/ like the Apache setup would.
// - applies the `Header always set` lines from dist/.htaccess (so CSP problems show up locally), <FilesMatch> scoped
// - UTF-8 charset, directory index, 404 -> /404.html, hides config/.htaccess
// - no PHP here: /api/*.php answers 503 (tests mock the endpoint; real PHP must be tested on a PHP host)
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize, sep, basename } from 'node:path';

const DIST = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

// Headers outside <FilesMatch> go on every response; headers inside <FilesMatch "re"> only on files whose name
// matches re (e.g. Cache-Control: no-cache for .html, so CSS/JS do not get it locally either).
const securityHeaders = {};
const scopedHeaders = []; // [{ re, headers }]
const htaccess = join(DIST, '.htaccess');
if (existsSync(htaccess)) {
  const HEADER = /^\s*Header always set (\S+) "(.*)"\s*$/gm;
  const conf = readFileSync(htaccess, 'utf8');
  const global = conf.replace(/<FilesMatch "([^"]*)">([\s\S]*?)<\/FilesMatch>/g, (_, re, body) => {
    const headers = Object.fromEntries([...body.matchAll(HEADER)].map((m) => [m[1], m[2]]));
    if (Object.keys(headers).length) scopedHeaders.push({ re: new RegExp(re), headers });
    return '';
  });
  for (const m of global.matchAll(HEADER)) securityHeaders[m[1]] = m[2];
}
const headersFor = (file) => Object.assign({}, ...scopedHeaders.filter((s) => s.re.test(basename(file))).map((s) => s.headers));

function send(res, status, body, type, extra = {}, head = false) {
  res.writeHead(status, { 'Content-Type': type, 'Content-Length': Buffer.byteLength(body), ...securityHeaders, ...extra });
  res.end(head ? undefined : body);
}

const server = http.createServer((req, res) => {
  const head = req.method === 'HEAD';
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, `http://${HOST}`).pathname);
  } catch {
    return send(res, 400, 'Bad request', 'text/plain; charset=utf-8', {}, head);
  }
  const notFound = () => {
    const page = existsSync(join(DIST, '404.html')) ? readFileSync(join(DIST, '404.html')) : Buffer.from('Not found');
    send(res, 404, page, MIME['.html'], headersFor('404.html'), head);
  };

  if (/^\/api\/[^/]+\.php$/.test(pathname)) {
    return send(res, 503, JSON.stringify({ ok: false, code: 'no_php' }), MIME['.json'], {}, head);
  }
  if (/(^|\/)(config\.php(\.example)?|\.ht[^/]*)$/.test(pathname)) return send(res, 403, 'Forbidden', 'text/plain; charset=utf-8', {}, head);

  let file = normalize(join(DIST, pathname));
  if (file !== DIST && !file.startsWith(DIST + sep)) return notFound();
  if (existsSync(file) && statSync(file).isDirectory()) {
    if (!pathname.endsWith('/')) return send(res, 301, '', 'text/plain', { Location: pathname + '/' }, head);
    file = join(file, 'index.html');
  }
  if (!existsSync(file)) return notFound();
  send(res, 200, readFileSync(file), MIME[extname(file)] || 'application/octet-stream', headersFor(file), head);
});

server.listen(PORT, HOST, () => console.log(`Serving dist/ at http://${HOST}:${PORT}/`));
