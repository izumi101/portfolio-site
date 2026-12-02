# AI exchange 04: Real PHP tests of contact.php and privacy/secrets pass

- Exchange no.: 4
- Phase: debugging
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Sonnet 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: FR-10, AC-09, AC-10, NFR-05

## Exact prompt
~~~~
<pasted_content id="88d5">
I installed PHP myself (php -v works). Now test contact.php for real, without sending real e-mail:
1. Run it with `php -S` and a test config.php that is git-ignored, with a dummy address; replace mail() with a safe mock/log only in the test setup, never in the shipped file.
2. Cases: valid input, invalid e-mail, empty fields, over-limit lengths, honeypot filled, 4th request within an hour (rate limit), non-POST method, missing config.php, JSON in kk/ru/en, output escaping with HTML/script input.
3. Fix real defects, log them in docs/06_defects.md, and update docs/05_traceability.md honestly: AC-09 and server-side FR-10 verified locally; AC-10 mail delivery stays "not verified until the host".
4. Then run a privacy and secrets pass over the working tree AND the git history: e-mail addresses, student ID, phone, passwords, keys, config.php, node_modules, private names. Report findings only, do not rewrite history.
Report honestly what failed or was not run.
</pasted_content id="88d5">
~~~~

## Complete response
~~~~
`php` isn't on my shell's PATH. I'll look for where you installed it.

The history scan returned nothing, even for the e-mail in the working tree, so the scan itself is broken. I'm debugging it before trusting a "clean" result, and looking at the plan file's e-mail.

The harness and 15 endpoint tests are written. I'm checking syntax and confirming that without PHP they are reported as skipped, with the rest of the suite unaffected.

I could not test `contact.php` for real, because PHP isn't reachable from my environment. The privacy and secrets pass is done.

## `contact.php` testing: not run

`php` is not in my shell's PATH or in a login shell. It is also not in the usual Homebrew, MAMP, Herd or `~/.local` locations, and your Terminal panel showed nothing. So **nothing about the endpoint is verified yet**. That includes AC-09 (server side), AC-10 and the server half of FR-10. Mail delivery stays "not verified until the host", as you said.

I wrote the test setup so it's ready as soon as PHP is reachable (commit `f071e1e`):
- **Harness:** `tests/php/start-php.mjs` runs the shipped `dist/api/contact.php` under `php -S`. It uses a dummy `config.php` in the OS temp dir (outside the repo, so never committed) and a mock `sendmail_path` that only appends to a log file. The shipped file is copied byte for byte and nothing is patched.
- **Tests:** `tests/api.spec.mjs` has TC-29 to TC-43 (15 tests, 23 runs). They cover every case you listed, plus a few extras:
  - **Extras:** concurrency (six simultaneous requests), a failed send not using up the visitor's quota, shipped-file integrity, a browser-to-PHP integration run, and a check that the PHP error log is clean.
- **Current result:** `docs/evidence/playwright-run5-no-php.txt` shows 64 passed and 23 skipped. The skips are explicit, and `docs/05_traceability.md` says so.

Reading the code, I expect these tests to fail, but I did not edit the shipped file without a failing test to justify it:
- **Array honeypot:** a `website[]=x` field would raise an "Array to string conversion" warning, which can corrupt the JSON when the host shows PHP errors.
- **Too-long name:** it shows "Please enter your name", which is misleading. The tests expect new `name_too_long` and `message_too_long` messages.
- **Failed sends:** a failed send uses up one of the visitor's three slots.

Once they run, I'll fix whatever really fails and log it in `docs/06_defects.md`.

## Privacy and secrets pass (report only, history untouched)

I scanned the 17 commits (every revision), the 66 tracked files, the ignored files on disk and `dist/`. My first history scan was broken (it returned nothing even for known hits), so I redid it per revision.

**Findings**

| # | Finding | Where | Severity |
|---|---|---|---|
| 1 | A third-party e-mail address, `<third-party-mailbox>`. It is the course's submission mailbox, not yours. | `docs/00_plan.md:11`, in all 17 commits | Low to medium if the repo is public |
| 2 | Your local macOS username in file paths (`/Users/<username>/…`). | `docs/evidence/playwright-run1.txt` (4×), `playwright-run3.txt` (1×); both introduced by me | Low |

**Checked and clean**
- **Commit authors:** all 17 commits use `195306862+izumi101@users.noreply.github.com`, with no private e-mail.
- **Private identifiers:** `alinurkadyr`, `dkao228`, `mail.ru` and the hostname surname appear nowhere in the tree or history.
- **Phone numbers and digit runs:** no phone numbers and no digit runs of 8 or more, so no student ID number.
- **Student ID and subdomain wording:** the student-ID and `freedev` hits are policy text and example placeholders, not values.
- **Secret values:** `secret`/`token`/`password` hits are policy text, parser code or placeholders. `config.php.example` holds only `TODO-…`, `CHANGE-ME` and `example` values, and there are no keys or private-key blocks.
- **Files never committed:** `config.php` (git-ignored, and not in `dist/`), `node_modules`, `.DS_Store`, `dist/`, images, PDFs and `.env`.
- **`dist/`:** no e-mail addresses, local paths or `TODO` markers.
- **Address wording:** none.
- **`ai-log/` transcripts:** no e-mails, local paths or addresses.

