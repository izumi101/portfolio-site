# T8. Agentic review (raw findings)

Date: 2026-12-02. Reviewer: Claude Code (Opus 5.5), acting as an independent reviewer.
Scope: the committed tree at `8638c5c` (branch `main`, working tree clean).

Rules followed: read-only review. This file is the only file written in the repository. Nothing was installed, and no remote host or the live site was contacted. To run things, I extracted the committed tree (`git archive HEAD`) into a scratch folder outside the repository, linked the existing `node_modules`, and set `TMPDIR` to that scratch folder. Builds, test runs, pa11y and the mutation experiments all ran there, so the repository's `dist/` and `test-results/` were not touched.

Method: I read every file under `src/`, `scripts/` and `tests/`, plus `content/*` and the documents under `docs/`, and compared each document claim with the code and with what I could run.

Severity: **high** = a requirement is broken, or a real security or privacy exposure exists. **medium** = a real weakness, or a document claims something the code or tests do not support. **low** = a minor issue, hygiene, or wording.

Findings where a document claims more than the code or tests support are marked **⚠ OVERCLAIM**.

Privacy note for this file: it refers to the third-party mailbox and the local macOS username without writing them out (`k***@gmail.com`, `/Users/<username>`). Writing them here would publish them again.

---

## 0. What I ran (evidence base)

| Command (run in scratch copy) | Result |
|---|---|
| `node scripts/check-i18n.mjs` | `i18n check OK: 157 keys identical in kk, ru, en; 0 TODO(Ali) marker(s)`, 2 warnings (`about.skills.items[0]` identical to EN in kk and ru) |
| `node scripts/build.mjs` (no `SITE_URL`) | `Build OK: 24 language pages + root index/404 -> dist/`, warns that canonical/hreflang/sitemap are skipped |
| `TMPDIR=<scratch> npx playwright test` (PHP 8.6.0 present, Chrome channel) | **92 passed (47.7 s)**. This confirms the "92/92" claim for HEAD |
| `npx pa11y-ci --config .pa11yci.cjs` against `scripts/serve.mjs` | **25/25 URLs passed**. The root `/404.html` is not in the URL list |
| Mutation M1: in `contact.php`, `clean()` returns its input unchanged and `json_encode` loses the `JSON_HEX_*` flags; then I ran TC-29, TC-30, TC-40 and TC-45 | **6 passed, 1 failed**. The only failure was the bad-UTF-8 assertion (`api.spec.mjs:286`). Every header-injection and "not echoed" assertion still passed (see TEST-01) |
| `git log -p --all` scans for e-mail addresses, password/key/token assignments, phone patterns, `config.php` | No credentials and no `config.php` ever committed. A third-party mailbox and the local username are still present (see PRIV-02) |
| `grep -c '<h1' dist/index.html dist/404.html` | `3` and `3` (see A11Y-01) |

---

## 1. Security

### SEC-01 (medium) The rate limit uses `REMOTE_ADDR`, and the host sits behind a reverse proxy
- **File:** `src/php/contact.php:255` and `:259`
- **Evidence:** `$ip = (string) ($_SERVER['REMOTE_ADDR'] ?? 'unknown');` is the only client identity used. The live evidence shows a proxy in front of Apache: `server: openresty`, and the host appends `?i=1` (`docs/evidence/deploy-live-checks-2026-12-02.md`, P-04). Check P-14 ("REMOTE_ADDR") is **Not run** (`docs/07_deploy_checklist.md`, results table). O-05 in `docs/06_defects.md` names the same risk.
- **Why it matters:** if every visitor arrives with the proxy's IP, the limit becomes **3 messages per hour for the whole site**. Anyone can then disable the only contact channel for an hour with 3 valid POSTs, and legitimate visitors get 429.
- **Fix:** run P-14 (log `REMOTE_ADDR` and `HTTP_X_FORWARDED_FOR` once from a temporary file, then delete it). If the IP is shared, trust the first `X-Forwarded-For` hop only when `REMOTE_ADDR` belongs to the host's proxy range. Also add a separate global cap (for example 30 per hour) so a shared key cannot lock everyone out.

