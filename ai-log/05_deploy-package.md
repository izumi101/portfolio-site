# AI exchange 05: Release build, verification and deploy checklist

- Exchange no.: 5
- Phase: deployment
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Sonnet 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-05, NFR-10, AC-14

## Exact prompt
~~~~
<pasted_content id="88d5">
Yes to both, working tree only, history untouched:
1. Replace /Users/<username> with ~ in docs/evidence/ (keep the raw output otherwise unchanged and note this redaction in docs/05_traceability.md).
2. In docs/00_plan.md replace the third-party e-mail with "the course submission mailbox from the assignment slides".
Then:
3. Record the subdomain decision in docs/03_design.md (ADR-05): the site will live at https://alinurkadyr.site.je (name-based, no student ID), on InfinityFree, PHP 8.3, mod_rewrite and .htaccess enabled.
4. Build the release with SITE_URL=https://alinurkadyr.site.je and tell me exactly what to upload to htdocs (list of files; config.php must NOT be uploaded, I create it on the server by hand). Do not deploy and do not connect to any remote system.
5. Write docs/07_deploy_checklist.md: steps to upload via File Manager, delete index2.html, create config.php on the server, then post-deploy checks with expected results: HTTPS and redirect from http, curl -I security headers, CSP errors in the browser console, every language and page, 404, test contact message and delivery, REMOTE_ADDR as seen behind the host proxy (via phpinfo), Kazakh letters. Add a results table I can fill in with date, result and screenshot name.
Report honestly what you could not verify.
</pasted_content id="88d5">
~~~~

## Complete response
~~~~
Release build is verified: 35 files, 147,756 bytes, no `config.php`, no local addresses. Writing the deploy checklist now.

My own redaction note reintroduced the username it was removing. Rewording it.

The release for `https://alinurkadyr.site.je` is built and checked, and the deploy checklist is written. I deployed nothing and connected to no remote system.

## Redactions (working tree only, history untouched)
- **Evidence files:** `/Users/<username>` became `~` in `docs/evidence/` (13 occurrences in 9 files); nothing else in them changed. The redaction note in `docs/05_traceability.md` doesn't repeat the username, and no file under `docs/` or `src/` contains it any more. **Correction (2026-12-02, finding PRIV-02):** the original wording said no file in the working tree contained it, which was false: the `ai-log/` files still held the username and a third-party mailbox. They were redacted afterwards (placeholders `/Users/<username>` and `<third-party-mailbox>`); git history was not rewritten.
- **Plan file:** the third-party mailbox in `docs/00_plan.md` now reads "the course submission mailbox from the assignment slides".
- **Still in history:** the old commits still contain the original paths and the mailbox.
- **Left as is:** temp-folder paths like `/private/var/folders/...` in the evidence files, since they hold no username.

## ADR-05
`docs/03_design.md` now records the decision: `alinurkadyr.site.je`, name-based, no student ID, on InfinityFree, PHP 8.3 with `mod_rewrite` and `.htaccess`. I marked those host facts as "as stated by Ali", not verified. It also lists the risks: you don't control DNS for `site.je`, HTTPS and `.htaccess` behaviour are unconfirmed, and PHP 8.3 is untested.

## Release build
I added `scripts/verify-release.mjs` (read-only) and ran it. It reports 35 files and 147,756 bytes, `Release check OK`:
- `config.php` and `config.php.example` are not in `dist/`.
- There are no local addresses, e-mail addresses or `TODO(Ali)` markers.
- Canonical links, hreflang, the sitemap (21 URLs) and robots.txt all match your address.

**Upload the contents of `dist/` to `htdocs/`** (not the `dist` folder itself), keeping the structure:
- `.htaccess` (hidden file: in Finder press Cmd+Shift+., and check it shows up in the File Manager)
- `index.html`, `404.html`, `robots.txt`, `sitemap.xml`
- `css/styles.css`
- `js/js-flag.js`, `js/main.js`, `js/redirect.js`
- `api/contact.php`, `api/messages.json`
- `kk/`, `ru/`, `en/`, each with `index`, `education`, `learning`, `projects`, `about`, `plans`, `contact` and `404` `.html` (24 files)

**Do not upload:** `config.php`, `config.php.example`, `node_modules`, `tests`, `docs`, `content`, `src`, `scripts`, `.git`, `package*.json` or any `.md`.

**Don't run `npx playwright test` between the build and the upload.** The tests rebuild `dist/` for `127.0.0.1` and would overwrite the release. If you do, rebuild with `SITE_URL=https://alinurkadyr.site.je node scripts/build.mjs`.

## `docs/07_deploy_checklist.md`
It covers:
- the build and verify commands and an optional local zip backup;
- the upload tree and the "do not upload" list;
- steps to delete `index2.html` and create `api/config.php` by hand (template with placeholders, `openssl rand -hex 32` for the salt);
- 19 post-deploy checks (P-01 to P-19), each with how to run it and the expected result;
- a results table to fill in with date, result, screenshot name and notes.

The checks cover HTTPS and the http redirect, `curl -I` headers, CSP errors, all 21 URLs, the 404 page, blocked `config.php`, a real test message and delivery, `REMOTE_ADDR` behind the host proxy, and the Kazakh letters.

For the proxy-IP check I used a short temporary script that prints only the relevant values and tells you to delete it right after, instead of a full `phpinfo()`. A full dump would list the server configuration publicly while the file exists.

## What I could not verify
- **Host behaviour:** HTTPS for this subdomain, the HTTPS redirect, the headers, the custom 404 and blocking of `config.php` (all depend on the host and are not tested).
- **Mail delivery:** whether the host's `mail()` accepts and delivers a message from `no-reply@alinurkadyr.site.je`.
- **PHP 8.3:** the endpoint was tested on PHP 8.6.0 only; the code uses nothing newer than PHP 7.4.
- **Client IP:** what IP the rate limit sees behind the host's proxy.
- **Host bot check:** `curl` may hit the host's JavaScript or cookie check; the checklist says to read headers from the browser's DevTools Network tab if that happens.

Everything is committed in small commits (latest `064627d`).

Please confirm one thing before you upload: should I add a pre-upload "dry run" step that also compares file sizes against the checklist, or is the printed file listing enough for you?
~~~~

## Evaluation
- Output used: Release build with SITE_URL, verify-release script, zip without config.php, deploy checklist P-01..P-19
- Problems found: verify-release failed when run without SITE_URL; running the tests overwrites dist/ with a localhost build
- Changes made by me: I rebuilt with SITE_URL=https://alinurkadyr.site.je and re-ran verify-release; I uploaded the files to InfinityFree; I created api/config.php on the server by hand
- Verification (tests, commands, sources): verify-release: Release check OK; the site opens on the host; /api/config.php answers 403
- Decision: Accepted
