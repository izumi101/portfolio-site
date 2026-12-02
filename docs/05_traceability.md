# T6. Traceability: acceptance criteria -> test cases -> results -> evidence

Run date: 2026-12-02. Environment: macOS, Google Chrome 158 (headless, via Playwright), Node 22, local server `scripts/serve.mjs` (applies the `.htaccess` security headers; no PHP).
"Passed" means the check ran and passed in the final run. Anything not run is marked **Not tested**.

## How to reproduce
```
node scripts/check-i18n.mjs
SITE_URL=http://127.0.0.1:4173 node scripts/build.mjs
npx playwright test                      # starts the build and the local server itself
node scripts/serve.mjs &                 # for the three commands below
npx pa11y-ci --config .pa11yci.cjs
npx linkinator http://127.0.0.1:4173/ --recurse --skip "^https?://(?!localhost|127\.0\.0\.1)"
CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npx lighthouse http://127.0.0.1:4173/en/ --chrome-flags="--headless=new"
```

## Result summary
| Tool | Result | Evidence |
|------|--------|----------|
| Playwright | Run 1: 59 passed, 4 failed. Run 2: 63 passed. Run 3: 63 passed, 1 failed. **Run 4 (final): 64 passed, 0 failed** | `docs/evidence/playwright-run1.txt` ... `playwright-run4.txt` |
| pa11y-ci (WCAG2AA, axe + htmlcs) | Run 1 and run 2: 25/25 URLs, 0 errors | `docs/evidence/pa11y-run1.txt`, `pa11y-run2.txt` |
| linkinator | Run 2 (live server): 26 links, 0 broken. External links skipped | `docs/evidence/linkinator-run2.txt` |
| Lighthouse | Run 1 found defects D-02, D-03. Run 2: Performance, Accessibility, Best Practices, SEO all 100 on mobile `/en/` (x3), `/kk/`, `/ru/` and desktop contact pages; 17-21 KB transferred | `docs/evidence/lighthouse-run1.txt`, `lighthouse-run2.txt` |
| i18n check | 155 keys identical in kk, ru, en; 0 `TODO(Ali)`; 2 warnings (a skills line identical to English, expected) | console |

Defects found by these runs are in `docs/06_defects.md`.

## Pending: server-side tests of `contact.php` (written, NOT yet run)
`tests/api.spec.mjs` (TC-29 to TC-43, 23 test runs) and the harness `tests/php/` run the shipped `dist/api/contact.php` under `php -S` with a dummy test config (in the OS temp dir, outside the repository) and a mock `sendmail_path`, so no e-mail can be sent. On 2026-12-02 PHP was not reachable from the test environment (`php` not found in PATH, a login shell or the usual install folders), so all 23 runs were **skipped**: `docs/evidence/playwright-run5-no-php.txt` shows 64 passed and 23 skipped. Until they have run, **AC-09 (server side), AC-10 and the server half of FR-10 remain unverified**, and any defects those tests would find are unknown. Case coverage written: valid input (kk, ru, en), invalid e-mail, empty fields, length limits, honeypot, rate limit (including expiry, hashing and concurrency), failed send, non-POST methods, missing or invalid config, language fallback, escaping and header injection, shipped-file integrity, browser-to-PHP integration, and PHP error-log cleanliness.

## Acceptance criteria

