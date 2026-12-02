# AI exchange 09: Design polish after the user test

- Exchange no.: 9
- Phase: refactoring, testing
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Opus 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-03, NFR-06, AC-11, D-09

## Exact prompt
~~~~
<pasted_content id="aa8c">
Prompt #9. A real user test (docs/evidence/manual-checks-2026-12-02.md) found that the visual design is unattractive, although all tasks worked. Do a light visual polish, not a redesign. Treat it as a finding: add a defect entry to docs/06_defects.md (source: user test, severity low/medium, status fixed after verification) and update docs/05_traceability.md.
Goals: a clearer visual hierarchy and a more modern, friendly look. Ideas to evaluate yourself: one accent colour, a calm header with the site name, better type scale and line length, more spacing, project/education items as cards, clearer buttons and links, a subtle footer. Keep it dependency-free.
Hard rules: WCAG AA contrast must still pass (pa11y), visible focus styles stay, no inline scripts or styles (CSP), no new fonts from remote hosts, no JS frameworks, responsive at 320 px and 1440 px, all three languages (kk text is longer: check no overflow), do not touch contact.php, config.php, content text or the privacy statement. Do not contact any remote host and do not deploy.
Before changing anything save screenshots of ru/index, ru/projects, ru/contact at 390 px and 1440 px to docs/evidence/design-before/ (no personal data on screen). After the change save the same views to docs/evidence/design-after/ and write a 5-line summary of what changed and why in docs/evidence/design-polish-2026-12.md.
Run the full Playwright suite and pa11y and report real counts (previous baseline: 100 tests, 26/26 pa11y URLs). One small commit per logical change. Rebuild the release zip with SITE_URL=https://alinurkadyr.site.je, run verify-release, and tell me the zip name and sha256.
</pasted_content id="aa8c">
~~~~

## Complete response
~~~~
Reading the project's design docs, CSS and templates before taking the "before" screenshots.

Still reading: checking which markup the PHP result page and the tests depend on, so the CSS changes can't break them.

Starting the local server on the current (unchanged) build to capture the "before" screenshots.

Before screenshots are saved (6 files). Now picking the accent palette: checking contrast ratios of the candidate colours numerically before writing the CSS.

Palette passes everywhere (lowest: links on page background 5.25:1, input border 4.55:1). Checking the requirements doc for the right requirement ID before I start the CSS.

Starting the CSS in three stages, one commit each: (1) accent colour and colour tokens, (2) header and footer, (3) type scale, spacing and cards. First, the "before" screenshots get their own commit.

Stage 1 looks right (teal buttons and links, white cards on a light grey page). Running the UI test files before committing it.

Stage 1 committed (`c82135b`). Stage 2: header (brand mark, nav pills, language switch) and the footer.

Header and footer look calmer, and at 390 px the header still fits on one row. Running the UI tests for stage 2.

Verifying a claim in that commit message (one header row at 375 px) with a layout measurement script, plus overflow checks for all three languages.

The row metric was flawed (it compared top edges of elements with different heights). Switching to vertical centres.

