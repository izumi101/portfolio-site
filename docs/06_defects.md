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

### D-07 PHP mail() is blocked by the free host: the contact form cannot deliver
| Field | Value |
|-------|-------|
| Found by | **Manual test on the live site** (2026-12-02): the endpoint answered `send_failed`. Our automated tests could not detect it: they use a mock `sendmail_path` that always succeeds, so a host that disables or blocks `mail()` was never simulated |
| Requirement | FR-10, AC-10 |
| Severity | High (the only contact channel does not work on the live site) |
| Cause | InfinityFree blocks PHP `mail()`. `contact.php` behaved as designed (generic localized error, 502 `send_failed`, visitor slot given back, see D-06) |
| Fix | ADR-08: send through an external SMTP account with vendored PHPMailer 6.12.0 when `smtp_host` is configured (`contact.php`, `config.php.example`, build copies `vendor/`, `vendor/.htaccess` denies web access). The `mail()` path stays as fallback |
| Status | **Fixed and verified on the live host** (2026-12-02, P-12): after uploading the SMTP build and adding the `smtp_*` keys to the server `config.php`, the owner sent a message from the live form; the success text was shown (2.07 s) and the message arrived in the target mailbox through the external SMTP provider (port 465, SSL). The host does allow outgoing SMTP. Locally verified earlier against a fake SMTP server (TC-44 to TC-48) |
| Lesson | A mock that cannot fail in the way production fails proves little: the tests now also cover refused connections, rejected logins, a TLS-only server, and a server that never answers |

### D-08 SMTP reply timeout was 300 seconds, not 10 (found by the new SMTP tests)
| Field | Value |
|-------|-------|
| Found by | TC-46 (hang case): a server that accepts the connection but never answers kept the request open for 30 s until PHP stopped it with an HTML "Fatal error: Maximum execution time" and HTTP 200 |
| Requirement | FR-10, NFR-10 |
| Severity | Medium (visitor waits half a minute and the response is not the expected JSON) |
| Cause | PHPMailer's `Timeout` only limits connecting; waiting for each server reply is controlled by `SMTP::$Timelimit`, which defaults to 300 s |
| Fix | `contact.php` also sets `getSMTPInstance()->Timelimit = 10` and raises PHP's time limit to 45 s as an upper bound |
| Status | Fixed and re-verified (TC-46: the hang case now ends with 502 `send_failed` in about 10 s) |

### D-09 Visual design judged unattractive in the user test
| Field | Value |
|-------|-------|
| Found by | **User test T6 with another person** (2026-12-02, `docs/evidence/manual-checks-2026-12-02.md`): the participant completed all four tasks without help, but said more than once that the visual design is not attractive. No automated check can detect this |
| Requirement | NFR-02 (usability, checked by the manual user test); risk R-04 (own visual identity). Constraints that had to hold: NFR-01 (320 px and 1440 px), NFR-03 (WCAG AA contrast, visible focus), ADR-02 (handwritten CSS, no framework), ADR-07 (strict CSP, no inline code), NFR-07 (no dependencies) |
| Severity | Low/Medium: low for function (no task failed and the participant did not get stuck), medium for the purpose of a personal site, whose first impression is part of what it is for |
| Cause | The first stylesheet was deliberately minimal: black, white and grey, one link blue, plain-text navigation, projects separated only by thin lines, little difference between heading and text sizes, and wide empty margins at 1440 px. It met the accessibility rules but gave little visual hierarchy or identity |
| Fix | Light polish, not a redesign. Only `src/css/styles.css` and the favicon colour in `src/templates/layout.html` changed; markup, content text, the privacy statement, scripts, `contact.php` and `config.php` did not. One accent colour (teal) with light and dark tokens; a calm white header (site name with an accent mark, navigation as pills, quiet language switch); a clearer type scale and more spacing; projects, learning, plans, education, home highlights and the contact form as cards; technology pills; filled and outlined buttons; a smaller footer that stays at the bottom. Commits `c82135b`, `7a87763`, `dbcf97a`; TC-18 extended to 1440 px in `e78fe0c`. Summary: `docs/evidence/design-polish-2026-12.md` |
| Verification | Before and after screenshots of ru index, projects and contact at 390 and 1440 px (`docs/evidence/design-before/`, `design-after/`; Playwright with local Chrome, light mode, full page). Every colour pair the stylesheet uses was computed: text at least 4.5:1 (lowest 5.25:1, links on the page background), input borders and the focus ring at least 3:1, in light and dark mode. A one-off layout script (not part of the suite) loaded the 8 pages in kk, ru and en at 320, 360, 375, 390, 768, 1280 and 1440 px in light and dark mode, the contact page also with every field error shown (378 page states): no horizontal scroll and no element outside the viewport or wider than its box; the header fits on one row from 375 px, the navigation on one row from 768 px. Playwright run 9 at `e78fe0c`: **101 passed, 0 failed, 0 skipped** (`docs/evidence/playwright-run9-design-polish.txt`). pa11y run 4: **26/26 URLs, 0 errors** (`pa11y-run4-design-polish.txt`). linkinator: 26 links, 0 broken (`linkinator-run3-design-polish.txt`) |
| Status | **Fixed**, after the verification above (2026-12-02). **Not verified:** whether the participant or other visitors now find the design attractive; there was no second user test. Lighthouse was not re-run (the stylesheet grew from 7 561 to 12 197 bytes) |

