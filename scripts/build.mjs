#!/usr/bin/env node
// Static site builder: content/*.json + src/templates -> dist/{kk,ru,en}/ (no dependencies).
// Optional env: SITE_URL (e.g. https://example.freedev.app) enables canonical, absolute hreflang, sitemap.xml, robots.txt.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import { checkI18n, loadBundles, LANGS } from './check-i18n.mjs';
import { icons } from './icons.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SRC = join(ROOT, 'src');
const DIST = join(ROOT, 'dist');
const DEFAULT_LANG = 'en';
// Navigation order from docs/03_design.md
const PAGES = ['index', 'education', 'learning', 'projects', 'about', 'plans', 'contact'];
const SITE_URL = (process.env.SITE_URL || '').replace(/\/+$/, '');

// ---------- tiny template engine ----------
// {{path}} escaped | {{{path}}} raw | {{#each path}}..{{/each}} | {{#if path}}..{{/if}} | {{this}} inside each
const escapeHtml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function parse(src, name) {
  const tokens = src.split(/(\{\{\{[\s\S]*?\}\}\}|\{\{[\s\S]*?\}\})/);
  let i = 0;
  function block(endTag) {
    const nodes = [];
    while (i < tokens.length) {
      const t = tokens[i++];
      if (t.startsWith('{{{')) nodes.push({ type: 'raw', path: t.slice(3, -3).trim() });
      else if (t.startsWith('{{')) {
        const inner = t.slice(2, -2).trim();
        if (inner.startsWith('#each ') || inner.startsWith('#if ')) {
          const [kind, path] = inner.slice(1).split(/\s+/);
          nodes.push({ type: kind, path, body: block(kind) });
        } else if (inner.startsWith('/')) {
          if (inner.slice(1) !== endTag) throw new Error(`${name}: unexpected {{${inner}}}`);
          return nodes;
        } else nodes.push({ type: 'var', path: inner });
      } else if (t) nodes.push({ type: 'text', text: t });
    }
    if (endTag) throw new Error(`${name}: unclosed {{#${endTag}}}`);
    return nodes;
  }
  return block(null);
}

function lookup(stack, path, name, strict = true) {
  const [head, ...rest] = path.split('.');
  let scope;
  for (let k = stack.length - 1; k >= 0; k--) {
    if (stack[k] && typeof stack[k] === 'object' && head in stack[k]) {
      scope = stack[k];
      break;
    }
  }
  if (!scope) {
    if (strict) throw new Error(`${name}: unknown placeholder "${path}"`);
    return undefined;
  }
  let v = scope[head];
  for (const part of rest) {
    if (v == null || !(part in Object(v))) {
      if (strict) throw new Error(`${name}: unknown placeholder "${path}"`);
      return undefined;
    }
    v = v[part];
  }
  return v;
}

function render(nodes, stack, name) {
  let out = '';
  for (const n of nodes) {
    if (n.type === 'text') out += n.text;
    else if (n.type === 'var' || n.type === 'raw') {
      const v = lookup(stack, n.path, name);
      if (v !== null && typeof v === 'object') throw new Error(`${name}: "${n.path}" is not a string`);
      out += n.type === 'raw' ? String(v) : escapeHtml(v);
    } else if (n.type === 'if') {
      const v = lookup(stack, n.path, name, false);
      if (Array.isArray(v) ? v.length : v) out += render(n.body, stack, name);
    } else if (n.type === 'each') {
      const list = lookup(stack, n.path, name);
      if (!Array.isArray(list)) throw new Error(`${name}: "${n.path}" is not a list`);
      for (const item of list) {
        const scope = item !== null && typeof item === 'object' ? { ...item, this: item } : { this: item };
        out += render(n.body, [...stack, scope], name);
      }
    }
  }
  return out;
}

const templateCache = new Map();
function renderTemplate(file, ctx) {
  if (!templateCache.has(file)) {
    const src = readFileSync(join(SRC, 'templates', file), 'utf8');
    templateCache.set(file, parse(src, file));
  }
  return render(templateCache.get(file), [ctx], file);
}

// ---------- helpers ----------
const hrefFor = (lang, page) => (page === 'index' ? `/${lang}/` : `/${lang}/${page}.html`);
const absolute = (href) => (SITE_URL ? SITE_URL + href : href);
function write(rel, data) {
  const file = join(DIST, rel);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
}
const copyIfExists = (from, to) => existsSync(from) && cpSync(from, join(DIST, to), { recursive: true });
// Cache busting: the host lets browsers cache files for 30 days (docs/07_deploy_checklist.md, P-04), so every
// stylesheet and script URL carries the first 8 hex characters of the file's sha256: a changed file gets a new URL.
const ASSETS = { css: 'css/styles.css', jsFlag: 'js/js-flag.js', main: 'js/main.js', redirect: 'js/redirect.js' };
const versioned = (rel) => `/${rel}?v=${createHash('sha256').update(readFileSync(join(DIST, rel))).digest('hex').slice(0, 8)}`;

