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

## Test and tooling problems (not product defects)

| ID | What happened | Cause | Resolution |
|----|---------------|-------|------------|
| T-01 | TC-19 failed in run 1 (skip link `y = -64`) | The skip link slides in over 150 ms and the test measured it mid-transition | Test waits for the position to settle (`expect.poll`). The behaviour itself is correct |
| T-02 | TC-27 failed in run 3 | With `SITE_URL` set, canonical and hreflang links are absolute URLs on the test origin and were counted as "external" | Test now treats own-origin absolute URLs as internal |
| T-03 | linkinator reported 63 broken links in its second run | `dist/` had been rebuilt by Playwright with absolute `127.0.0.1:4173` URLs and no server was running | Re-run against the live local server: 26 links, 0 broken (`docs/evidence/linkinator-run2.txt`) |
| T-04 | Tooling: a safety hook blocked an `rm -rf` of a scratch folder | False positive on a temporary path | Not needed; wrote results to a fresh folder instead |

## Open issues and limits (not fixed)

| ID | Issue | Why it is open |
|----|-------|----------------|
| O-01 | `contact.php` has never been executed: PHP is not installed on the development machine | Cannot be tested locally without installing PHP; must be tested on the host (see traceability, AC-10) |
| O-02 | `npm audit` reports 2 moderate advisories in `glob` and `minimatch` (transitive, via pa11y-ci / linkinator) | They are dev-only tools and never reach `dist/`. `npm audit fix` was not run to avoid changing the lock file without review |
| O-03 | The Kazakh and Russian texts and the one repeated skills line have not been reviewed by a native second reader | Owner task (R-02 in the requirements risks) |
| O-04 | Only Chrome was used; Firefox, Safari, Edge and real phones were not tested | NFR-08 is not verified |
