# AI exchange 07: Independent agentic review of the repository

- Exchange no.: 7
- Phase: review
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Opus 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-03, NFR-05, NFR-04, FR-10, AC-04

## Exact prompt
~~~~
<pasted_content id="e708">
You are an independent reviewer of this repository. Do not trust the docs: verify every claim against the code and the tests.
Rules: read-only. Write exactly one file, docs/08_agentic_review_raw.md. Do not modify anything else, install nothing, and do not connect to any remote host or the live site.
Review: security (contact.php, .htaccess, CSP, secrets, git history), privacy (what personal data is published or stored), accessibility, i18n correctness (kk/ru/en content, untranslated strings), requirements traceability (FR/NFR/AC vs tests vs code), test gaps and tests that cannot fail, maintainability of scripts/build.mjs and src/.
For each finding give: ID, severity (high/medium/low), file and line, evidence (quote or command output), why it matters, and a suggested fix. Mark clearly any place where a document claims more than the code or tests support. End with the 10 most important findings and anything you could not verify.
</pasted_content id="e708">
~~~~

## Complete response
~~~~
Reviewing security and privacy so far; now reading content bundles and tests.

Read code and tests; now checking the docs' claims (traceability, defects, design, evidence).

Now checking the deploy/live evidence and the password-replacement story, then the README/design claims.

Code and docs read. Now running the build and test suite in an isolated scratch copy (so the repo's `dist/` and `test-results/` stay untouched).

92/92 pass. Now a few mutation experiments in the scratch copy to see which tests can actually fail.

Tests and mutation checks done. One more verification: re-running pa11y against the HEAD build (scratch copy) since the committed evidence predates later commits.

I wrote the review to [docs/08_agentic_review_raw.md](docs/08_agentic_review_raw.md). It's the only change in the repo (`git status` shows just that file), and I committed nothing.

**What I checked by running it:** I extracted the committed code into a separate scratch folder and ran everything there, so your `dist/` and `test-results/` weren't touched.
- The i18n check passes with 157 keys.
- The build works.
- All 92 Playwright tests pass, including the 28 that run against real PHP.
- pa11y passes 25/25 pages.
- There are no secrets anywhere in the git history, and `config.php` was never committed.

**Top 10 findings:**
1. **Rate limit may cover the whole site:** the limit counts messages per IP, but the host sits behind a proxy. If every visitor shows up with the proxy's IP, anyone can block the form for an hour with three messages. Check P-14 was never run.
2. **Privacy statement is wrong (the docs claim more than the code does):** it says the hashed IP is "kept for at most one hour". In the code, old entries are only deleted when the next valid message arrives, so they can stay on disk indefinitely.
3. **Redactions were undone:** the course mailbox and your local username were removed from the docs, but they appear again in the `ai-log/` files. One log entry even says no file contains them any more.
4. **Form without JavaScript:** submitting it shows a raw JSON page instead of a message, and no test ever submits the form with JS off.
5. **No origin check:** any other website can make its visitors' browsers post to `contact.php`.
6. **Injection tests can't fail:** I turned off the input cleaning and the JSON escaping in `contact.php`, and 6 of the 7 related tests still passed. Name and message never go into mail headers, so those assertions prove nothing.
7. **Root pages break the one-heading rule:** the language-choice page and the 404 page have three `<h1>` each and no skip link. That 404 is the one real visitors see, and no test or pa11y run covers it.
8. **`.htaccess` rules aren't tested:** the HTTPS redirect, the blocked files, the custom 404 and the vendor-folder block are never requested by any test. The local test server copies only the security headers and imitates the rest by hand.
9. **About and Plans have no acceptance criteria and no tests:** the About page also has no extracurricular section, although FR-04 asks for one.
10. **Kazakh text not reviewed:** the Kazakh text and glossary are still marked as needing your review. English words like "Redis caching", "Midterm" and "junior backend" pass every automated check.

The report also lists 10 places where a document claims more than the code or tests support, plus the stale docs and commands.

**Not verified:**
- Anything on the live site, since you told me not to connect to it.
- Real mail delivery.
- Lighthouse, which isn't installed as a dev dependency.
- pa11y on the root 404 page, because my one-off run couldn't start Chrome.
- Whether the Kazakh and Russian wording reads naturally; that needs a native speaker.

The report doesn't write out the mailbox or your username; it masks them so it doesn't publish them again.
~~~~

## Evaluation
- Output used: docs/08_agentic_review_raw.md: findings PRIV-01, PRIV-02, A11Y-01, A11Y-02, SEC-02, TEST-01, TRACE-02
- Problems found: SEC-01 relied on outdated evidence (P-14 had since passed); the suggested fix for A11Y-02 cannot work on a static page
- Changes made by me: I checked the main claims in the repository myself; I decided which findings to accept, correct or reject
- Verification (tests, commands, sources): I re-checked PRIV-01, PRIV-02, A11Y-01, SEC-02, TEST-01 and TRACE-02 with grep on the repository; SEC-01 was refuted by the live P-14 result
- Decision: Accepted 6, corrected 1 (A11Y-02), rejected 2 (SEC-01, PRIV-03); the rest recorded as known limitations
