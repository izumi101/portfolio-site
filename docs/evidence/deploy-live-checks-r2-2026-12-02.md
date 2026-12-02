# Live checks after the review-fix release (r2), 2026-12-02

Release: `alinurkadyr-site-release-2026-12-02-r2.zip`, sha256 `4404ce2af57effa7d50a524fac917e8f026189e6d2c4db70a2cb2e3e85f1e248`, 41 files, built from commit 5c5eb50 with SITE_URL=https://alinurkadyr.site.je. `api/config.php` was not replaced. Checks were made from the built-in browser, same origin, with the `?i=1` host parameter. No IP address is recorded.

| Check | Result |
|---|---|
| `/index.html`, `/404.html`: number of `h1` / `h2`, skip link | 1 / 3, skip link present (A11Y-01) |
| `/ru/contact.html`: `h1`, skip link | 1, present |
| `/api/messages.json` | 200, three languages, contains the new `back` key |
| Privacy text (ru) | New wording: hash of the IP is kept until the first submission after one hour has passed and is used for nothing else (PRIV-01) |
| POST with invalid fields, `Accept: text/html`, kk / ru / en | 400, `text/html`, `<html lang>` matches, back link present, no inline script, no `style=` attribute, CSP header present (A11Y-02) |
| Same POST, `Accept: application/json` | 400, `application/json`, localized JSON as before |
| GET on `/api/contact.php` | 405 `method_not_allowed` |
| Security headers on `/ru/` and `/api/contact.php` | CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy present; HSTS absent on purpose (docs/03_design.md) |
| Same-origin POST with valid data (SEC-02 must not block it) | 200 `{"ok":true}`; delivery of the mail to be confirmed by the owner |

Not checked on the live host: a cross-site POST (SEC-02 rejection), which is covered by TC-49 on the local PHP server only, because a browser tab cannot forge `Origin` or `Sec-Fetch-Site`.

## Delivery of the r2 test message

The valid same-origin POST above was delivered to the owner's mailbox at 15:41 local time. Subject "Website contact form"; the body had name, e-mail, language and the Russian text intact. The mailbox screenshot is not stored in the repository because it shows a personal address.
