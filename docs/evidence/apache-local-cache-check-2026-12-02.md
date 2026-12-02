# Local Apache check of the HTML cache rule (2026-12-02)

Purpose: see what the `.htaccess` rule of commit `4f074b1` does on a real Apache, before it reaches the host. Local only: no remote host was contacted.

Setup: the Apache 2.4.67 already installed with macOS (`/usr/sbin/httpd`, nothing installed), a temporary config outside the repository on `127.0.0.1`, `AllowOverride All`, a copy of `dist/` as the document root, modules headers, rewrite, dir, mime, deflate, authz_core, access_compat, expires. To imitate the host's 30-day cache (P-04) the config added `ExpiresActive On` and `ExpiresDefault "access plus 30 days"`. Requests sent `X-Forwarded-Proto: https` so the HTTPS redirect does not apply.

## Syntax (`httpd -t`)
- `.htaccess` included in a `<Directory>` block: `Syntax OK`; also `Syntax OK` with mod_headers not loaded (the `<IfModule>` guard).
- Negative controls: `Header always sett ...` gives "First argument must be 'add', 'set', ..."; a missing `</FilesMatch>` gives "Expected </FilesMatch> but saw </IfModule>". So the check does catch errors.

## Responses (`curl -sI`)
| Variant of the HTML rule | `/`, `/en/`, `/kk/`, `/ru/`, `/ru/contact.html`, `/404.html` | `/css/styles.css`, `/js/main.js`, `/js/redirect.js` | unknown URL (404) |
|---|---|---|---|
| `Header always set Cache-Control "no-cache"` only | two headers: `no-cache` and `max-age=2592000` | `max-age=2592000` | `no-cache` |
| `Header unset Cache-Control` + `Header always set Cache-Control "no-cache"` (shipped) | one header: `no-cache` | `max-age=2592000` | `no-cache` |

All six security headers were present on every response in both variants.

Not covered: the host runs a proxy in front of Apache (`server: openresty`). If the proxy adds the 30-day value itself, `.htaccess` cannot remove it. Live check P-22 decides.
