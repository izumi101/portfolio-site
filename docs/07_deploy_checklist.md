# T7. Deploy checklist: https://alinurkadyr.site.je (InfinityFree)

Prepared 2026-12-02. Nothing here was run against the host: no deployment and no connection to any remote system was made while writing it. Every "Expected" below is what the local tests and the host facts you gave me (PHP 8.3, `mod_rewrite` and `.htaccess` enabled) predict. The post-deploy table is where you record what really happens; a failed row is a finding, not a mistake. Log real defects in `docs/06_defects.md`.

## 0. What is and is not verified before you upload

| Verified locally | NOT verified until the host |
|------------------|-----------------------------|
| All pages in kk, ru, en; links; accessibility (pa11y, Lighthouse); 87 Playwright tests; `contact.php` on PHP 8.6.0 with a mock mailer | Real mail delivery (host `mail()`, spam filtering, sender rules) |
| Release build for `https://alinurkadyr.site.je` passes `scripts/verify-release.mjs` | `contact.php` on PHP 8.3 (tested on 8.6.0 only; the code uses nothing newer than PHP 7.4) |
| `.htaccess` header values (served by the local dev server) | The real `.htaccess` behaviour: HTTPS redirect, headers, custom 404, blocking `config.php` |
| | HTTPS certificate for `alinurkadyr.site.je` |
| | The visitor IP the rate limit sees behind the host's proxy (`REMOTE_ADDR`) |
| | Any script or banner the host might inject (would be blocked by the strict CSP and show in the console) |

## 1. Build the release (on your Mac)

```bash
node scripts/check-i18n.mjs
SITE_URL=https://alinurkadyr.site.je node scripts/build.mjs
SITE_URL=https://alinurkadyr.site.je node scripts/verify-release.mjs
```
The last command must end with `Release check OK`. **Do not run `npx playwright test` between the build and the upload**: the tests rebuild `dist/` for `127.0.0.1` and would overwrite the release. If you did, run the first two commands again.

Optional local backup of exactly what you upload (kept outside the repository):
```bash
cd dist && zip -r ~/alinurkadyr-site-release-$(date +%F).zip . && cd ..
```

## 2. What to upload to `htdocs/` (35 files)

Upload the **contents** of `dist/` (not the `dist` folder itself), keeping the folder structure. `.htaccess` is a hidden file: in Finder press Cmd+Shift+. to show it, and check afterwards that it appears in the File Manager.

```
htdocs/
  .htaccess                 (hidden file, must be uploaded)
  index.html
  404.html
  robots.txt
  sitemap.xml
  css/styles.css
  js/js-flag.js
  js/main.js
  js/redirect.js
  api/contact.php
  api/messages.json
  kk/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
  ru/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
  en/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
```
Count: 2 root pages (`index.html`, `404.html`) + `.htaccess` + `robots.txt` + `sitemap.xml` + 1 CSS + 3 JS + 2 API files + 24 language pages = 35 files, 147 756 bytes.

**Do NOT upload:** `config.php` and `config.php.example` (neither is in `dist/`; you create `config.php` on the server by hand in step 3), `node_modules/`, `tests/`, `docs/`, `content/`, `src/`, `scripts/`, `.git`, `package*.json`, any `.md` file, `test-results/`.

## 3. Deployment steps