| AC | Criterion (short) | Test case(s) | Where | Result | Evidence / caveat |
|----|-------------------|--------------|-------|--------|-------------------|
| AC-01 | Name, intro, programme, language selector visible on 360x640 without scrolling | TC-01 (kk, ru, en) | `navigation.spec.mjs` | Passed | Playwright run 4 |
| AC-02 | Switching language keeps the page; `html lang` changes | TC-02 (6 language pairs x 7 pages), TC-11 | `navigation.spec.mjs`, `content.spec.mjs` | Passed | Playwright run 4 |
| AC-03 | Last chosen language is used when reopening the root | TC-03, TC-04 | `navigation.spec.mjs` | Passed | Playwright run 4. Simulated with `localStorage` and browser locales in one browser; "reopening later" is the same mechanism |
| AC-04 | KK pages: no EN/RU placeholder text, Kazakh letters display | TC-06, TC-12, i18n check | `content.spec.mjs`, `scripts/check-i18n.mjs` | Passed | Playwright run 4. Automated checks cannot judge translation quality (open issue O-03) |
| AC-05 | Education shows KBTU, major, year, school | TC-07 (kk, ru, en) | `content.spec.mjs` | Passed | Playwright run 4 |
| AC-06 | Each Learning subject has a description | TC-08 (kk, ru, en) | `content.spec.mjs` | Passed | Playwright run 4. Checks presence and length, not factual accuracy (owner confirmed facts in `facts.md`) |
| AC-07 | Projects: description, technologies, links only if safe | TC-09 (kk, ru, en) | `content.spec.mjs` | Passed | Playwright run 4: external links limited to the two approved GitHub URLs |
| AC-08 | Contact: form, professional link, privacy statement, no phone or address | TC-10 (kk, ru, en) | `content.spec.mjs` | Passed | Playwright run 4: also scans every page for `mailto:`, e-mail addresses, phone-like numbers. It cannot detect an address written as words |
| AC-09 | Invalid e-mail: localized error next to the field, nothing sent | TC-13 (kk, ru, en) | `form.spec.mjs` | Passed | Playwright run 4. Client side verified with a request counter. **Server-side validation in `contact.php` NOT tested** |
| AC-10 | Valid data: localized success message | TC-14, TC-15 (kk, ru, en) | `form.spec.mjs` | **Partly passed** | Passed against a **mocked** API response (success, 400, 429, 500, 502, 503, non-JSON, network failure). `contact.php` was never run (PHP not installed here) and real mail delivery was not tested. Must be tested on the host |
| AC-11 | 320 px: no horizontal scroll, menu operable by touch | TC-16 (kk, ru, en), TC-17, TC-18 (768, 1280) | `responsive.spec.mjs` | Passed | Playwright run 4. Emulated touch in Chrome, not a real phone. Defect D-01 found and fixed here |
| AC-12 | Tab: first stop is the skip link; visible focus everywhere | TC-19, TC-20 (kk, ru, en), pa11y-ci | `a11y.spec.mjs`, `.pa11yci.cjs` | Passed | Playwright run 4; pa11y run 2 |
| AC-13 | Images have alt text in the page language or empty alt | TC-21, pa11y-ci | `a11y.spec.mjs` | Passed (**vacuous**) | The site has no images, so nothing could fail. Re-check if a portrait is added |
| AC-14 | Unknown URL: localized 404 with link home | TC-25, TC-25b (kk, ru, en) | `errors.spec.mjs` | Passed (emulated) | Playwright run 4 against `scripts/serve.mjs`, which imitates the `ErrorDocument` rule. The real Apache/InfinityFree `.htaccess` was **not tested**. The server-level 404 is the trilingual root page; the per-language 404 pages are only reached by direct URL |

## Other requirements checked

| Requirement | Test case(s) | Result | Evidence / caveat |
|-------------|--------------|--------|-------------------|
| FR-01, FR-08 | TC-01, TC-02, TC-03 | Passed | see above |
| FR-09 localized title, description, `lang`, hreflang | TC-11, TC-28 | Passed | Playwright run 4. Defect D-03 found and fixed |
| FR-10 form validation (client) | TC-13, TC-14, TC-15 | Passed (client only) | server side not tested |
| FR-11 localized 404 | TC-25b | Passed (emulated) | see AC-14 |
| FR-12 animations respect reduced motion | TC-23 | Passed | Playwright run 4 |
| NFR-01 no horizontal scroll 320-1920 | TC-16, TC-18 | Passed for 320, 768, 1280 | 1920 px not tested |
| NFR-02 any page within 2 clicks | TC-05 | Passed | every page is 1 click from home |
| NFR-03 accessibility (contrast, focus, skip link, semantics) | TC-19, TC-20, TC-22 (light, dark), pa11y-ci, Lighthouse | Passed | pa11y run 2: 25/25 URLs, 0 errors; Lighthouse accessibility 100. No manual screen-reader test |
| NFR-05 security | TC-24 (CSP header served, no violations), TC-10 | Partly | Headers/CSP verified only through the local server that copies `.htaccess` values; **real Apache behaviour, HTTPS redirect, PHP security controls not tested**. No repository secret scan run |
| NFR-06 performance | Lighthouse | Passed (local) | Mobile 100 x5 runs, CLS 0.000, 18-19 KB per page. Measured on localhost without real network or gzip; re-measure on the deployed site |
| NFR-09 UTF-8, Kazakh letters | TC-11, TC-12 | Passed | Playwright run 4 |
| NFR-10 reliability without JS, links | TC-26, TC-27, linkinator | Passed | 26 links, 0 broken; external links not checked |
| NFR-08 browser compatibility | - | **Not tested** | Chrome only |
| NFR-04 privacy | TC-10 | Partly | automated scan only; the manual pre-launch checklist in `docs/02_content_privacy.md` is still the owner's |

## Test case index (Playwright, 64 tests in the final run)
TC-01 first screen (x3) · TC-02 language switching (x6) · TC-03 remembered language · TC-04 root redirect by locale · TC-05 nav within one click (x3) · TC-06 Kazakh purity · TC-07 education (x3) · TC-08 learning (x3) · TC-09 projects (x3) · TC-10 contact and privacy (x3) · TC-11 lang/UTF-8/metadata (x3) · TC-12 Kazakh glyphs · TC-13 invalid input (x3) · TC-14 success (x3) · TC-15 failures (x3) · TC-16 320 px (x3) · TC-17 touch menu · TC-18 768/1280 px (x2) · TC-19 skip link (x3) · TC-20 focus indicators (x3) · TC-21 alt text · TC-22 contrast (x2) · TC-23 reduced motion · TC-24 console, HTTP and CSP errors · TC-25 404 status · TC-25b localized 404 (x3) · TC-26 no JavaScript · TC-27 internal links and external allow-list · TC-28 sitemap and robots.
Tool checks: pa11y-ci (25 URLs), linkinator, Lighthouse, `check-i18n.mjs`.