**Limits of this scan**
- It cannot find names it doesn't know. I saw no teammate names, but an unfamiliar name in free text would not stand out.
- It skips binary files, unreachable git objects, and the GitHub side (issues, settings).
- Student ID is only checked as digit runs of 8 or more.

Where is PHP installed? Give me its path (I'll use `PHP_BIN`), or open a new terminal tab where `php -v` works and tell me. I'll then run the 23 skipped endpoint tests, fix what fails, and finish the defect log and traceability.

[USER follow-up] check again its installed right now

PHP 8.6.0 is there now. Linting the shipped file and running the endpoint tests.

All 23 endpoint tests pass against real PHP. Now the full suite, to make sure the new messages and the PHP changes didn't break anything else.

All 87 tests pass: 64 earlier ones plus 23 against real PHP. Now I'm updating the defect log and traceability to match what actually ran.

Now the defect log, the design doc's endpoint table and the key count, then the commit.

`contact.php` now passes all 23 server-side tests against real PHP 8.6.0 (Homebrew, `php -S`), and the whole suite passes (87 of 87). The tests found three real defects in the endpoint, which I fixed. Real mail delivery is still not verified, as you asked: the tests only prove PHP hands a well-formed message to a mock.

**Test setup**
- **What ran:** the shipped `dist/api/contact.php`, copied byte for byte (TC-41 compares the bytes).
- **Config:** a dummy `config.php` in the OS temp folder, outside the repo.
- **Mail:** PHP's `sendmail_path` points to a mock that writes each mail to a file, so no mail left the machine.
- **Error display:** PHP runs with `display_errors=1` and `E_ALL`, so any warning would break the JSON and fail a test.

**Cases covered**
- **Input handling:** valid input in kk/ru/en, invalid e-mail (including script and header-injection strings), empty fields, length limits and a 413 on oversized bodies, and the honeypot.
- **Rate limit:** the 4th request gets a 429, entries expire after an hour, only hashes are stored, and six simultaneous requests give exactly 3 accepted.
- **Request and config handling:** non-POST methods, missing or invalid `config.php`, and language fallback.
- **Escaping:** script and HTML input, bad UTF-8, and array parameters.
- **Integration:** the browser form against real PHP, plus a check that the PHP error log stays clean.

**Defects found and fixed** (full entries in `docs/06_defects.md`):
- **D-04:** a too-long name got "Please enter your name". There are now proper "too long" messages for name and message in all three languages (157 i18n keys).
- **D-05:** a `website[]=x` field made PHP print an HTML warning in front of the JSON (medium). A non-string honeypot value now counts as a bot.
- **D-06:** a failed send used up the visitor's rate-limit slot, so three mail failures would lock someone out for an hour (medium). The slot is now given back when sending fails.

Four more failures were my test setup, not the product:
- the mock mail log interleaved under concurrency;
- opcache served a stale config;
- `maxlength` truncated a test input;
- a status message from the previous submit raced the next check.

**Not verified**
- Real mail delivery (InfinityFree `mail()`, spam folder). `docs/05_traceability.md` marks AC-10 "partly passed: delivery not verified".
- The `.htaccess` rules, HTTPS, and the host's PHP version and settings. I tested only PHP 8.6.0, and the code avoids features newer than PHP 7.4 but older versions never ran.
- The client IP the rate limit sees behind the host's proxy. If all visitors share one IP, they would be counted together.

**Privacy pass update**
- The new run logs in `docs/evidence/` add more local paths (`/Users/<username>/…`) to finding #2. It now covers 9 evidence files, not 2. I still haven't changed anything there, since you asked for findings only.
- The other findings are unchanged.

Everything is committed (`181d119`). Want me to redact the local paths in `docs/evidence/` in the working tree only, leaving history untouched?
~~~~

## Evaluation
- Output used: tests/php/start-php.mjs, tests/api.spec.mjs (TC-29 to TC-43), fixes D-04 to D-06 in contact.php, privacy and secrets report
- Problems found: At first PHP was not reachable and the tests were skipped; real mail delivery, .htaccess on Apache, PHP 8.3 on the host and the client IP behind the host proxy are still unverified; the history scan reported a third-party e-mail and local paths
- Changes made by me: I installed PHP with Homebrew and told the agent to re-check; I decided which privacy findings to fix.
- Verification (tests, commands, sources): 87 of 87 tests pass, 23 of them against real PHP 8.6.0 with a mock sendmail; defects D-04 to D-06 logged in docs/06_defects.md
- Decision: Accepted; remaining items are checked on the deployed site
