# T6. Defect log

Found while running the test suite on 2026-12-02. Evidence files are in `docs/evidence/`.
Status "Fixed and re-verified" means the failing check was run again after the fix and passed.

## Product defects

### D-01 Escape does not close the mobile menu when focus is on the menu button
| Field | Value |
|-------|-------|
| Found by | TC-17 (Playwright, `responsive.spec.mjs`), run 1: `#site-nav ul` stayed visible after Escape |
| Requirement | AC-11, NFR-03 (keyboard operability) |
| Severity | Medium (keyboard and screen-reader users cannot dismiss the menu with the expected key) |
| Cause | The `keydown` listener was attached to the `<nav>` element, but after tapping or activating the button focus stays on the button, which is outside the nav |
| Fix | `src/js/main.js`: the listener is on `document`; Escape closes the menu and returns focus to the button |
| Status | Fixed and re-verified (Playwright run 2 onward: TC-17 passes) |

### D-02 Layout shift on mobile (CLS 0.12) caused by the JavaScript-created menu
| Field | Value |
|-------|-------|
| Found by | Lighthouse mobile, run 1: CLS 0.124 / 0.127 on `/en/` and `/kk/`, culprit `<main>`; Performance 71 on `/en/` |
| Requirement | NFR-06 (mobile Lighthouse Performance at least 90), NFR-10 |
| Severity | Medium (page jumps while loading; CLS above the 0.1 "good" threshold) |
| Cause | `main.js` created the menu button and collapsed the nav only after the page had already been painted, so everything below the header moved |
| Fix | The button is now in the HTML (`layout.html`), hidden by CSS unless `<html class="js">`. A tiny external script `src/js/js-flag.js` sets that class before first paint, so the first paint already shows the collapsed menu. Without JS the nav stays expanded and the button stays hidden (TC-26). CSS uses `.is-open` instead of a data attribute |
| Status | Fixed and re-verified: Lighthouse run 2, mobile `/en/` x3, `/kk/`, `/ru/`: CLS 0.000, Performance 100 |
| Note | The same run-1 report also showed Total Blocking Time 1304 ms on `/en/` only (0 ms on `/kk/`). I could not reproduce it in 8 later runs and did not find a cause; I treat it as measurement noise, not as a fixed defect |
| Trade-off | If `main.js` fails to load while JS is enabled, the collapsed menu would have no handler. `js-flag.js` is a separate file; this residual risk is accepted for a static site served from one origin |

### D-03 Invalid (relative) `hreflang` links when `SITE_URL` is not set
| Field | Value |
|-------|-------|
| Found by | Lighthouse SEO audit "hreflang" failed, SEO score 90, run 1 |
| Requirement | FR-09, AC-02 (correct language metadata) |
| Severity | Low (search engines ignore or reject relative hreflang) |
| Cause | `build.mjs` emitted `hreflang` alternates even without a public base URL, so the hrefs were relative (`/ru/projects.html`) |
| Fix | `scripts/build.mjs` emits `hreflang`, `canonical`, `sitemap.xml` and `robots.txt` only when `SITE_URL` is set. Playwright builds with `SITE_URL=http://127.0.0.1:4173`; TC-11 now asserts absolute hreflang and canonical URLs, TC-28 checks sitemap and robots.txt |
| Status | Fixed and re-verified: Lighthouse run 2 SEO 100 on all pages tested |
| **Action for the owner** | The production build must be run as `SITE_URL=https://<your-subdomain> node scripts/build.mjs`. A build without it is valid but has no hreflang, canonical, sitemap or robots.txt |

### D-04 Wrong error message for a too-long name or message (found by real-PHP tests)
| Field | Value |
|-------|-------|
| Found by | TC-32 (`api.spec.mjs`), first run against PHP: name of 101 characters returned "Please enter your name." |
| Requirement | AC-09, FR-10 |
| Severity | Low (misleading message; also an over-long message returned the generic "check the highlighted fields") |
| Cause | `contact.php` reused `name_required` for a name over the limit and `status.invalid` for a message over the limit |
| Fix | New messages `validation.name_too_long` and `validation.message_too_long` in `content/{kk,ru,en}.json` (157 keys, i18n check passes); `contact.php` uses them. They reach the server through the generated `messages.json` |
| Status | Fixed and re-verified (TC-32, TC-42 pass) |