**Follow-up (2026-12-04, prompt #11): visual redesign.** The owner asked for a stronger result than the light polish: a dark theme with one violet accent, a starfield behind the hero, mono eyebrows, cards and timelines (design section 7 in `docs/03_design.md`). Four commits: `2604fcc`, `c94c370`, `5282db4`, `25bc5bd`. Content, facts, `contact.php`, `config.php`, `.htaccess` and the privacy statement did not change; 9 UI strings were added to `content/*.json` (167 keys, was 158). Verified: Playwright run 12 at `25bc5bd`: **115 passed** (103 earlier tests, TC-18 changed on purpose, 12 new TC-55 tests); pa11y run 7: 26/26 URLs, 0 errors; linkinator run 6: 26 links, 0 broken; direct axe-core run: 0 violations. **Deviation:** axe-core cannot measure contrast over a canvas or a gradient ("needs review"), so with the owner's approval pa11y caps needs-review results at warning on the language pages only, and the gap is covered by TC-55 (worst-case pixel behind every text element) and `scripts/axe-needs-review.mjs` (`docs/evidence/axe-needs-review-run7.txt`). **Not verified:** whether visitors find the new look attractive (no second user test); Lighthouse (not installed, so not run, mobile performance of the new CSS and starfield is unmeasured; transferred size is about 44 KB uncompressed for the heaviest page); Kazakh letters in the mono stack on Windows, Android and Linux (only macOS/Menlo was checked); real phones and browsers other than Chrome.

### D-10 Mobile performance regression after the redesign (found by Lighthouse)
| Field | Value |
|-------|-------|
| Found by | Lighthouse mobile run by the owner on `/en/` after the redesign (commit `c5cfb67`): Performance 80, TBT 880 ms, main thread 2.1 s (was 100) |
| Requirement | NFR-06 (mobile performance 90 or more) |
| Severity | Medium: the page rendered fast (FCP and LCP 1.0 s, CLS 0) but blocked the main thread |
| Cause | **Not reproduced on the developer machine** (mobile `/en/` 100, TBT 0; 100 also at 6x and 10x CPU slowdown). Measured instead: at a 10x slowdown the starfield canvas accounts for about 800 of 1343 ms main-thread work; header blur, glow gradient, progress bar and reveal were within noise (`docs/evidence/lighthouse-run3-diagnosis.txt`). The starfield started right after first paint and drew 220 stars at 30 fps on a full-size canvas, which on a slower device falls inside the blocking-time window. This link is inferred, not proven |
| Fix | Commit `ceca6f0` (`src/js/main.js` only): start after load and an idle moment, static first frame, at most 90 stars and DPR 1 below 768 px, stars batched into 6 alpha buckets. TC-55 unchanged and passing |
| Verification | Median of 3, mobile and desktop, `/en/`, `/en/projects.html`, `/kk/contact.html`: Performance 100 everywhere, TBT 0 to 2 ms (`lighthouse-run3-redesign.txt`). Playwright run 13: 115 passed; pa11y run 8: 26/26; linkinator run 7: 26 links |
| Status | **Fixed as far as measurable here.** **Not verified:** the owner's machine (the 80 was not reproduced, so a re-run there is needed to confirm); real phones and a real network |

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
| T-09 | TC-44 failed on the first SMTP run: expected `charset=UTF-8` | PHPMailer writes `charset=utf-8` in lower case | Assertion made case-insensitive; the message was correct |

## Open issues and limits (not fixed)

| ID | Issue | Why it is open |
|----|-------|----------------|
| O-01 | Real mail delivery: **verified on 2026-12-02 (P-12)** through the external SMTP provider from the host; a second message with the Kazakh letters was delivered intact at 15:12 after the app password was replaced. The message lands in the "Письма себе" folder because sender and recipient are the same account | Closed; keep as a known limitation in the report |
| O-05 | The code was tested on PHP 8.6.0 and the built-in server; the host runs PHP 8.4.28 (read from a temporary script on 2026-12-02, `docs/evidence/deploy-live-checks-2026-12-02.md`). The live form works on it. The client IP seen behind the host proxy was verified (P-14): it is the real visitor address | Closed for the live host; other PHP versions are not tested |
| O-02 | `npm audit` reports 2 moderate advisories in `glob` and `minimatch` (transitive, via pa11y-ci / linkinator) | They are dev-only tools and never reach `dist/`. `npm audit fix` was not run to avoid changing the lock file without review |
| O-03 | The Kazakh and Russian texts were read by the owner (a native speaker of both) on 2026-12-02 and nothing needed changing. There was no independent second reader, so risk R-02 is reduced, not removed | Accepted limitation: self-review only |
| O-04 | Automated tests use Chrome only. The owner checked the live site manually in Safari (Mac, iPhone) and Chrome (Mac) on 2026-12-02. Firefox, Edge and Android were not tested | NFR-08 is partly verified |
