# AI exchange 08: Fixing the accepted review findings

- Exchange no.: 8
- Phase: refactoring
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Opus 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-03, NFR-04, NFR-05, FR-10, AC-10

## Exact prompt
~~~~
<pasted_content id="ff3c">
Prompt #8. Fix the accepted findings of docs/08_agentic_review_raw.md. Verify each claim in the code before changing it. One small commit per finding, with the finding ID in the message.
1. PRIV-02: replace the third-party/course mailbox and the local username path with placeholders in every file under ai-log/ (including session_*_full.md), and fix the false sentence in ai-log/05_deploy-package.md. Add a one-line note in ai-log/TEMPLATE.md that redactions were applied after the fact. Do not rewrite git history.
2. PRIV-01: change the privacy statement in content/{kk,ru,en}.json and docs/02_content_privacy.md, docs/03_design.md so they say the hashed IP is kept until the next submission after one hour has passed and is used for nothing else. Do not change the code.
3. A11Y-01: root.html and 404.html get one h1 (site name) and three h2 with lang attributes, plus a skip link. Add /404.html to .pa11yci.cjs and to TC-11.
4. SEC-02: contact.php rejects a POST when Origin is present and differs from the site's own origin, or when Sec-Fetch-Site is cross-site (generic localized error, 403). Add tests, including that a same-origin POST and a request without Origin still work.
5. A11Y-02 (corrected fix, NOT a redirect with a query string): when the request does not accept application/json, contact.php answers with a small localized HTML page (same CSP-safe styles, no inline script) with the result and a link back to the contact page. Add a no-JS submit test for kk, ru, en.
6. TEST-01: add assertions that can fail: a name with CR/LF produces a mail body line with no line break; a structural test that $name and $message never reach headers; remove the Failed to open stream allowance in TC-43.
7. TRACE-02: sync docs/05_traceability.md (FR-10 row agrees with AC-10, test index shows 92 tests and TC-29..TC-48, evidence dated against commits).
Rules: no new dependencies, no remote hosts, do not touch config.php. Run the full test suite and pa11y at the end and report the real counts and anything that failed or was skipped.
</pasted_content id="ff3c">
~~~~

## Complete response
~~~~
PRIV-02 is committed. Next is PRIV-01, the privacy wording, so I'm reading the exact sentences first.

A11Y-01's template, build and CSS edits are in. I'm now adding the root pages to pa11y and TC-11, and checking whether any existing test relied on the old `h1` links.

Nothing depends on the old markup. Adding the pa11y entry and a root-pages test next to TC-11.

A11Y-02 is passing (TC-50 and TC-51 in all three languages), so I'm committing it and moving to TEST-01.

Everything is green, but the point of TEST-01 is that these assertions can fail. I'll run two mutations on `contact.php`, then restore it.

Before writing TRACE-02 I need the real test count, so I'm running the full suite and pa11y now. I'll save both outputs as evidence with the local path redacted.

All seven findings are fixed, one commit each, with the finding ID in the message. The full suite passes at `097337c`: 100 Playwright tests passed, 0 failed, 0 skipped. pa11y passes 26 of 26 URLs, including the root `/404.html`.

Each finding was checked against the code before I changed it. For PRIV-01, cleanup does run only inside `rate_limited()`, after validation, so the old wording was wrong.

| Commit | Finding | What changed |
|---|---|---|
| `5d0f53f` | PRIV-02 | The mailbox and the username path are now placeholders in every `ai-log/` file, including the `session_*_full.md` files. The false sentence in `05_deploy-package.md` is corrected, and `TEMPLATE.md` has the redaction note. History was not rewritten. |
| `f0e1cdd` | PRIV-01 | New wording in kk, ru and en and in `docs/02` and `docs/03`. Code untouched. |
| `109e4c3` | A11Y-01 | The root `index` and `404` pages now have one `h1`, three `h2` with `lang`, and a skip link. `/404.html` is in pa11y and in a new test, TC-11b. |
| `ea9e51e` | SEC-02 | `contact.php` returns a generic localized 403 when `Origin` differs from the site's own host or `Sec-Fetch-Site` is `cross-site`. TC-49 covers the rejections and checks that same-origin and no-`Origin` posts still work. |
| `8b2c599` | A11Y-02 | Browsers get a small localized HTML page with a link back, with no inline script or style. TC-50 covers the format negotiation. TC-51 covers a no-JS submit in kk, ru and en. |
| `097337c` | TEST-01 | TC-40 and TC-45 assert that a name with CR/LF stays on one body line. TC-52 is the structural check. The `Failed to open stream` allowance is gone from TC-43. |
| `e6b84d7` | TRACE-02 | FR-10 now agrees with AC-10, the index shows 100 tests with TC-29 to TC-52, and each evidence file is dated against its commit. I added `playwright-run8-review-fixes.txt` and `pa11y-run3-review-fixes.txt`. |

- **Mutation check:** I ran two mutations on `contact.php` and reverted both. Removing the control-character stripping now fails TC-40. Putting the name into the subject fails TC-52.
- **Counts:** The suite grew from 92 to 100 tests. There are 34 server tests, and the count of 158 i18n keys is up from 157 (see the new `contact.status.back` key below).

