# T6. Traceability: acceptance criteria -> test cases -> results -> evidence

Run date: 2026-12-02. Last full run: commit `097337c` (100 Playwright tests, 26 pa11y URLs); each evidence file below is dated against the commit it ran on. Environment: macOS, Google Chrome 158 (headless, via Playwright), Node 22, local server `scripts/serve.mjs` (applies the `.htaccess` security headers; no PHP).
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
| Playwright | Run 1: 59 passed, 4 failed. Run 2: 63 passed. Run 3: 63 passed, 1 failed. Run 4: 64 passed, 0 failed (UI tests only, committed with `ba5ba31`). Run 7: 92 passed (commit `a3c4f41`, per its message). **Run 8 (final, commit `097337c`): 100 passed, 0 failed, 0 skipped** | `docs/evidence/playwright-run1.txt` ... `playwright-run4.txt`, `playwright-run7-full-smtp.txt`, `playwright-run8-review-fixes.txt` |
| Playwright + real PHP | Server tests (TC-29 to TC-48): earlier runs led to D-04 to D-06; SMTP runs led to D-08 (`playwright-smtp-run1..3.txt`). 92/92 whole suite at `a3c4f41`. **Final (commit `097337c`): 34/34 server tests (TC-29 to TC-52), 100/100 whole suite** | `docs/evidence/playwright-api-run1.txt` ... `playwright-smtp-run3.txt`, `playwright-run7-full-smtp.txt`, `playwright-run8-review-fixes.txt` |
| pa11y-ci (WCAG2AA, axe + htmlcs) | Run 1 and run 2: 25/25 URLs, 0 errors (run 2 committed with `ba5ba31`, before the SMTP and privacy-text changes). **Run 3 (commit `097337c`): 26/26 URLs, 0 errors**; the list now includes the root `/404.html` | `docs/evidence/pa11y-run1.txt`, `pa11y-run2.txt`, `pa11y-run3-review-fixes.txt` |
| linkinator | Run 2 (live server): 26 links, 0 broken. External links skipped | `docs/evidence/linkinator-run2.txt` |
| Lighthouse | Run 1 found defects D-02, D-03. Run 2 (committed with `ba5ba31`): Performance, Accessibility, Best Practices, SEO all 100 on mobile `/en/` (x3), `/kk/`, `/ru/` and desktop contact pages; 17-21 KB transferred. **Not re-run since `e237661` (SMTP), `90eb240` and later privacy-text changes, or the root-page change `109e4c3`** | `docs/evidence/lighthouse-run1.txt`, `lighthouse-run2.txt` |
| i18n check | 158 keys identical in kk, ru, en; 0 `TODO(Ali)`; 2 warnings (a skills line identical to English, expected) | console |

Defects found by these runs are in `docs/06_defects.md`.

## Server-side tests of `contact.php` (TC-29 to TC-52)
Run on 2026-12-02 with PHP 8.6.0 (Homebrew, `php -S`, 4 workers) against the **shipped** `dist/api/contact.php` and the vendored PHPMailer 6.12.0, copied unchanged (TC-41 and TC-48 compare the bytes and sha256). Test setup: dummy `config.php` in the OS temp dir (outside the repository); for the `mail()` path a mock `sendmail_path` that writes each mail to a file; for the SMTP path a **fake SMTP server on 127.0.0.1** (`tests/php/fake-smtp.mjs`, Node, no dependencies) that records the login, envelope and message and relays nothing, with dummy credentials. `display_errors=1`, `E_ALL`, opcache off. **No real e-mail was sent, no real SMTP provider and no remote host was contacted.**

Final result: **28/28 server tests passed; whole suite 92/92 passed** (`docs/evidence/playwright-run7-full-smtp.txt`). Added for SMTP (after live defect D-07): TC-44 successful SMTP send with the correct login, envelope sender, From, To, Reply-To, UTF-8 subject and body; TC-45 header-injection attempts rejected or neutralised (no Bcc/Cc, From and recipient fixed); TC-46 failures give `send_failed` and keep the quota for connection refused, rejected login, a TLS-required setting against a plain server (login never sent in clear), and a silent server (10 s timeout, D-08), with only a short reason in the error log and no password, message or visitor e-mail; TC-47 invalid SMTP settings give a generic 500 and plain SMTP is refused for non-loopback hosts; TC-48 vendored files match their pinned sha256 and the vendor folder is closed to the web.

