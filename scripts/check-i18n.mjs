#!/usr/bin/env node
// Fails (exit 1) if kk/ru/en content files differ in keys, types or have empty values.
// Warns about TODO(Ali) markers and about long strings identical to English.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';

export const LANGS = ['kk', 'ru', 'en'];
const ROOT = fileURLToPath(new URL('..', import.meta.url));

/** Flatten JSON into { 'a.b[0].c': value } for leaves; marks empty containers as leaves too. */
export function flatten(value, prefix = '', out = {}) {
  if (Array.isArray(value)) {
    if (value.length === 0) out[prefix] = value;
    value.forEach((v, i) => flatten(v, `${prefix}[${i}]`, out));
  } else if (value !== null && typeof value === 'object') {
    const keys = Object.keys(value);
    if (keys.length === 0) out[prefix] = value;
    for (const k of keys) flatten(value[k], prefix ? `${prefix}.${k}` : k, out);
  } else {
    out[prefix] = value;
  }
  return out;
}

export function loadBundles(contentDir = join(ROOT, 'content')) {
  const bundles = {};
  for (const lang of LANGS) {
    const file = join(contentDir, `${lang}.json`);
    try {
      bundles[lang] = JSON.parse(readFileSync(file, 'utf8'));
    } catch (e) {
      throw new Error(`Cannot read ${file}: ${e.message}`);
    }
  }
  return bundles;
}

export function checkI18n(bundles = loadBundles()) {
  const errors = [];
  const warnings = [];
  const flat = Object.fromEntries(LANGS.map((l) => [l, flatten(bundles[l])]));
  const allKeys = new Set(LANGS.flatMap((l) => Object.keys(flat[l])));

  for (const key of [...allKeys].sort()) {
    for (const lang of LANGS) {
      if (!(key in flat[lang])) {
        errors.push(`[${lang}] missing key: ${key}`);
        continue;
      }
      const v = flat[lang][key];
      if (typeof v === 'string' && v.trim() === '') errors.push(`[${lang}] empty value: ${key}`);
      else if (v === null) errors.push(`[${lang}] null value: ${key}`);
      else if (typeof v === 'object') errors.push(`[${lang}] empty list/object: ${key}`);
      else if (typeof v !== 'string') errors.push(`[${lang}] value is not a string: ${key}`);
    }
  }

  let todos = 0;
  for (const lang of LANGS) {
    for (const [key, v] of Object.entries(flat[lang])) {
      if (typeof v === 'string' && v.includes('TODO(Ali)')) {
        todos++;
        warnings.push(`[${lang}] TODO(Ali): ${key}`);
      }
    }
  }
  for (const lang of ['kk', 'ru']) {
    for (const [key, v] of Object.entries(flat[lang])) {
      if (typeof v === 'string' && v.length > 25 && v === flat.en[key] && !/^https?:\/\//.test(v) && !v.includes('TODO(Ali)')) {
        warnings.push(`[${lang}] identical to English (untranslated?): ${key}`);
      }
    }
  }
  return { errors, warnings, todos, keyCount: allKeys.size };
}

if (resolve(process.argv[1] ?? '') === fileURLToPath(import.meta.url)) {
  let result;
  try {
    result = checkI18n();
  } catch (e) {
    console.error(`i18n check FAILED: ${e.message}`);
    process.exit(1);
  }
  for (const w of result.warnings) console.warn(`warn  ${w}`);
  for (const e of result.errors) console.error(`error ${e}`);
  if (result.errors.length) {
    console.error(`\ni18n check FAILED: ${result.errors.length} error(s)`);
    process.exit(1);
  }
  console.log(`i18n check OK: ${result.keyCount} keys identical in ${LANGS.join(', ')}; ${result.todos} TODO(Ali) marker(s)`);
}