### SEC-02 (medium) No origin check: any website can submit the form
- **File:** `src/php/contact.php:191-197` (the only request checks are method and size)
- **Evidence:** the endpoint does not check `Origin`, `Referer` or `Sec-Fetch-Site`. The CSP `form-action 'self'` (`src/static/.htaccess:33`) only restricts forms on *our own* pages, not forms on other sites that post to us. I sent a POST with `Origin: https://evil.example` to the local server. It was accepted for routing (503 is the stub's reply, not a rejection).
- **Why it matters:** a third-party page can make its visitors' browsers post messages. Each visitor has a different IP, so the per-IP limit does not help, and the owner's mailbox and SMTP quota get flooded. The recipient is fixed, so this is not an open relay.
- **Fix:** reject the POST when `Origin` is present and is not the site's origin, or when `Sec-Fetch-Site` is `cross-site`. Add a test for it.

### SEC-03 (low) Weak defaults when `salt` or `rate_dir` is missing from `config.php`
- **File:** `src/php/contact.php:256-257`, `src/php/config.php.example:11,24`
- **Evidence:** `$salt = (string) ($config['salt'] ?? __FILE__);` falls back to the script path, which is predictable. `rate_dir` falls back to `sys_get_temp_dir()`, and in the example `rate_dir` is commented out. A placeholder salt `CHANGE-ME-to-a-long-random-string` is also accepted.
- **Why it matters:** an IPv4 address hashed with a known salt can be reversed in seconds by trying all 2³² addresses. On shared hosting the system temp folder may be readable by other tenants. In that case the "hashed IP" privacy promise (PRIV-01) gives little protection.
- **Fix:** answer with the generic 500 when `salt` is missing, shorter than 32 characters, or starts with `CHANGE-ME`. Make `rate_dir` required and outside `htdocs`. Add both cases to TC-38.

### SEC-04 (low) `.htaccess` rules other than the headers are never tested automatically
- **Files:** `src/static/.htaccess:11,17-22,38-46`; `scripts/serve.mjs:22-25,46-49`; `src/php/vendor/.htaccess`
- **Evidence:** `serve.mjs` reads only the `Header always set` lines from `.htaccess`. Its 403 rule is its own regex, `/(^|\/)(config\.php(\.example)?|\.ht[^/]*)$/`, which does not cover the `.md|.mjs|.log|.bak|.sql` part of `FilesMatch`. The 404 handling and the absence of an HTTPS redirect are hard-coded. Files under `api/vendor/` are served with status 200 locally. TC-48 only checks that the vendor `.htaccess` *text* contains `Require all denied`. No test sends a request for `config.php`, `.htaccess` or `api/vendor/*` (a grep for such requests in `tests/` returns nothing).
- **Why it matters:** if `FilesMatch`, `ErrorDocument` or the rewrite were deleted or mistyped, every automated test would still pass. Only the manual live checks P-02, P-08, P-09 and P-20 cover these rules.
- **Fix:** add a small Apache-config test: run `httpd -t` in CI, or run a short Docker `httpd` with `AllowOverride All` and request the blocked paths. At least make `serve.mjs` derive its 403 list from the `FilesMatch` regex, so the two cannot drift apart.
- ⚠ **OVERCLAIM:** `scripts/serve.mjs:2` says it "serves dist/ like the Apache setup would", and `docs/05_traceability.md` (environment line) says it "applies the `.htaccess` security headers". Only the second part is true: the headers come from `.htaccess`, and everything else is re-implemented by hand.

### SEC-05 (low) No HSTS
- **File:** `src/static/.htaccess:27-34`
- **Evidence:** `Strict-Transport-Security` is absent. `docs/03_design.md:91` says this is deliberate.
- **Why it matters:** a visitor's first `http://` request can be intercepted before the 301. The risk is accepted and documented, so this is informational.
- **Fix:** after the HTTPS redirect has been stable for a while, add `max-age=300`, then increase it. Leave out `includeSubDomains` and `preload`, because the owner does not control `site.je`.

### SEC-06 (low) The size check trusts `Content-Length`
- **File:** `src/php/contact.php:195`
- **Evidence:** `if ((int) ($_SERVER['CONTENT_LENGTH'] ?? 0) > MAX_BODY_BYTES)`. A chunked request without `Content-Length` skips this check. PHP's `post_max_size` and the per-field limits still apply.
- **Fix:** none needed beyond documenting it. Optionally, also check `strlen` of each raw field before calling `clean()`.

### SEC-07 (info) No secrets in the repository or its history
- **Evidence:** I scanned all history for `smtp_pass|password|api_key|secret|token` assignments. The only hits are the placeholders `YOUR-APP-PASSWORD` and `TODO-app-password…` and the test value `dummy-smtp-password-not-real`. `git log --all --name-only` has no `config.php`. `.gitignore` covers `config.php` and `**/config.php`. TC-41 confirms `config.php(.example)` is not in `dist/`.
- **Conclusion:** the claim "no secrets in the repository" (NFR-05, ADR-06) is **supported**.

### SEC-08 (info) Output escaping and mail header handling are correct by construction
- **Files:** `contact.php:177-182, 266, 274-282`; `scripts/build.mjs:19-20, 78`
- **Evidence:** visitor values reach mail headers only through `Reply-To`, after `FILTER_VALIDATE_EMAIL`. Name and message go only into the plain-text body. The JSON never echoes input. Templates escape everything except `{{{content}}}` (`layout.html:39`), which is already-rendered template output.
- **Caveat:** these properties come from the code's structure. The tests do not enforce them (TEST-01).

---

## 2. Privacy

### PRIV-01 (medium) "Kept for at most one hour" is not what the code does ⚠ OVERCLAIM
- **Files:** `content/en.json:236` (and the same statement in kk/ru), `docs/02_content_privacy.md` §2 and §6, `docs/03_design.md:74`; code in `src/php/contact.php:48-59, 259`
- **Evidence:** the published statement says "a scrambled (hashed) form of your IP address is kept for at most one hour". The design document says "entries older than one hour are deleted on every request". In the code, cleanup runs only inside `rate_limited()`. That function is called at line 259, *after* validation and after the config check. So 405 responses, 413 responses, honeypot hits, invalid input and a broken config never trigger cleanup. With no further valid submission, an `rl_<sha256>` file holding timestamps stays on disk indefinitely. TC-35 (`api.spec.mjs:186-195`) shows that deletion happens only when a new valid request arrives.
- **Why it matters:** this is a public statement about personal data (an IP hash, see SEC-03), and it is not accurate.
- **Fix:** either change the wording ("deleted at the next submission after one hour; never used for anything else") in all three languages and in both documents, or move cleanup to the top of the script so every request does it. Neither change guarantees deletion while there is no traffic. To guarantee it, name the files by hour bucket so stale data is never *read*, and say so in the statement.

### PRIV-02 (medium) The redactions were undone by the ai-log ⚠ OVERCLAIM
- **Files:** `ai-log/04_contact-tests.md:57-58,120`, `ai-log/05_deploy-package.md:14,33`, `ai-log/06_smtp-fix.md:110`, `ai-log/session_03_full.md`…`session_06_full.md`
- **Evidence:**
  - Commit `a1ac838` ("redact … the third-party mailbox in the plan") removed the course submission mailbox (`k***@gmail.com`) from `docs/00_plan.md`. `git grep` shows it is back, verbatim, in **5 ai-log files** in the current tree.
  - The local username path `/Users/<username>` occurs **19 times in 7 ai-log files** (`git grep -c`).
  - `ai-log/05_deploy-package.md:33` claims "no file in the working tree contains it any more". That is false.
  - `docs/05_traceability.md` ("Evidence redaction") correctly says that history was not rewritten.
- **Why it matters:** the owner decided these items should not be published, and the repository will be submitted or shared.
- **Fix:** replace both values with placeholders in the ai-log files, and correct the sentence in `05_deploy-package.md`. Decide explicitly whether history rewriting is needed. It probably isn't for a username, but for the third party's address the owner should decide.

### PRIV-03 (low) Exact employment start date published
- **File:** `content/en.json:161` (`"period": "11 September 2025 – present"`), and the same in kk/ru
- **Evidence:** the facts file allows it (`content/facts.md`, Work).
- **Why it matters:** an exact start day plus employer plus department is useful material for social engineering. Month and year carry the same professional information.
- **Fix:** owner decision. Suggest "September 2025 – present".

### PRIV-04 (low) The privacy documents describe a contact model that was not built ⚠ OVERCLAIM
- **File:** `docs/02_content_privacy.md:63` (risk control "mailto fallback"), `:77` ("Primary: dedicated public e-mail alias … shown as text and `mailto:` link"); `docs/01_requirements.md:47` (R-07 mitigation "mailto fallback")
- **Evidence:** ADR-04 (`docs/03_design.md:113`), `content/facts.md` (Contact) and `main.js:101` ("no mailto address is exposed") all say there is no `mailto:`. TC-10 asserts its absence. The content inventory in `02_content_privacy.md` §1 still lists C-01…C-13 as `TODO`, although the content exists. The §4 pre-launch checklist is entirely unchecked.
- **Fix:** update §1, §4 and §5 of `02_content_privacy.md` and R-07. Have the owner tick the checklist, or say explicitly that it is still open.

### PRIV-05 (low) Destination mailbox may not be the "dedicated alias"
- **Evidence:** P-12 notes say the message lands in "Письма себе" (Sent to myself) "because sender and recipient are the same account". `docs/02_content_privacy.md` §2 requires a dedicated alias, not the main private address.
- **Fix:** owner check. I could not verify this (the server `config.php` is outside the repository).

---

## 3. Accessibility

### A11Y-01 (medium) The root pages have three `<h1>`, no skip link and no description, and the root 404 is what visitors actually get
- **Files:** `src/templates/root.html:13-18`; `src/static/.htaccess:11` (`ErrorDocument 404 /404.html`)
- **Evidence:** `grep -c '<h1' dist/index.html dist/404.html` gives `3` and `3`. `root.html` has no skip link and no `<meta name="description">`. Every real 404 on the server is the trilingual root page. The per-language `/xx/404.html` pages, which TC-25b and pa11y check, are reachable only by direct URL (also noted in `docs/05_traceability.md`, AC-14). `.pa11yci.cjs:4-5` checks `/` but not `/404.html`. TC-11's "single h1" check covers only `/{lang}/…` pages.
- ⚠ **OVERCLAIM:** `AGENTS.md` ("one `<h1>` per page") and `docs/03_design.md:68` ("`<main>` with one `<h1>`").
- **Why it matters:** with three top-level headings, screen-reader users don't get one clear page title. A broken link sends every visitor to a page that no test checks.
- **Fix:** make one visually neutral `<h1>` (the site name) with three `<h2 lang="…">` entries, and add `/404.html` to `.pa11yci.cjs` and TC-11. Alternatively, make `ErrorDocument` language-aware (`/kk/` → `/kk/404.html`) with `<If>` blocks or a rewrite.

### A11Y-02 (medium) Without JavaScript, sending the form shows a raw JSON page
- **Files:** `src/templates/contact.html:3` (`method="post" action="/api/contact.php" novalidate`); `src/php/contact.php:21` (always `application/json`)
- **Evidence:** without JS, the browser posts the form normally and displays `{"ok":true,"message":"…"}` or `{"ok":false,…,"errors":{…}}` as plain text, with no page, no navigation and no link back. TC-26 (`errors.spec.mjs:28-47`) only checks the form's attributes and never submits. NFR-10 ("missing JS … does not break reading") and FR-10 ("shows localized error and success messages") are therefore only met when JS is on.
- **Fix:** when `Accept` does not include `application/json`, answer with a 303 redirect to `/{lang}/contact.html?sent=1` (or `?error=…`) and render a localized message for that state. Add a no-JS submit test.

### A11Y-03 (low) Language links are announced as two-letter codes
- **File:** `src/templates/layout.html:25`
- **Evidence:** the link text is `KK`/`RU`/`EN`, and the full name is only in `title`. Most screen readers do not announce `title` on links that have text.
- **Fix:** `<span aria-hidden="true">KK</span><span class="visually-hidden">Қазақша</span>`, or add `aria-label="{{name}}"`.

### A11Y-04 (low) The status message is announced twice
- **File:** `src/js/main.js:69-73`, `contact.html:39`
- **Evidence:** the element has `role="status"` (a live region) and also receives focus via `status.focus()`. Many screen readers then read it twice.
- **Fix:** keep only one: either the live region without focus, or focus with `role` removed.

### A11Y-05 (low) No manual assistive-technology test
- **Evidence:** `docs/05_traceability.md` NFR-03 row: "No manual screen-reader test". AC-13 is vacuous (no images). It is honestly reported, so this is not an overclaim. NFR-03 "Passed" rests on automated tools only.
- **Fix:** a 10-minute VoiceOver pass on `/kk/contact.html` (form errors, menu, language switch), recorded in the evidence folder.

---

## 4. Internationalization (kk / ru / en)

### I18N-01 (low) Untranslated English fragments in kk and ru
- **Files and evidence (my scan of every string):**
  - `content/kk.json:128` and `content/ru.json:128`: `"Redis caching"` (English word in both)
  - `content/kk.json:101`: "generic view-лер мен viewset-тер"; `:113`: "**Midterm** кезеңінде…" (capitalised English word that starts a Kazakh sentence)
  - kk/ru `home.plans.text` and `plans.items[1].text`: "junior backend"
  - `learning.items[0].title`: "Cybersecurity Essentials". This is a course proper name, which is acceptable.
- **Why it matters:** AC-04 requires "no English or Russian placeholder text". TC-06 (`content.spec.mjs:6-21`) checks only 19 hard-coded UI words, so it cannot catch any of these. `check-i18n.mjs:70` flags only strings longer than 25 characters that are *identical* to English.
- **Fix:** translate "caching" (kk "Redis кэштеу", ru "кэширование в Redis") and "Midterm" (kk "аралық бақылау", ru "промежуточный контроль" or "мидтерм"). Add `backend`, `junior`, `full-stack` and `e-mail` to `content/glossary.md` with the chosen form. Make the identical-string check flag short strings too, with an allow-list for technology names.

### I18N-02 (medium) The Kazakh text has not been reviewed by a human, and the glossary is unconfirmed
- **Files:** `content/glossary.md:19` ("Ali: review and correct the Kazakh column yourself; machine-generated Kazakh must be checked."); `docs/06_defects.md` O-03
- **Evidence:** risk R-02 is rated **High likelihood** in `docs/01_requirements.md:42`. Its mitigation ("manual review of every KK string; glossary; second reader") is still open. The glossary has 11 entries and none for the technical loanwords used on the site.
- **Why it matters:** "Passed" for AC-04 rests on automated checks that cannot judge language quality (the traceability document says so).
- **Fix:** an owner or native-speaker review of `kk.json` (157 keys), recorded with a date in `docs/06_defects.md`, and the glossary note removed afterwards.

### I18N-03 (low) The server's built-in fallback messages differ from the content files
- **File:** `src/php/contact.php:224-229`
- **Evidence:** the fallbacks `'Invalid e-mail'`, `'Invalid message'` and `'Message too short'` differ from `content/en.json` ("Please enter your e-mail." and so on). They are used only when `messages.json` is missing (TC-39 accepts any non-empty value).
- **Fix:** copy the EN strings from `en.json`, or have the build generate a PHP constant.

### I18N-04 (info) What I verified as correct
- Key parity: the i18n check passes with 157 keys, and every template string comes from JSON. A grep for literal text between tags in `src/templates/*.html` finds no hard-coded text.
- `lang` and UTF-8 on every language page (TC-11). Localized `<title>` and description, all unique (TC-11).
- `messages.json` is generated from the same bundles (`build.mjs:132-139`).

---

## 5. Requirements traceability (FR/NFR/AC vs tests vs code)

### TRACE-01 (medium) FR-04 and FR-06 have no acceptance criterion and no test; FR-04 is only partly met
- **Evidence:** `docs/01_requirements.md` maps AC-05 to FR-02, AC-06 to FR-03 and AC-07 to FR-05. **FR-04 (About: interests, achievements, extracurricular) and FR-06 (Plans) have no AC.** `docs/05_traceability.md` has no row for either, and no test asserts their content (TC-05 only checks navigation). FR-04 asks for "extracurricular activities". `src/templates/about.html` has sections for interests, work, skills and achievements, and **none** for extracurricular activities. `content/facts.md` lists none ("DEFAULT: no other achievements listed").
- **Fix:** add AC-15 (About) and AC-16 (Plans) with tests like TC-07. For FR-04, either add an "Extracurricular" section (owner facts needed, `TODO(Ali)`) or record a requirement change.

### TRACE-02 (medium) The traceability document contradicts itself on AC-10 and on test counts ⚠ OVERCLAIM
- **File:** `docs/05_traceability.md`
- **Evidence:**
  - Row AC-10 (line 52) says "**Passed on the live host**… Delivery … verified". Row FR-10 (line 64) says "Real mail delivery not verified (see AC-10)".
  - The heading at line 77 says "Test case index (Playwright, **64 tests** in the final run)", while the summary and my run show **92**. TC-29…TC-48 are missing from the index.
  - The "Final" pa11y and Lighthouse evidence (`pa11y-run2.txt`, `lighthouse-run2.txt`, commit `ba5ba31`) predates the SMTP change (`e237661`) and the privacy-text change (`90eb240`). For pa11y I re-ran it at HEAD: 25/25, so the result still holds. Lighthouse was not re-run.
- **Fix:** make the FR-10 row agree with AC-10 (live delivery verified once, by the owner, from screenshots that are not in the repository). Update the index to 92 and add TC-29…48. Date each evidence file against the commit it ran on.

### TRACE-03 (low) NFR-07 has no row; NFR-01 and NFR-06 are only partly covered
- **Evidence:** NFR-07 (maintainability) is absent from the "Other requirements" table. NFR-01 is tested at 320, 768 and 1280 px but not 1920 (this is acknowledged). NFR-06 ("each page under 500 KB"): my measurement gives 45 KB for all EN HTML plus CSS and JS, so it is easily met, but Lighthouse covered only the home and contact pages. NFR-08 is not tested (acknowledged).
- **Fix:** add an NFR-07 row (evidence: this review plus the `build.mjs` structure), and a 1920 px case in TC-18.

### TRACE-04 (low) Stale statements in documents ⚠ OVERCLAIM (stale)
- `docs/03_design.md:77`: the request flow ends in "`mail()`". The live path is SMTP (ADR-08).
- `docs/03_design.md:116`: ADR-04's cons are about `mail()` only.
- `docs/03_design.md:155`: "Risks, not yet verified on the host: the free host may block outgoing SMTP ports". P-12 has verified this (an *under*claim).
- `README.md:7`: "Status: … implementation in progress". `docs/01_requirements.md:135-136`: the iteration log is still `TODO`.
- `README.md:26`, `AGENTS.md:26-29`: `npx serve dist` (not a dependency, ignores `.htaccess`; the project has `npm run serve`). `npx pa11y-ci` without `--config .pa11yci.cjs` (the config would not be picked up). `npx lighthouse … --preset=desktop` (Lighthouse is **not** in `package.json` devDependencies, although `README.md` and `AGENTS.md` list it as one, and NFR-06 asks for *mobile*). `npx linkinator dist --recurse` against a `SITE_URL` build yields the false positives described in T-03.
- **Fix:** align the commands with `package.json` scripts, and add `lighthouse` to devDependencies (after owner approval, per hard rule 5) or remove it from the list.

---

## 6. Test gaps and tests that cannot fail

### TEST-01 (medium) The header-injection and "never echoed" assertions cannot fail (shown by mutation)
- **Files:** `tests/api.spec.mjs:84,93,268-283,360-376`
- **Evidence:** in Mutation M1, I disabled control-character stripping in `clean()` and removed all `JSON_HEX_*` flags. TC-29, TC-30, TC-45 and the injection parts of TC-40 **still passed**. Only the bad-UTF-8 assertion (`:286`) failed. The reason: `name` and `message` are never placed in a header, so `Bob\r\nBcc: …` in those fields cannot produce a header whatever `clean()` does. The JSON never contains user input, so "input must not be echoed" is vacuous. TC-40's title, "headers cannot be injected", is true by construction, not because the test proves it.
- **Why it matters:** the tests give a false sense that sanitisation is verified. A future change that puts `$name` into the `From` display name or the subject would be caught only if someone writes a new test.
- **Fix:** add one assertion per invariant that *can* fail: (a) after a name containing `\r\n`, assert the mail body line `Name: …` contains no line break; (b) add a structural test that greps `contact.php` to show that `$name` and `$message` never appear in `setFrom`, `Subject` or `$headers`; (c) send a name containing `<` and assert the raw JSON bytes contain `<`, if escaping is meant to be relied on. Otherwise drop the claim.

### TEST-02 (medium) No test of the actual Apache rules (see SEC-04)
- The HTTPS redirect, `FilesMatch`, `ErrorDocument` and the vendor deny are never requested in any automated test. The local server re-implements 403 and 404 itself.

### TEST-03 (low) TC-12 "Kazakh letters render as real glyphs" is a weak oracle
- **File:** `tests/content.spec.mjs:105-123`
- **Evidence:** it compares canvas pixels of each letter with the pixels of `U+10FFFF`. Chrome falls back to any installed font that has the glyph, so this passes on any desktop that has *some* Cyrillic-extended font, and it says nothing about visitors' devices. It could only fail on a machine with no such font at all.
- **Fix:** keep it, but describe it honestly ("on the test machine"). NFR-09 needs the live and device checks (P-15 is partial).

### TEST-04 (low) TC-21 is vacuous (acknowledged), and TC-43 depends on test order
- TC-21 (`a11y.spec.mjs:52-63`): the site has no images, so the check cannot fail. The traceability document says so.
- TC-43 (`api.spec.mjs:457-465`) inspects the error log "of the whole run". It is placed last in a serial file. Run alone (`-g TC-43`), it passes vacuously. Its allow-list also ignores `Failed to open stream`, which would hide a real `fopen` problem in the rate limiter (those calls use `@`, so this mostly matters for future code).
- **Fix:** in TC-43, assert that the log has at least the expected number of `smtp send failed` lines (proof that the run happened), and remove the `Failed to open stream` exception.

### TEST-05 (low) Missing tests for real behaviours
- No-JS form submission (A11Y-02).
- Cross-origin POST (SEC-02).
- Shared proxy IP (SEC-01).
- Retention of the rate-limit file without traffic (PRIV-01).
- `salt` missing or placeholder (SEC-03).
- Root `/404.html` content and accessibility (A11Y-01).
- `build.mjs` template engine and `check-i18n.mjs`: no unit tests. If `checkI18n` stopped reporting missing keys, nothing would fail, because the current bundles are consistent. One fixture test with a deliberately broken bundle would cover it.
- FR-04 and FR-06 content (TRACE-01).
- TC-22 contrast runs only on `en` pages, not on the root pages.

### TEST-06 (low) The suite depends on the local Chrome install
- `playwright.config.mjs:10` defaults to `channel: 'chrome'`, and `.pa11yci.cjs:13` hard-codes a macOS Chrome path. Results are not reproducible on Linux CI without overrides. Document `PW_CHANNEL=""` and `PA11Y_CHROME` in the README.

---

## 7. Maintainability of `scripts/build.mjs` and `src/`

### MAINT-01 (medium) Languages and page lists are duplicated in seven places
- **Evidence:**
  - `LANGS`: `scripts/check-i18n.mjs:8`, `src/js/redirect.js:3`, `tests/helpers.mjs:3`, `.pa11yci.cjs:5`, `scripts/verify-release.mjs:28`
  - `PAGES`: `scripts/build.mjs:14`, `tests/helpers.mjs:4`, `.pa11yci.cjs:4`, `scripts/verify-release.mjs:29`
  - The magic numbers `21`, `63` and `6` in `verify-release.mjs:33,52` and `errors.spec.mjs:83-84`
- **Why it matters:** adding a page or a language takes about seven coordinated edits. A missed one goes unnoticed: pa11y would simply not check the new page.
- **Fix:** keep `languages` and `pages` in `content/site.json` (it already has `languages`) and import them everywhere. Generate `redirect.js`'s list during the build.

### MAINT-02 (low) Template engine edge cases
- **File:** `scripts/build.mjs:47-69, 79-81`
- **Evidence:**
  - `lookup` uses `head in stack[k]`, so inherited names resolve: `{{constructor}}` or `{{toString}}` would render function source instead of failing.
  - `{{#if …}}` uses a non-strict lookup (`strict = false`), so a typo such as `{{#if canonicl}}` silently drops the block. This is exactly the kind of failure that produced D-03.
- **Fix:** use `Object.hasOwn(scope, head)` and own-property checks for path parts. Make `#if` strict about *unknown* names while still treating falsy values as false.

### MAINT-03 (low) Language-switch href logic is duplicated and hard to read
- **File:** `scripts/build.mjs:161`
- **Evidence:** `` href: `/${l.code}/${is404 ? '404' : name === 'index' ? '' : name}${name === 'index' ? '' : '.html'}` `` re-implements `hrefFor` (`:104`), with a special case for 404.
- **Fix:** `href: is404 ? `/${l.code}/404.html` : hrefFor(l.code, name)`.

### MAINT-04 (low) `serve.mjs` and `.htaccess` can drift (see SEC-04)

### MAINT-05 (low) `contact.php` repeats the rate-file path and parsing
- **File:** `src/php/contact.php:60-67` and `:89-94`
- **Evidence:** `rate_limited` and `rate_release` each build `'/rl_' . hash('sha256', $salt . '|' . $ip)` and parse the file slightly differently (`array_filter` before or after `intval`).
- **Fix:** one helper for the file path and one for reading timestamps.

### MAINT-06 (info) Positive observations
- `build.mjs` has no dependencies, and the i18n check runs before anything is written.
- Unknown placeholders fail the build (`strict` lookup). `config.php` is excluded by a filter with a test (TC-41). Content is fully separated from templates.
- `contact.php` uses `strict_types` and validated SMTP settings, refuses plaintext SMTP to non-loopback hosts, sets both connect and reply timeouts (D-08), and logs only short redacted reasons.

---

## 8. Places where documents claim more than the code or tests support (summary)

| # | Document and location | Claim | Reality |
|---|---|---|---|
| 1 | `content/*.json` privacy text; `docs/03_design.md:74` | IP hash "kept for at most one hour"; "deleted on every request" | Deleted only at the next *valid* submission after an hour (PRIV-01) |
| 2 | `ai-log/05_deploy-package.md:33` | "no file in the working tree contains it any more" | 19 occurrences of the username in 7 ai-log files; the redacted mailbox is back in 5 files (PRIV-02) |
| 3 | `docs/05_traceability.md:52` vs `:64`, `:77` | AC-10 delivery verified / FR-10 not verified; "64 tests" | Contradictory; the suite has 92 (TRACE-02) |
| 4 | `AGENTS.md`, `docs/03_design.md:68` | One `<h1>` per page | Root `index.html` and `404.html` have 3 (A11Y-01) |
| 5 | `scripts/serve.mjs:2` | Serves "like the Apache setup would" | Only the headers come from `.htaccess`; 403, 404 and the redirect are hand-written or missing (SEC-04) |
| 6 | `tests/api.spec.mjs:268` title | "headers cannot be injected" (tested) | Name and message never reach headers; the assertions cannot fail (TEST-01) |
| 7 | `docs/02_content_privacy.md:63,77`; `docs/01_requirements.md:47` | `mailto` primary contact or fallback | No `mailto` anywhere, by decision (PRIV-04) |
| 8 | `README.md`, `AGENTS.md` | Lighthouse is a dev dependency; `npx serve dist`, `npx pa11y-ci` | Lighthouse is not in `package.json`; those commands differ from the tested setup (TRACE-04) |
| 9 | `docs/03_design.md:77,116` | Contact flow uses `mail()` | SMTP via PHPMailer when `smtp_host` is set (TRACE-04) |
| 10 | `docs/05_traceability.md` AC-14 "Passed" | Localized 404 | The server-level 404 is the trilingual root page, which has no tests and no pa11y check; the localized pages are reached only directly (caveat already noted, but the test targets the wrong page) |

---

## 9. The 10 most important findings

1. **SEC-01 (medium):** the rate limit keys on `REMOTE_ADDR` behind a proxy. If the IP is shared, three messages silence the contact form for everyone. P-14 has not been run.
2. **PRIV-01 (medium, overclaim):** the published privacy statement ("at most one hour") does not match the code. Stale IP-hash files persist until the next valid submission.
3. **PRIV-02 (medium, overclaim):** the third-party mailbox and the local username were redacted from the documents but are republished in the ai-log files, and a log entry says the opposite.
4. **A11Y-02 (medium):** without JavaScript, the form leads to a raw JSON page. FR-10 and NFR-10 hold only with JS, and TC-26 never submits.
5. **SEC-02 (medium):** no Origin or Fetch-Metadata check, so any website can make its visitors post to the endpoint.
6. **TEST-01 (medium):** the injection and escaping tests cannot fail (mutation M1: 6 of 7 still passed with sanitising and JSON escaping removed).
7. **A11Y-01 (medium, overclaim):** the trilingual root and 404 pages have three `<h1>` and no skip link. The root 404 is the one real visitors see, and no test or pa11y run covers it.
8. **SEC-04 / TEST-02 (low to medium):** no automated test exercises the real `.htaccess` rules (HTTPS, `FilesMatch`, `ErrorDocument`, vendor deny). The local server re-implements them by hand.
9. **TRACE-01 (medium):** FR-04 (About, including extracurricular activities, which is not implemented) and FR-06 (Plans) have no acceptance criterion, no test and no traceability row.
10. **I18N-02 / I18N-01 (medium/low):** the Kazakh text and glossary are explicitly unreviewed (R-02 is rated High likelihood). English fragments ("Redis caching", "Midterm", "junior backend") pass every automated check.

---

## 10. What I could not verify

- **Anything on the live site or host**, by instruction. That includes the real headers, the HTTPS redirect status code, `.htaccess` behaviour on InfinityFree, the PHP 8.3 runtime, `REMOTE_ADDR` behind the proxy, the host error log, whether the host's anti-bot step (the appended `?i=1`) sets a cookie (relevant to "does not use cookies for tracking"), and the contradiction between P-05 ("the host redirects [blocked/404 URLs] to errors.infinityfree.net") and P-08 ("404 with our page"). For all of these I relied on `docs/evidence/deploy-live-checks-2026-12-02.md` and `docs/07_deploy_checklist.md`.
- **Real mail delivery (P-12) and the mailbox configuration** (PRIV-05). The owner's screenshots are not in the repository.
- **Lighthouse**: not re-run (it is not installed as a dev dependency, and I did not install anything). The scores are taken from evidence that predates the last code commit.
- **The root `/404.html` with pa11y**: my single-URL `pa11y` call failed to launch Chrome, and I did not change its configuration.
- **Translation quality.** I flagged English fragments and loanwords, but I am not a native Kazakh reviewer. Whether the Kazakh and Russian phrasing is natural and correct needs a human (O-03).
- **Cross-browser and real-device behaviour** (NFR-08), and **screen-reader behaviour** (A11Y-04 is inferred from common screen-reader behaviour, not tested).
- **Whether facts are true.** I checked that the site content matches `content/facts.md`, and it does. I cannot check whether the facts themselves are accurate.
- **`npm audit`**: not re-run (it needs the network). O-02 in `docs/06_defects.md` reports 2 moderate dev-only advisories.