Things you might not expect:
- **HTML versus JSON:** The HTML page is sent only when `Accept` contains `text/html` and not `application/json`. Plain `*/*` clients such as curl still get JSON, and the form's `fetch()` is unchanged.
- **New text:** I added a `contact.status.back` link text in all three languages. I also added `page.title` to the generated `messages.json`.
- **TC-42 harness:** It now forwards the request as same-origin, because the test page is on port 4173 and PHP is on 4174. Production is a single origin.
- **TC-43 alone:** It now fails if you run it by itself. It needs the earlier tests' log lines, which is what stops it passing vacuously.
- **TC-11b:** I added it next to TC-11 as a separate test rather than extending TC-11. The root page has no hreflang or canonical tags, so TC-11 doesn't fit it.
- **Lighthouse:** It was not re-run, and the traceability doc says so. Its numbers predate the SMTP, privacy-text and root-page changes.

Two copies of the old false claim remain, because they are inside records of earlier sessions:
- `ai-log/06_smtp-fix.md:110` and `session_05_full.md` (also in `session_06_full.md`) still say "the working tree has no username left". I left them as they were; correcting them is a one-line change if you want it.
- `docs/03_design.md` doesn't yet describe the origin check or the HTML result page. That is outside these seven findings.

`config.php` was not touched, nothing was installed, and no remote host was contacted.

Do you want me to correct those remaining "no username left" lines in the ai-log and add the origin check and HTML page to `docs/03_design.md`?

[USER follow-up] Yes to both. 1) Correct the remaining "no username left" lines in ai-log/06_smtp-fix.md and session_05/06_full.md: keep the original sentence and append "[corrected later: the username path was still present in these records until commit 5d0f53f]". 2) Add the origin check and the HTML result page to docs/03_design.md. One commit each. Then rebuild the deploy package with SITE_URL=https://alinurkadyr.site.je, run verify-release, and tell me the zip name and exactly which files to upload. Do not include config.php. Do not contact any remote host.

Both doc commits are done. The release is rebuilt with `SITE_URL=https://alinurkadyr.site.je`, and `verify-release` ends with `Release check OK` (41 files, 424 127 bytes). I did not contact any remote host.

- **`7239754`:** the three "no username left" lines (`06_smtp-fix.md`, `session_05_full.md`, `session_06_full.md`) keep their original sentence, with your correction text appended.
- **`5c5eb50`:** `docs/03_design.md` now has an "Origin check" row and a "Result format" row in the contact endpoint table.

**Zip:** `release/alinurkadyr-site-release-2026-12-02-r2.zip` in the project folder (full path `<project-folder>/release/alinurkadyr-site-release-2026-12-02-r2.zip`).
- Size: 131 000 bytes.
- sha256: `4404ce2af57effa7d50a524fac917e8f026189e6d2c4db70a2cb2e3e85f1e248`.
- It is git-ignored, and it is a different file from the earlier `…-2026-12-02.zip`.
- It contains no `config.php`; I checked the entry list.
- `contact.php` in it contains the origin check.

**What to upload:** unzip it on your Mac, then upload all 41 files into `htdocs/` with the same folder structure. Don't rely on the File Manager to unzip.

| Location | Files |
|---|---|
| Root | `index.html`, `404.html`, `.htaccess`, `robots.txt`, `sitemap.xml` |
| `css/` | `styles.css` |
| `js/` | `js-flag.js`, `main.js`, `redirect.js` |
| `kk/`, `ru/`, `en/` | `index`, `education`, `learning`, `projects`, `about`, `plans`, `contact`, `404` (`.html`), 8 files per language, 24 in total |
| `api/` | `contact.php`, `messages.json` |
| `api/vendor/` | `.htaccess` |
| `api/vendor/phpmailer/` | `LICENSE`, `VENDORED.txt`, `src/Exception.php`, `src/PHPMailer.php`, `src/SMTP.php` |

Some things to watch when you upload:
- **Hidden files:** there are two hidden `.htaccess` files, one in the root and one in `api/vendor/`. Make sure your upload tool includes both.
- **Everything changed:** `messages.json` has a new key, every page was rebuilt, and `contact.php`, `404.html` and `index.html` are new. Overwrite all 41 files rather than a subset.
- **`config.php`:** it is not in the zip, so the one already in `htdocs/api/` stays as it is. Don't delete or replace it, and don't upload any `config.php` or `config.php.example`.
- **Playwright:** don't run `npx playwright test` before you upload. It rebuilds `dist/` for `127.0.0.1`, although the zip is already a fixed copy.

I didn't touch the stale "(35 files)" heading in `docs/07_deploy_checklist.md`; the real count is 41.
~~~~

## Evaluation
- Output used: Seven commits 5d0f53f..e6b84d7, then 7239754 and 5c5eb50; 100 Playwright tests, pa11y 26/26
- Problems found: TC-43 fails when run alone (it needs log lines from earlier tests); TC-42 harness had to send same-origin requests; Lighthouse was not re-run; three records still said no username left
- Changes made by me: Redaction in ai-log, privacy wording in kk/ru/en, one h1 on root and 404, Origin and Sec-Fetch-Site check, HTML result page for no-JS, stronger tests, traceability synced
- Verification (tests, commands, sources): Full suite 100 passed, 0 failed, 0 skipped; two mutations of contact.php were caught by TC-40 and TC-52 and reverted; verify-release OK
- Decision: Kept the Accept-based HTML page instead of the reviewer's redirect; left the known limitations (Apache rules not tested, language list duplicated) recorded

> Note (added 2026-12-02 when the submission was assembled): in this record the line "Changes made by me" lists the changes the agent made in this session at my direction. I gave the task, reviewed the report, ran the checks on the live site and decided what was accepted.
