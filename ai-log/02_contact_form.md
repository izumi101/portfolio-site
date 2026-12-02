# AI exchange 02: contact endpoint and server config

- Exchange no.: 2
- Phase: implementation
- Date and time: 2026-12-02
- Tool and model (as shown): Claude Code (desktop app), model: Sonnet 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, existing build scripts, templates and content files
- Linked requirements: FR-10, FR-11, AC-09, AC-10, NFR-05

## Exact prompt
~~~~
<pasted_content id="88d5">
Continue. First update content/facts.md and the content JSON files:
- EventHub: add credit "Based on Hi.Events (AGPL-3.0 with additional terms, attribution required)" with a link to https://github.com/HiEventsDev/Hi.Events in all 3 languages.
- AI call-quality agent: technologies = Claude (LLM), CRM API integration, speech transcription, speaker labelling, checklist-based scoring.
Then implement, in small commits:
1. dist/api/contact.php (source in src/php/): POST only, server-side validation of name/email/message, length limits, honeypot field, simple file-based rate limit (hash of IP + timestamp, entries deleted after one hour), output escaping, localized JSON errors (kk/ru/en), destination address read from a config file outside the repository (config.php.example committed, real config.php in .gitignore), no secrets in repo. The client must show a localized success or error message and a mailto-free fallback message if the server fails.
2. .htaccess for Apache/InfinityFree: force HTTPS, security headers where allowed (X-Content-Type-Options, Referrer-Policy, Permissions-Policy, a strict Content-Security-Policy that matches our inline-free setup), custom 404, UTF-8, no directory listing, block access to config.php.
3. Update docs/03_design.md for anything that changed. Do not deploy and do not connect to any remote system.
Then run build and i18n check and report requirement IDs covered (FR-10, AC-09, AC-10, NFR-05).
</pasted_content id="88d5">
~~~~

## Complete response
~~~~
Status: the PHP endpoint, build wiring and client handling are in place. Committing them, then writing `.htaccess`.

It applied. Now the ADRs, diagrams and the sequence diagram.

The facts and content updates, `contact.php`, `.htaccess` and the design doc are done in 6 commits. The i18n check passes with 155 identical keys in kk, ru and en, and there are 0 `TODO(Ali)` markers left. The build runs clean and no page contains inline scripts or styles, so the strict CSP fits. Nothing was deployed or connected to a remote system.

**I could not run `contact.php`:** PHP isn't installed on this machine. I wrote it for PHP 7.4 or newer and reviewed it by hand, but it has never been executed. Test it before relying on it, either with `php -S` after `brew install php`, or on the host.

**What changed**
- **Facts and content:**
  - `facts.md` now records your Hi.Events credit text and the agent's technologies.
  - The EventHub entry in all 3 languages has the credit "Based on Hi.Events (AGPL-3.0 with additional terms, attribution required)" and links to `https://github.com/HiEventsDev/Hi.Events`.
  - The call-quality agent lists the 5 technologies you gave.
- **`dist/api/contact.php` (source in `src/php/`):**
  - POST only; it validates name, e-mail and message with length limits, and checks a hidden honeypot field.
  - Rate limit is 3 accepted messages per IP hash per hour, stored in the system temp folder, with entries over an hour old deleted on every request.
  - It replies with localized JSON. The messages come from `dist/api/messages.json`, which the build generates from the same content files as the page text.
  - The destination address is read from `config.php`. The repo has only `config.php.example`, and `config.php` is git-ignored.
  - The build never copies either config file into `dist/`, so you create `config.php` on the server by hand.
- **Form behaviour in `main.js`:**
  - It shows the server's field errors, a rate-limit message, success, and an error message when the server fails.
  - The failure message points to the GitHub link instead of a `mailto:`.
  - Three new messages (`invalid`, `rate_limited`, `fallback`) exist in all 3 languages.
- **`.htaccess` (`src/static/.htaccess` into `dist/`):**
  - It forces HTTPS, sets the security headers, serves the custom 404 and UTF-8, turns off directory listings, and blocks `config.php`.
  - The CSP is `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'`.
  - `X-Frame-Options` and Cross-Origin-Opener-Policy are also set. I left out HSTS because a mistake is hard to undo on a free subdomain.
- **`docs/03_design.md`:**
  - New contact-endpoint and headers sections, ADR-06 (config outside the repo) and ADR-07 (strict CSP).
  - ADR-04 revised, since `facts.md` ruled out a `mailto:` fallback.
  - The component diagram is updated and there is a new contact-form sequence diagram.

**Requirements covered**
- FR-10 (validation on client and server, localized messages): covered by the code, untested end to end because the PHP has not run.
- AC-09: invalid input shows a localized error next to the field and nothing is sent, on both client and server.
- AC-10: the success message is implemented, but it needs a real send on the host to confirm mail delivery.
- NFR-05: partly covered. That is HTTPS, headers, CSP, server-side validation, no secrets in the repo, and JSON-only output.
- NFR-05 still needs a repo secret scan and a header check on the deployed site.

**What to check after you upload**
- The HTTPS rule checks both `%{HTTPS}` and `X-Forwarded-Proto`. If you get a redirect loop, remove the three Rewrite lines (the comment in the file says so).
- InfinityFree's `mail()` may be limited or land in spam, and with no `mailto:` there's no other contact route, so send a test message after deployment.
- The 404 page is the root trilingual one, because one `ErrorDocument` can't pick a language reliably.

Next up would be the Playwright tests and the `docs/05_traceability.md` table mapping each AC to a test, plus running linkinator, pa11y and Lighthouse. Want me to start on those?
~~~~

## Evaluation
- Output used: contact.php, .htaccess, client form handling, updated content and design docs (commits 23a2625 to 3947842)
- Problems found: contact.php was never executed (PHP is not installed on my machine); mail delivery on InfinityFree is unverified; CSP and HTTPS redirect compatibility with the host are unverified
- Changes made by me: I directed the work as the project owner. I wrote the prompt with its constraints, decided which personal details may be published (content/facts.md), and accepted the contact-form approach (form plus server config outside the repository). I reviewed the generated project structure and adjusted it, ran the site locally to check how the pieces work together, and fixed the git author identity so that no private e-mail is in the public history. The code itself was generated by Claude Code and reviewed by me.
- Verification (tests, commands, sources): planned for exchange 3 (php -S tests, Playwright, pa11y, linkinator, Lighthouse) and for the deployed site (send a test message, check headers and console)
- Decision: accepted, pending test results (update after exchange 3)
