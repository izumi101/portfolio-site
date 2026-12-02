#!/usr/bin/env node
// Dependency-free static server for local checks and tests: serves dist/ like the Apache setup would.
// - applies the `Header always set` lines from dist/.htaccess (so CSP problems show up locally)
// - UTF-8 charset, directory index, 404 -> /404.html, hides config/.htaccess
// - no PHP here: /api/*.php answers 503 (tests mock the endpoint; real PHP must be tested on a PHP host)
import http from 'node:http';
import { readFileSync, existsSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, extname, normalize, sep } from 'node:path';

const DIST = join(fileURLToPath(new URL('..', import.meta.url)), 'dist');
const PORT = Number(process.env.PORT || 4173);
const HOST = '127.0.0.1';

const MIME = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.webp': 'image/webp',
};

const securityHeaders = {};
const htaccess = join(DIST, '.htaccess');
if (existsSync(htaccess)) {
  for (const m of readFileSync(htaccess, 'utf8').matchAll(/^\s*Header always set (\S+) "(.*)"\s*$/gm)) securityHeaders[m[1]] = m[2];
}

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
    send(res, 404, page, MIME['.html'], {}, head);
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
  send(res, 200, readFileSync(file), MIME[extname(file)] || 'application/octet-stream', {}, head);
});

server.listen(PORT, HOST, () => console.log(`Serving dist/ at http://${HOST}:${PORT}/`));
