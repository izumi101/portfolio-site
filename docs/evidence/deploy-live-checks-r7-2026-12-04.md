# Live checks of release r7 (4 December 2026)

Site: https://alinurkadyr.site.je. Release: `alinurkadyr-site-release-2026-12-04-r7.zip`, sha256 `f481616818fe6bc5badc0d700cf9c6523194102f156a264b86b2e52e212a27cd`, built from the code of commit `ceca6f0` (later commits change only documents and evidence).
Method: built-in browser, page loaded first (the host's anti-bot JS challenge), then same-origin requests with `?i=1`. Read-only checks; no message was sent through the form.

| Check | Result |
|-------|--------|
| HTTP to HTTPS (`http://alinurkadyr.site.je/kk/`) | Redirects to `https://alinurkadyr.site.je/kk/` |
| Sitemap | 21 URLs |
| All 21 sitemap URLs | 200; correct `lang` (kk, ru, en); exactly one `h1`; no U+FFFD; no `TODO` |
| Asset versions | Every page links `styles.css?v=936ccd9c` and `main.js?v=2a2e670c`, equal to the r7 package |
| HTML headers | `Cache-Control: no-cache`; CSP (no inline code, `frame-ancestors 'none'`, `upgrade-insecure-requests`); `X-Content-Type-Options: nosniff`; `X-Frame-Options: DENY`; `Referrer-Policy`; `Permissions-Policy`; HSTS not set (decision recorded in the design) |
| CSS and JS | 200, 30-day cache (`max-age=2592000`), correct content types |
| `api/config.php` | 403 (host error page) |
| `api/contact.php` | GET gives 405 with `Allow: POST`; POST with invalid fields gives 400 JSON with per-field errors, nothing sent |
| Unknown page `/en/nope.html` | 404 with the localized error page |
| Home page `/kk/` | Starfield canvas present and drawing (about 1000 lit pixels after the idle start), greeting "Сәлем, мен", `h1` "Ali Nurkadyr" |
| Contact page `/en/contact.html` | Form, privacy statement (`#privacy`), eyebrow "Get in touch", back-to-top link, no `mailto:` link |
| `api/messages.json` | Public, 200; contains only form messages in kk, ru, en (no secrets); present since r5 |

Not run or not verified in this round: a real message delivery (P-12, the endpoint code did not change since r5), a real phone, Firefox, Edge, Android, a live rate-limit test (P-13).

Note: the built-in browser first showed an old cached copy of `/en/` (stylesheet without `?v=`, from the first deployment). HTML carries `Cache-Control: no-cache` since r5, but a copy cached before that stays until it is revalidated. A new request returned r7 on every page above.