// ---------- build ----------
function main() {
  const bundles = loadBundles();
  const check = checkI18n(bundles);
  check.warnings.forEach((w) => console.warn(`warn  ${w}`));
  if (check.errors.length) {
    check.errors.forEach((e) => console.error(`error ${e}`));
    console.error(`\nBuild aborted: i18n check failed (${check.errors.length} error(s)).`);
    process.exit(1);
  }
  const site = JSON.parse(readFileSync(join(ROOT, 'content', 'site.json'), 'utf8'));

  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  copyIfExists(join(SRC, 'css'), 'css');
  copyIfExists(join(SRC, 'js'), 'js');
  // Never copy a real config.php (or the example) into dist/: the owner creates config.php on the server.
  cpSync(join(SRC, 'php'), join(DIST, 'api'), { recursive: true, filter: (f) => !/[\\/]config\.php(\.example)?$/.test(f) });
  // Localized server messages come from the same content files as the UI (single source of truth).
  write(
    'api/messages.json',
    JSON.stringify(
      Object.fromEntries(LANGS.map((l) => [l, { validation: bundles[l].contact.validation, status: bundles[l].contact.status, page: { title: bundles[l].contact.h1 } }])),
      null,
      2,
    ),
  );
  copyIfExists(join(SRC, 'static'), '.');
  const assets = Object.fromEntries(Object.entries(ASSETS).map(([key, rel]) => [key, versioned(rel)]));

  let pageCount = 0;
  for (const lang of LANGS) {
    const data = bundles[lang];
    const langs = LANGS.map((code) => ({ code, label: code.toUpperCase(), name: site.languages[code] }));
    for (const name of [...PAGES, '404']) {
      const is404 = name === '404';
      const meta = data.meta.pages[name];
      const ctx = {
        ...data,
        // derived values for decoration only: the number on a learning card is generated from the list, never hard-coded
        learning: { ...data.learning, items: data.learning.items.map((it, i) => ({ ...it, index: String(i + 1).padStart(2, '0') })) },
        projects: { ...data.projects, items: data.projects.items.map((it) => ({ ...it, initial: Array.from(it.name)[0].toUpperCase() })) },
        site,
        lang,
        pageName: name,
        page: { title: meta.title, description: meta.description },
        links: Object.fromEntries(PAGES.map((p) => [p, hrefFor(lang, p)])),
        navItems: PAGES.map((p) => ({
          href: hrefFor(lang, p),
          label: data.nav[p === 'index' ? 'home' : p],
          current: p === name,
        })),
        langs: langs.map((l) => ({ ...l, href: `/${l.code}/${is404 ? '404' : name === 'index' ? '' : name}${name === 'index' ? '' : '.html'}`, current: l.code === lang })),
        // hreflang must be absolute URLs, so alternates are emitted only when SITE_URL is known
        alternates: is404 || !SITE_URL ? [] : LANGS.map((code) => ({ code, href: absolute(hrefFor(code, name)) })),
        defaultHref: absolute(hrefFor(DEFAULT_LANG, name)),
        canonical: is404 || !SITE_URL ? '' : absolute(hrefFor(lang, name)),
        noindex: is404,
        year: site.year,
        assets,
        icon: icons,
      };
      ctx.content = renderTemplate(`${name}.html`, ctx);
      write(`${lang}/${name}.html`, renderTemplate('layout.html', ctx));
      pageCount++;
    }
  }

  // Root: language redirect page and trilingual 404 fallback
  const rootEntries = (kind) =>
    LANGS.map((code) => ({
      code,
      name: site.languages[code],
      href: `/${code}/`,
      skip: bundles[code].ui.skip_link,
      heading: kind === '404' ? bundles[code]['404'].h1 : bundles[code].home.h1,
      text: kind === '404' ? bundles[code]['404'].text : bundles[code].home.role,
    }));
  write('index.html', renderTemplate('root.html', { site, assets, entries: rootEntries('index'), redirect: true, noindex: false, title: site.name }));
  write('404.html', renderTemplate('root.html', { site, assets, entries: rootEntries('404'), redirect: false, noindex: true, title: `404 — ${site.name}` }));

  // Sitemap and robots only when the public URL is known
  if (SITE_URL) {
    const urls = LANGS.flatMap((lang) => PAGES.map((p) => ({ lang, p })));
    const xml =
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n` +
      urls
        .map(
          ({ lang, p }) =>
            `  <url>\n    <loc>${absolute(hrefFor(lang, p))}</loc>\n` +
            LANGS.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${absolute(hrefFor(l, p))}"/>\n`).join('') +
            `  </url>\n`,
        )
        .join('') +
      `</urlset>\n`;
    write('sitemap.xml', xml);
    write('robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
  } else {
    console.warn('warn  SITE_URL not set: canonical links, absolute hreflang, sitemap.xml and robots.txt skipped');
  }

  console.log(`Build OK: ${pageCount} language pages + root index/404 -> dist/ (${check.todos} TODO(Ali) marker(s))`);
}

main();
