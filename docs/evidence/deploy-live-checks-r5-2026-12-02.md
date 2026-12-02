# Live check P-22 after release r5, 2026-12-02

Release: `alinurkadyr-site-release-2026-12-02-r5.zip`, sha256 `9e9e496a5d78ef210f5cd200a3eb651e86eeed94eb07d1cf1157e72032f77ba6`, built from commit e148ce9. Checked from the built-in browser, same origin, `fetch` with `cache: no-store` and the host parameter `?i=1`.

| URL | Status | Cache-Control |
|---|---|---|
| `/index.html`, `/en/index.html`, `/ru/contact.html`, `/404.html` | 200 | `no-cache` (one value only) |
| `/css/styles.css?v=...` | 200 | `max-age=2592000, public, proxy-revalidate, must-revalidate` |
| `/js/js-flag.js?v=...`, `/js/main.js?v=...` | 200 | `max-age=2592000, public, proxy-revalidate, must-revalidate` |
| `/api/contact.php` (GET) | 405 | `no-store` |

- The security headers (CSP, X-Content-Type-Options, X-Frame-Options, Referrer-Policy, Permissions-Policy) are present on all of these responses.
- The host still adds an `Expires` header with a date in January 2027 to static files, HTML included. Cache-Control takes precedence over Expires, so HTML is revalidated; the header is noted here for completeness.
- The server header is `openresty` (a proxy in front of Apache). It did not override the rule.

Result: P-22 passed. Returning visitors get the current HTML, which links the versioned CSS and JS.
