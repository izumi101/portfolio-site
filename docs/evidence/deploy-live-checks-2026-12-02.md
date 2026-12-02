# Live checks on https://alinurkadyr.site.je, 2026-12-02

Method: read-only requests from the Claude desktop built-in browser (page loads and `fetch` from the same origin), run by Claude at the owner's request. No form was submitted. No hosting panel or account was opened. The one POST (P-11) used an invalid e-mail address on purpose, so no mail was sent. The shell tools could not reach the site (host not on the allow list), so there is no `curl -I` output; headers were read with `fetch` in the browser.

## P-04 response headers of /en/ (status 200)
- content-type: text/html; charset=utf-8
- content-security-policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests
- cross-origin-opener-policy: same-origin
- permissions-policy: accelerometer=(), camera=(), geolocation=(), gyroscope=(), microphone=(), payment=(), usb=()
- referrer-policy: strict-origin-when-cross-origin
- x-content-type-options: nosniff
- x-frame-options: DENY
- Added by the host: cache-control: max-age=2592000, public, proxy-revalidate; server: openresty; content-encoding: br. The host also appends `?i=1` to the URL once (its own check).

## P-06 / P-17 pages (status, html lang, canonical, title)
All 21 URLs `/{kk,ru,en}/` + `education learning projects about plans contact .html`: status 200, html lang equals the folder, canonical equals the page's own https URL, title translated.

## Other URLs
| URL | Result |
|-----|--------|
| /en/nope.html | 404, our page |
| /api/config.php | 403 (host error page) |
| /api/config.php.example | 403 |
| /api/vendor/phpmailer/src/PHPMailer.php | 403 |
| /api/vendor/phpmailer/LICENSE | 403 |
| /.htaccess | not opened by the tool (not verified) |
| /api/contact.php (GET) | 405, Allow: POST, {"ok":false,"code":"method_not_allowed"} |
| /api/contact.php (POST, bad e-mail, lang=kk) | 400, code invalid, errors.email in Kazakh |
| /robots.txt | 200, Allow: / and Sitemap line |
| /sitemap.xml | 200, 21 locs, 63 alternates, all https |
| http://alinurkadyr.site.je/en/ | ended on https://alinurkadyr.site.je/en/ |
| / (languages ru, ru-KZ, kk-KZ) | ended on /ru/ |

## P-07 emulated phone 375x812 on /ru/
scrollWidth 375 = innerWidth 375 (no horizontal overflow); menu button aria-expanded false -> true on click -> false on Escape.

## P-15 /kk/contact.html
charset UTF-8; 0 replacement characters; letters found in the text: ә ғ қ ң ө ұ ү і Қ.

## P-14 and P-18 (owner screenshots, 15:18 to 15:20)
- Temporary `api/ip-check.php`: REMOTE_ADDR equals X-Forwarded-For (a single client address), CF-Connecting-IP none, PHP_VERSION 8.4.28, mbstring yes. The address itself is not recorded here.
- After deleting the script: `htdocs/api/` lists vendor/, config.php, contact.php, messages.json; the old URL returns our trilingual 404 page.