Added after the agentic review (`docs/08_agentic_review_raw.md`, commits `ea9e51e`, `8b2c599`, `097337c`): TC-49 cross-origin POSTs (foreign `Origin`, `Origin: null`, other port, `Sec-Fetch-Site: cross-site`) get a generic localized 403 and use no rate-limit slot, while a same-origin POST and a POST without `Origin` still succeed (SEC-02); TC-50 content negotiation: `Accept: text/html` gets a small localized HTML page without inline script or style, `application/json`, `*/*` and no `Accept` keep the JSON contract (A11Y-02); TC-51 submit without JavaScript in kk, ru and en shows the localized result page and a link back to the contact page (A11Y-02); TC-52 structural check that visitor name and message appear only in validation and the plain-text body, never in a header, subject or sender (TEST-01). TC-40 and TC-45 now also assert that a name containing CR/LF stays on one body line. Mutation check (done once, then reverted): removing the control-character stripping makes TC-40 fail, and putting the name into the subject makes TC-52 fail. TC-43 no longer ignores `Failed to open stream` and requires the earlier tests' log lines to be present, so it fails when run alone.

**Not verified by these tests:** delivery by a real SMTP provider and mailbox (spam folder, provider limits), whether InfinityFree allows outgoing SMTP connections at all (the live test in D-07 showed `mail()` is blocked), the live `.htaccess` rules, HTTPS, the PHP 8.3 runtime of the host (tested on 8.6.0), TLS certificate validation against a real provider (the fake server is plain text on loopback; TC-46 only proves a TLS demand is not downgraded), and the real client IP behind the host's proxy.

## Evidence redaction
On 2026-12-02 every occurrence of the local macOS home-directory path (it contained the local username) in `docs/evidence/*.txt` (13 occurrences in 9 files) was replaced by `~` in the working tree to avoid publishing the local username. Nothing else in the evidence files was changed. Earlier commits in the git history still contain the original paths (history was not rewritten). Temporary-folder paths such as `/private/var/folders/...` were left as they are.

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
| AC-09 | Invalid e-mail: localized error next to the field, nothing sent | TC-13 (client), TC-30, TC-31, TC-32, TC-42 (server) | `form.spec.mjs`, `api.spec.mjs` | Passed | Client: Playwright run 4. Server: real PHP, e-mail/empty/over-limit inputs return 400 with localized per-field errors in kk, ru, en and nothing reaches the mail mock (`playwright-run6-full-with-php.txt`). Defect D-04 found and fixed (too-long name had a wrong message) |
| AC-10 | Valid data: localized success message | TC-14, TC-15 (mocked API), TC-29, TC-42 (mail() mock), TC-44 (SMTP) | `form.spec.mjs`, `api.spec.mjs` | **Passed on the live host (2026-12-02, P-12)** | Real PHP + PHPMailer hand a correct message (login, From, To, Reply-To, UTF-8 subject and body) to a **fake SMTP server** and answer `{ok:true}` with the localized text. **The live site failed with `send_failed` because the host blocks `mail()` (D-07).** Delivery through the external SMTP provider from the host was **verified on the live site on 2026-12-02 (P-12)**: success text shown and the message arrived in the target mailbox (the host allows outgoing SMTP) |
| AC-11 | 320 px: no horizontal scroll, menu operable by touch | TC-16 (kk, ru, en), TC-17, TC-18 (768, 1280) | `responsive.spec.mjs` | Passed | Playwright run 4. Emulated touch in Chrome, not a real phone. Defect D-01 found and fixed here |
| AC-12 | Tab: first stop is the skip link; visible focus everywhere | TC-19, TC-20 (kk, ru, en), pa11y-ci | `a11y.spec.mjs`, `.pa11yci.cjs` | Passed | Playwright run 4; pa11y run 2 |
| AC-13 | Images have alt text in the page language or empty alt | TC-21, pa11y-ci | `a11y.spec.mjs` | Passed (**vacuous**) | The site has no images, so nothing could fail. Re-check if a portrait is added |
| AC-14 | Unknown URL: localized 404 with link home | TC-25, TC-25b (kk, ru, en), TC-11b (root `/404.html`), pa11y `/404.html` | `errors.spec.mjs`, `content.spec.mjs`, `.pa11yci.cjs` | Passed (emulated and live) | Playwright run 4 against `scripts/serve.mjs`, plus a live check on 2026-12-02 (P-08): `/en/nope.html` returns 404 with our page (`docs/evidence/deploy-live-checks-2026-12-02.md`). The server-level 404 is the trilingual root page (one `h1`, three `h2` with `lang`, skip link; TC-11b and pa11y check it since `109e4c3`); the per-language 404 pages are only reached by direct URL |

## Other requirements checked