### D-05 PHP warning corrupts the JSON when the honeypot field is an array
| Field | Value |
|-------|-------|
| Found by | TC-33, run 2: `website[]=x` returned `<br /><b>Warning</b>: Array to string conversion ...` in front of the JSON |
| Requirement | NFR-05, NFR-10, FR-10 |
| Severity | Medium (any client sending an array breaks the response; on hosts that display errors it also leaks a server file path) |
| Cause | `(string) $_POST['website']` on an array |
| Fix | A non-string honeypot value now counts as a bot, with no cast (`contact.php`) |
| Status | Fixed and re-verified (TC-33, TC-40, TC-43 pass with `display_errors=1`, `E_ALL`) |

### D-06 A failed send used up the visitor's rate-limit quota
| Field | Value |
|-------|-------|
| Found by | TC-36, run 4: after failed sends the 4th attempt got 429 although no message had been delivered |
| Requirement | FR-10, R-07 (rate limit must not punish legitimate visitors) |
| Severity | Medium (three failures, for example a mail outage on the host, would lock a visitor out for an hour) |
| Cause | The rate-limit slot was recorded before `mail()` and never returned on failure |
| Fix | `rate_limited()` reports the slot it used; `rate_release()` removes it when `mail()` fails (`contact.php`) |
| Status | Fixed and re-verified (TC-36, TC-35 pass, including 6 concurrent requests giving exactly 3 accepted) |

## Test and tooling problems (not product defects)

| ID | What happened | Cause | Resolution |
|----|---------------|-------|------------|
| T-01 | TC-19 failed in run 1 (skip link `y = -64`) | The skip link slides in over 150 ms and the test measured it mid-transition | Test waits for the position to settle (`expect.poll`). The behaviour itself is correct |
| T-02 | TC-27 failed in run 3 | With `SITE_URL` set, canonical and hreflang links are absolute URLs on the test origin and were counted as "external" | Test now treats own-origin absolute URLs as internal |
| T-03 | linkinator reported 63 broken links in its second run | `dist/` had been rebuilt by Playwright with absolute `127.0.0.1:4173` URLs and no server was running | Re-run against the live local server: 26 links, 0 broken (`docs/evidence/linkinator-run2.txt`) |
| T-04 | Tooling: a safety hook blocked an `rm -rf` of a scratch folder | False positive on a temporary path | Not needed; wrote results to a fresh folder instead |
| T-05 | TC-35 failed: 3 mails received but the log held them as 1 entry | The mock sendmail appended to one log file; concurrent processes interleaved their writes | Mock now writes one file per mail. The product behaviour (exactly 3 of 6 concurrent requests accepted) was correct |
| T-06 | TC-38 failed: a rewritten `config.php` with an invalid address still gave 200 | Homebrew PHP had opcache enabled, serving a cached copy of the config | Test server starts with `opcache.enable=0`. Not a product defect; on the real host a changed config takes effect after the opcache revalidation delay (about 2 s by default) |
| T-07 | TC-42 failed: no server error shown for a 101-character name | The input has `maxlength="100"`, and Playwright `fill()` respects it, so only 100 characters were sent | Test sets the value directly to reach the server-side limit |
| T-08 | TC-42 failed: only 2 of 3 mails seen | The previous success message was still in the status element, so the assertion passed before the next request finished | Test waits for the status to become visible again |

## Open issues and limits (not fixed)

| ID | Issue | Why it is open |
|----|-------|----------------|
| O-01 | Real mail delivery is not verified: the tests use a mock sendmail. InfinityFree `mail()` may be limited or land in spam | Needs the real host; test a message after deployment (AC-10) |
| O-05 | Tested only on PHP 8.6.0 and the built-in server. The host runs PHP 8.3 (as stated by the owner): not tested, the code uses nothing newer than PHP 7.4. The host's `php.ini`, mail settings and the client IP seen behind its proxy are unknown | Check the host's PHP version in its control panel; if all visitors share one proxy IP the rate limit would count them together |
| O-02 | `npm audit` reports 2 moderate advisories in `glob` and `minimatch` (transitive, via pa11y-ci / linkinator) | They are dev-only tools and never reach `dist/`. `npm audit fix` was not run to avoid changing the lock file without review |
| O-03 | The Kazakh and Russian texts and the one repeated skills line have not been reviewed by a native second reader | Owner task (R-02 in the requirements risks) |
| O-04 | Only Chrome was used; Firefox, Safari, Edge and real phones were not tested | NFR-08 is not verified |