1. Log in to the InfinityFree client area and open the **Online File Manager** for the account that hosts `alinurkadyr.site.je`. Use your own credentials; never paste them into the repository, a chat or a screenshot.
2. Open `htdocs/`. **Delete `index2.html`** (the host's default placeholder) and any other default file such as a stock `index.html` you did not upload. Our own `index.html` is the root page.
3. Create the folders `kk`, `ru`, `en`, `css`, `js`, `api` and upload the files from the tree in section 2 into the matching folders. If the File Manager cannot upload many files at once, use the FTP details from the client area with an FTP client instead.
4. **Create `htdocs/api/config.php` by hand** in the File Manager (new file, then edit), next to `contact.php`:
   ```php
   <?php
   return [
       'to' => 'YOUR-DEDICATED-ALIAS@your-domain.example',
       'from' => 'no-reply@alinurkadyr.site.je',
       'subject' => 'Website contact form',
       'salt' => 'PASTE-A-LONG-RANDOM-STRING-HERE',
   ];
   ```
   - `to`: the dedicated alias that receives messages (not your private or university address). It exists only on the server.
   - `from`: an address on your own site domain; many hosts reject or spam-filter other senders. Whether the host accepts it is checked in P-12.
   - `salt`: generate one on your Mac with `openssl rand -hex 32` and paste the result.
   - Save the file. It must never be copied into the repository, a screenshot or a chat.
5. Re-open the uploaded files and confirm sizes match section 1's listing (`.htaccess` 2301 bytes, `api/contact.php` 7556 bytes).
6. Only after the checks in P-01 to P-04 pass, continue with the remaining checks.

## 4. Post-deploy checks (what to do and what you should see)

Use a private/incognito window for browser checks. Take a screenshot for every row and name it `deploy-<ID>.png` (for example `deploy-P04.png`). **Before committing any screenshot, blur your public IP and any address**; or keep screenshots outside the repository.

> If `curl` returns an HTML page asking for JavaScript or a cookie instead of our page, that is the host's bot check, not our site. Then read the headers in the browser instead: DevTools, Network tab, click the page request, Response Headers.

| ID | Check | How | Expected |
|----|-------|-----|----------|
| P-01 | Root page and language redirect | Open `https://alinurkadyr.site.je/` in a browser set to English, then Russian, then Kazakh. Then clear site data and open it again | Redirects to `/en/`, `/ru/`, `/kk/` respectively. After choosing a language with the KK/RU/EN links, reopening the root goes to that language |
| P-02 | HTTP redirects to HTTPS | `curl -sI http://alinurkadyr.site.je/` and open the `http://` address in a browser | `301` with `Location: https://alinurkadyr.site.je/...`. **No redirect loop.** If the browser reports too many redirects, remove the three `Rewrite` lines from `.htaccess` (see its comment) and use the host's own HTTPS option |
| P-03 | HTTPS certificate | Open `https://alinurkadyr.site.je/en/`; click the padlock | Valid certificate for this name, no warning. If there is no certificate yet, install the free SSL from the client area and wait; do not use the site over HTTP only |
| P-04 | Security headers | `curl -sI https://alinurkadyr.site.je/en/` | Status `200`. Contains: `content-type: text/html; charset=utf-8`, `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `permissions-policy: ...`, `x-frame-options: DENY`, `cross-origin-opener-policy: same-origin`, `content-security-policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'; upgrade-insecure-requests`. Note any header that is missing |
| P-05 | No CSP errors | DevTools Console on `/en/`, `/kk/contact.html`, `/ru/projects.html`; reload with the Console open | No "Refused to load/execute ..." messages. If the host injects a script or banner, it will appear here: record the blocked URL |
| P-06 | Every page and language (21 URLs, section 5) | Open each URL | `200`, correct language in the text and in the browser tab title, the current page is highlighted in the menu, styles load (page is not unstyled), no broken layout |
| P-07 | Mobile | Open `https://alinurkadyr.site.je/ru/` on a real phone; tap the menu button; switch language | No sideways scrolling; the menu opens and closes; language switch keeps the same page |
| P-08 | 404 page | `curl -sI https://alinurkadyr.site.je/en/nope.html` and open it in a browser | Status `404` and our trilingual page with links to `/kk/`, `/ru/`, `/en/`. If the host shows its own 404 page instead, record that (the `ErrorDocument` line was ignored) |
| P-09 | Config and hidden files are not served | `curl -sI https://alinurkadyr.site.je/api/config.php`, `.../api/config.php.example`, `.../.htaccess` | `config.php` and `.htaccess`: `403`. `config.php.example` (not uploaded): `403` or `404`, never `200`. A `200` for `config.php` means the block rule is not active (the file would run and print nothing, but treat it as a finding) |
| P-10 | Contact endpoint, wrong method | `curl -i https://alinurkadyr.site.je/api/contact.php` | `405`, header `Allow: POST`, body `{"ok":false,"code":"method_not_allowed"}` |
| P-11 | Server-side validation, no mail sent | `curl -s -X POST https://alinurkadyr.site.je/api/contact.php -d 'name=A&email=bad&message=hello world again&lang=kk'` | JSON with `"code":"invalid"` and `errors.email` in Kazakh: `Дұрыс e-mail мекенжайын енгізіңіз.` |
| P-12 | Real contact message and delivery | On `https://alinurkadyr.site.je/kk/contact.html` send: name `Test`, your own e-mail, message `Сынақ хабарлама: ә ғ қ ң ө ұ ү һ і` | The page shows `Рақмет! Хабарламаңыз жіберілді.` The message arrives at the `to` alias within a few minutes (check Spam too), the subject is `Website contact form`, **Reply-To is the e-mail you typed**, and the Kazakh letters are intact. Record the delay. If the page shows the error text instead, or nothing arrives: see "If delivery fails" below |
| P-13 | Rate limit live (optional, sends up to 3 real e-mails) | Send 4 valid messages in a row from the form | 3 succeed, the 4th shows `Қысқа уақытта тым көп хабарлама жіберілді. Бір сағаттан кейін қайталап көріңіз.` Do this last: it blocks your own IP for an hour |
| P-14 | Visitor IP seen by PHP (`REMOTE_ADDR`) | Create the temporary file `htdocs/api/ip-check.php` (content below), open `https://alinurkadyr.site.je/api/ip-check.php` on Wi-Fi **and** on your phone with mobile data, compare with your public IP (search "what is my IP"). **Delete the file immediately afterwards** | `REMOTE_ADDR` equals your real public IP, and differs between Wi-Fi and mobile data. If it shows the same host/proxy address for both, the rate limit would treat all visitors as one person: record the address, `X-Forwarded-For` and `HTTP_CF_CONNECTING_IP` values and tell me; `contact.php` then needs a change |
| P-15 | Kazakh letters | Open `/kk/` pages (home, about, contact) on desktop and phone | `ә ғ қ ң ө ұ ү һ і Ә Ғ Қ Ң Ө Ұ Ү Һ І` display as letters, no empty boxes or `?`; `curl -sI` shows `charset=utf-8` (P-04) |
| P-16 | Sitemap and robots | Open `/sitemap.xml` and `/robots.txt` | Sitemap: 21 `https://alinurkadyr.site.je/...` URLs with `hreflang` alternates. robots.txt: `Allow: /` and the sitemap line |
| P-17 | Language metadata | View source of `/ru/projects.html` | `<html lang="ru">`, `<link rel="canonical" href="https://alinurkadyr.site.je/ru/projects.html">`, three `hreflang` alternates plus `x-default` |
| P-18 | Clean-up | In the File Manager | `index2.html` gone; `api/ip-check.php` gone (the URL returns 404); only the files from section 2 plus your `api/config.php` exist |
| P-19 | Optional automated audit (your machine, connects to your site) | `npx lighthouse https://alinurkadyr.site.je/en/ --chrome-flags="--headless=new"` and `A11Y_BASE=https://alinurkadyr.site.je npx pa11y-ci --config .pa11yci.cjs` | Scores close to the local run (100 / 100 / 100 / 100) and 0 pa11y errors; real network and the host's response time will lower Performance a little |

Content of the temporary `ip-check.php` (delete it right after P-14):
```php
<?php
header('Content-Type: text/plain');
echo 'REMOTE_ADDR=', $_SERVER['REMOTE_ADDR'] ?? '', "\n";
echo 'X-Forwarded-For=', $_SERVER['HTTP_X_FORWARDED_FOR'] ?? '(none)', "\n";
echo 'CF-Connecting-IP=', $_SERVER['HTTP_CF_CONNECTING_IP'] ?? '(none)', "\n";
echo 'PHP_VERSION=', PHP_VERSION, "\n";
echo 'mbstring=', extension_loaded('mbstring') ? 'yes' : 'NO', "\n";
```
You asked for `phpinfo()`: a full `phpinfo()` page also works for this, but it lists the server configuration publicly, so use the short script above and delete it right away either way.

**If delivery fails (P-12):** (1) the page showed the error text: the host blocked or failed `mail()`; check `from` is an address on `alinurkadyr.site.je`, and the host's limits for sending mail; (2) the page showed success but nothing arrived: check Spam, then the alias mailbox rules; try a different `to` provider; (3) record it in P-12 and `docs/06_defects.md`. AC-10 stays "delivery not verified" until a message really arrives. Note that without working delivery the contact form is only a form: the pages deliberately show no e-mail address and no `mailto:` link.

## 5. The 21 page URLs for P-06

```
https://alinurkadyr.site.je/kk/               https://alinurkadyr.site.je/kk/education.html   https://alinurkadyr.site.je/kk/learning.html
https://alinurkadyr.site.je/kk/projects.html  https://alinurkadyr.site.je/kk/about.html       https://alinurkadyr.site.je/kk/plans.html
https://alinurkadyr.site.je/kk/contact.html
https://alinurkadyr.site.je/ru/               https://alinurkadyr.site.je/ru/education.html   https://alinurkadyr.site.je/ru/learning.html
https://alinurkadyr.site.je/ru/projects.html  https://alinurkadyr.site.je/ru/about.html       https://alinurkadyr.site.je/ru/plans.html
https://alinurkadyr.site.je/ru/contact.html
https://alinurkadyr.site.je/en/               https://alinurkadyr.site.je/en/education.html   https://alinurkadyr.site.je/en/learning.html
https://alinurkadyr.site.je/en/projects.html  https://alinurkadyr.site.je/en/about.html       https://alinurkadyr.site.je/en/plans.html
https://alinurkadyr.site.je/en/contact.html
```

## 6. Results (fill in after deployment)

Result: `Pass`, `Fail` or `N/A`. Screenshot: file name, for example `deploy-P04.png`. Notes: anything unexpected (header missing, delay, error text).

| ID | Date | Result | Screenshot | Notes |
|----|------|--------|------------|-------|
| P-01 root and language redirect | | | | |
| P-02 http to https | | | | |
| P-03 HTTPS certificate | | | | |
| P-04 security headers | | | | |
| P-05 no CSP errors | | | | |
| P-06 all 21 pages | | | | |
| P-07 mobile | | | | |
| P-08 404 page | | | | |
| P-09 config and hidden files blocked | | | | |
| P-10 endpoint wrong method | | | | |
| P-11 server-side validation | | | | |
| P-12 real message and delivery | | | | |
| P-13 rate limit live (optional) | | | | |
| P-14 REMOTE_ADDR | | | | |
| P-15 Kazakh letters | | | | |
| P-16 sitemap and robots | | | | |
| P-17 language metadata | | | | |
| P-18 clean-up | | | | |
| P-19 optional Lighthouse and pa11y | | | | |

After filling the table: update the AC-10, AC-14 and NFR-05 rows in `docs/05_traceability.md` with the real results (only what you actually saw), and record any failure in `docs/06_defects.md`.