| Requirement | Test case(s) | Result | Evidence / caveat |
|-------------|--------------|--------|-------------------|
| FR-01, FR-08 | TC-01, TC-02, TC-03 | Passed | see above |
| FR-09 localized title, description, `lang`, hreflang | TC-11, TC-28 | Passed | Playwright run 4. Defect D-03 found and fixed |
| FR-10 form validation (client and server), localized messages | TC-13, TC-14, TC-15, TC-29 to TC-40, TC-42, TC-44 to TC-47, TC-50, TC-51 | Passed (live delivery verified once) | Client and server validation, limits, honeypot, rate limit, failure handling and the no-JavaScript result page verified on PHP 8.6.0 with `mail()` mock and fake SMTP. Real delivery through the SMTP provider was verified once on the live host by the owner on 2026-12-02 (P-12, see AC-10; the owner's screenshots are not in the repository). It is not part of the automated suite |
| FR-11 localized 404 | TC-25b | Passed (emulated) | see AC-14 |
| FR-12 animations respect reduced motion | TC-23 | Passed | Playwright run 4 |
| NFR-01 no horizontal scroll 320-1920 | TC-16, TC-18 | Passed for 320, 768, 1280 | 1920 px not tested |
| NFR-02 any page within 2 clicks | TC-05 | Passed | every page is 1 click from home |
| NFR-03 accessibility (contrast, focus, skip link, semantics) | TC-11, TC-11b, TC-19, TC-20, TC-22 (light, dark), pa11y-ci, Lighthouse | Passed | pa11y run 3 (`097337c`): 26/26 URLs, 0 errors; Lighthouse accessibility 100 (run 2, older commit). No manual screen-reader test |
| NFR-05 security | TC-24, TC-37 to TC-41, TC-43, TC-45 to TC-49, TC-52 | Partly | Verified locally: POST-only, escaping and header-injection resistance (also on the SMTP path), SMTP login only in `config.php` and never logged (TC-43, TC-46), TLS demanded for non-loopback SMTP (TC-47), vendored library pinned by hash and its folder denied by `.htaccess` (TC-48), no secrets or mock code in the shipped file, `config.php` never in `dist/`, generic errors without path leaks, CSP served by the dev server. **Verified live on 2026-12-02:** all security headers on `/en/` (P-04), http redirects to https (P-02), `config.php`, `config.php.example` and `api/vendor/...` answer 403 (P-09, P-20), no inline scripts or host-injected scripts (P-05). **Not verified:** `/.htaccess` itself and `api/vendor/.htaccess` directly, `REMOTE_ADDR` behind the host proxy (P-14), host error log content (P-21). No repository secret scan beyond the manual privacy pass |
| NFR-06 performance | Lighthouse | Passed (local) | Mobile 100 x5 runs, CLS 0.000, 18-19 KB per page. Measured on localhost without real network or gzip; re-measure on the deployed site |
| NFR-09 UTF-8, Kazakh letters | TC-11, TC-12 | Passed | Playwright run 4 |
| NFR-10 reliability without JS, links | TC-26, TC-27, TC-51, linkinator | Passed | 26 links, 0 broken; external links not checked |
| NFR-08 browser compatibility | - | **Not tested** | Chrome only |
| NFR-04 privacy | TC-10 | Partly | automated scan only; the manual pre-launch checklist in `docs/02_content_privacy.md` is still the owner's |

## Test case index (Playwright, 100 tests in the final run at commit `097337c`)
TC-01 first screen (x3) · TC-02 language switching (x6) · TC-03 remembered language · TC-04 root redirect by locale · TC-05 nav within one click (x3) · TC-06 Kazakh purity · TC-07 education (x3) · TC-08 learning (x3) · TC-09 projects (x3) · TC-10 contact and privacy (x3) · TC-11 lang/UTF-8/metadata (x3) · TC-11b root `/` and `/404.html`: one h1, three h2 with lang, skip link (x2) · TC-12 Kazakh glyphs · TC-13 invalid input (x3) · TC-14 success (x3) · TC-15 failures (x3) · TC-16 320 px (x3) · TC-17 touch menu · TC-18 768/1280 px (x2) · TC-19 skip link (x3) · TC-20 focus indicators (x3) · TC-21 alt text · TC-22 contrast (x2) · TC-23 reduced motion · TC-24 console, HTTP and CSP errors · TC-25 404 status · TC-25b localized 404 (x3) · TC-26 no JavaScript · TC-27 internal links and external allow-list · TC-28 sitemap and robots.
Server tests (real PHP, 34): TC-29 valid input (x3) · TC-30 invalid e-mail (x3) · TC-31 empty fields (x3) · TC-32 length limits · TC-33 honeypot · TC-34 rate limit (x3) · TC-35 rate-limit details · TC-36 failed send keeps quota · TC-37 POST only · TC-38 missing or invalid config · TC-39 language fallback · TC-40 output and injection · TC-41 shipped file untouched, no secrets · TC-42 browser form against real PHP · TC-43 PHP error log clean · TC-44 SMTP send · TC-45 SMTP header injection · TC-46 SMTP failures · TC-47 SMTP settings validated · TC-48 vendored PHPMailer pinned and closed · TC-49 cross-origin POSTs refused · TC-50 HTML or JSON by `Accept` · TC-51 no-JS submit (x3) · TC-52 name and message never reach headers (structural).
Tool checks: pa11y-ci (26 URLs), linkinator, Lighthouse, `check-i18n.mjs`.