Big improvement. One flaw: project cards ending with the tag list get extra bottom space (the list's margin). I'll fix that after checking the other views.

[USER follow-up] [Image: original 320x2336, displayed at 274x2000. Multiply coordinates by 1.17 to map to original image.]

About and 404 look right; the sticky footer will fix the mid-screen footer. Applying the five refinements.

[USER follow-up] [Image: original 390x2138, displayed at 365x2000. Multiply coordinates by 1.07 to map to original image.]

The open menu, root page and no-JS result page look right, except the result page's status box touches the button below it (margin). Fixing that and the focused-invalid border.

Stage 3 committed (`dbcf97a`). Next, a separate commit adding 1440 px to TC-18, so the 1440 requirement is covered by the suite rather than only by my one-off script.

Now the "after" screenshots, same script and settings as "before".

After screenshots saved. Before writing the summary (it needs real counts), I'll run the full suite and pa11y. Checking the format of the previous evidence files first.

Preview server stopped (exit 143 is the expected SIGTERM). Running the full Playwright suite as configured: it builds and serves on its own, and starts real PHP for the server tests.

Full suite: 101 passed, 0 failed, 0 skipped, 0 flaky (34 of them against real PHP 8.6). Now pa11y against the same build.

Updating the traceability doc. First checking the Chrome version, since the doc's header names it.

Two more rows need it: AC-11 lists TC-18 widths, and NFR-06's page-weight figure predates the bigger stylesheet.

All 9 commits are in and the tree is clean. Last step: the release build for `https://alinurkadyr.site.je`. Stopping the local server, then checking how the r2 zip was laid out so r3 matches.

Server stopped (exit 143 again expected). r2 was 41 files plus 9 directory entries, zipped from inside `dist/`. Building and verifying the release the same way.

The zsh glob broke my last grep (verify-release already covers that check), so re-running it quoted, plus a final status check.

Release verified. Last check: which files actually differ from the r2 zip already on the host. This confirms `contact.php` is byte-identical and tells you what changed.

The polish is finished in 7 commits, and all checks pass with the counts below. Nothing was deployed and no remote host was contacted. `contact.php`, `config.php`, the content files and the privacy statement were not changed.

**What changed:** only [styles.css](src/css/styles.css), plus the favicon colour in `layout.html`.
- **Colour:** one teal accent for links, buttons, the focus ring and the current page. The page is light grey with white cards, and there is a matching dark theme.
- **Header:** a calm white header with the site name, a small accent mark, navigation "pills" and a quieter language switch.
- **Type and spacing:** bigger name and page titles, a short accent line under each title, and more space between sections.
- **Cards:** projects, learning, plans, education and the contact form sit on cards. Technologies are shown as soft labels, and the footer is smaller.

**Test results**
- **Playwright:** 101 passed, 0 failed, 0 skipped. That is your 100-test baseline plus one new test: TC-18 now also runs at 1440 px. 34 of the tests ran against real PHP 8.6.
- **pa11y:** 26 of 26 URLs, 0 errors.
- **Also clean:** the i18n check (158 keys) and linkinator (26 links, 0 broken).
- **Kazakh overflow:** a one-off script loaded every page in kk, ru and en at 7 widths from 320 to 1440 px, in light and dark mode, including the contact page with all errors showing. Nothing overflowed in any of the 378 cases. The script is not part of the test suite.

**Release**
- **Zip:** `release/alinurkadyr-site-release-2026-12-02-r3.zip` (not tracked by git)
- **sha256:** `074d763ac3445c7f28cb819987ebb65d4bfaab5743c42317a167e7dc3093f435`
- **Contents:** 132 315 bytes, 41 files, no `config.php`; verify-release ended with `Release check OK`. Compared with r2, only `css/styles.css` and the 24 language pages differ, and `contact.php` is byte-identical.

| Commit | Change |
|---|---|
| `8c31d7f` | Before screenshots |
| `c82135b` | Accent colour, buttons, links, favicon |
| `7a87763` | Header and footer |
| `dbcf97a` | Type scale, spacing, cards, form |
| `e78fe0c` | TC-18 also at 1440 px |
| `6b12170` | After screenshots and [the 5-line summary](docs/evidence/design-polish-2026-12.md) |
| `79ac21f` | D-09 in [06_defects.md](docs/06_defects.md), traceability, test output files |

**Worth knowing**
- **D-09 status:** it is marked Fixed after the regression checks. The entry says plainly that nobody re-tested whether the design now looks attractive.
- **Lighthouse:** not re-run. The stylesheet grew from 7.6 KB to 12.2 KB, and the traceability doc notes this.
- **Narrow phones:** at 320 and 360 px the menu button still drops to a second row, as it did before. From 375 px up the header fits on one row.
- **Host cache:** the host caches files for 30 days (check P-04). You and earlier visitors may keep seeing the old CSS until a hard reload, so check the uploaded site in a private window.

Should I add a version tag to the stylesheet link so returning visitors get the new CSS despite the host's 30-day cache?

[USER follow-up] Yes. Add a content-hash version to the stylesheet and script links (css/styles.css?v=<first 8 hex chars of the sha256 of the file>, same for js/*.js), generated at build time, no new dependencies. Update tests and verify-release if they depend on the exact URLs, add a test that the version in the HTML matches the file, and keep CSP and the no-inline rule. Then rebuild the release as r4 (r3 is superseded), run verify-release and the full suite and pa11y, and report counts, zip name and sha256. Do not deploy and do not contact any remote host.

Adding build-time content hashes to the asset links. First, finding every place that references the asset URLs: templates, tests, verify-release, the server and the PHP page.

No test or verify-release check depends on the exact asset URLs; only the two templates and `contact.php` contain them. Checking how TC-27 collects links, and whether `.htaccess` sets any caching.

Versions match `shasum` for all four files. The HTML has no unversioned asset links and no inline script, style or handlers. Running the UI tests before committing the build change.

TC-53 passes. Checking that it can actually fail, with two mutations of the served build: a changed stylesheet (stale version) and one page with an unversioned link.

Both mutations make TC-53 fail with clear messages, and it passes again after a clean rebuild. Committing the test.

Next, verify-release. It checks file paths, not URLs, so nothing broke. But it is the gate for the uploaded build, which the Playwright test never sees, so I'm adding the same version check there.

verify-release passes on the production build and catches both mutations: 26 pages flagged for the stale stylesheet, one for the unversioned script. Committing.

Now the full suite. Stopping my server first so Playwright builds and serves the committed state itself.

Run 10: 102 passed, 0 failed, 0 skipped, 0 flaky (34 against real PHP, TC-53 included). The exit-143 notice is my preview server being stopped. Now pa11y on the same build.

pa11y: 26/26 URLs, 0 errors. linkinator: 26 links, 0 non-200. i18n: 158 keys. Saving the evidence files and updating the traceability and design docs.

The NFR-03 row still names pa11y run 4 as its latest evidence; pointing it at run 5, and listing verify-release among the tool checks.

Docs committed (`3cc3f06`). Building the r4 release with the production URL.

API Error: Your computer went to sleep mid-response. The response above may be incomplete.

r4 is built and verified. One last check: the file-level difference from r2, which is what is live now.

Stylesheet and script URLs now carry a content hash, all checks pass, and the release is rebuilt as r4. Nothing was deployed and no remote host was contacted.

**What changed**
- **Build:** [build.mjs](scripts/build.mjs) adds `?v=` plus the first 8 hex characters of each file's sha256 to `css/styles.css` and the three `js/*.js` files. This covers the 24 language pages and the root index and 404 pages. It uses only Node's built-in `node:crypto`; there is no inline code and the CSP is unchanged.
- **Existing tests:** none depended on the exact URLs. TC-27 already requests every stylesheet and script URL, and the local server ignores the query string, so they pass unchanged.
- **New test TC-53** ([errors.spec.mjs](tests/errors.spec.mjs)): on all 26 HTML pages, every stylesheet and script link must have the `?v=` form, and the version must equal the hash of the file the server returns. I made sure it can fail: a stylesheet changed after the build fails it, and so does a single link with the version removed.
- **verify-release** ([verify-release.mjs](scripts/verify-release.mjs)): it didn't depend on the URLs either. I added the same version check anyway, because the Playwright suite never sees the production build. It fails on a stale or missing version, and it caught both test mutations.

**Results**
- **Playwright:** 102 passed, 0 failed, 0 skipped, 0 flaky. That is the previous 101 plus TC-53; 34 of the tests ran against real PHP.
- **pa11y:** 26 of 26 URLs, 0 errors.
- **Also passing:** linkinator (26 links, 0 broken) and the i18n check (158 keys).

**Release r4**
- **Zip:** `release/alinurkadyr-site-release-2026-12-02-r4.zip`
- **sha256:** `c57ed2bbc5a68827f45540dbf884b234eac83393570b828892aa2be0a7417d15`
- **Contents:** 133 028 bytes, 41 files, no `config.php`. verify-release ended with `Release check OK`; the versions are `styles.css?v=e9b2bd26`, `js-flag.js?v=0b31eb9a`, `main.js?v=aecdce80` and `redirect.js?v=b945d40c`.
- **Compared with r2 (live now):** 27 files differ, `css/styles.css` and all 26 HTML pages, so upload all 41 again. The r3 zip is still in `release/`; don't upload it.

There are 4 new commits, ending with `3cc3f06`: build, test, release check, and the design and traceability docs.

**Two limits**
- **`contact.php`:** its no-JavaScript result page still links `/css/styles.css` without a version, because I left that file alone.
- **Cached HTML:** versioning only helps once a browser fetches the new HTML. The host's 30-day cache header was also seen on the `/en/` page (P-04), so someone with an old page cached may keep seeing it until it expires or they reload.

Should I add a `Cache-Control: no-cache` rule for HTML pages to `.htaccess`, to be checked on the host after you upload?
~~~~

## Evaluation
- Output used: docs/evidence/manual-checks-2026-12-02.md (user test finding); commits 8c31d7f..3cc3f06; Playwright 102 passed, pa11y 26/26
- Problems found: The row metric for the header layout was flawed and was redone; the host caches files for 30 days, so asset versions only help once the new HTML is fetched; contact.php result page still links the unversioned stylesheet
- Changes made by me: One teal accent, light and dark theme, header and footer, type scale, cards; content hashes on stylesheet and script links; TC-18 at 1440 px; TC-53; version check in verify-release
- Verification (tests, commands, sources): Layout checked in kk/ru/en at 7 widths in light and dark mode (378 cases, no overflow); TC-53 failed on two mutations and passed after rebuild; full suite and pa11y re-run
- Decision: Accepted a light polish instead of a redesign; rejected a Cache-Control rule in .htaccess because Apache rules cannot be tested locally; D-09 left as fixed without re-testing how attractive the design is

> Note (added 2026-12-02 when the submission was assembled): in this record the line "Changes made by me" lists the changes the agent made in this session at my direction. I gave the task, reviewed the report, ran the checks on the live site and decided what was accepted.
