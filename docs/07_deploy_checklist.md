# T7. Deploy checklist: https://alinurkadyr.site.je (InfinityFree)

Prepared 2026-12-02. Nothing here was run against the host: no deployment and no connection to any remote system was made while writing it. Every "Expected" below is what the local tests and the host facts you gave me (PHP 8.3, `mod_rewrite` and `.htaccess` enabled) predict. The post-deploy table is where you record what really happens; a failed row is a finding, not a mistake. Log real defects in `docs/06_defects.md`.

## 0. What is and is not verified before you upload

| Verified locally | NOT verified until the host |
|------------------|-----------------------------|
| All pages in kk, ru, en; links; accessibility (pa11y, Lighthouse); 92 Playwright tests; `contact.php` with PHPMailer on PHP 8.6.0 against a mock mailer and a fake SMTP server | Real mail delivery **through your SMTP provider from the host**: PHP `mail()` is blocked there (defect D-07), and it is unknown whether the free host allows outgoing SMTP connections; also spam filtering and provider limits |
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

## 2. What to upload to `htdocs/` (41 files)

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
  api/vendor/.htaccess                       (hidden file, denies web access to the vendor folder)
  api/vendor/phpmailer/LICENSE
  api/vendor/phpmailer/VENDORED.txt
  api/vendor/phpmailer/src/Exception.php
  api/vendor/phpmailer/src/PHPMailer.php
  api/vendor/phpmailer/src/SMTP.php
  kk/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
  ru/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
  en/  index.html education.html learning.html projects.html about.html plans.html contact.html 404.html
```
Count: 2 root pages (`index.html`, `404.html`) + `.htaccess` + `robots.txt` + `sitemap.xml` + 1 CSS + 3 JS + 2 API files + 6 vendor files (`api/vendor/...`) + 24 language pages = **41 files, 419 270 bytes**. The same 41 files are in `release/alinurkadyr-site-release-2026-12-02.zip` (129 308 bytes, sha256 `3b268b76e12a9a28406db937250775f4bf8aee77a1204d7fced33cba6b86169d`, kept outside git): unzip it on your Mac and upload the extracted files; do not assume the File Manager can unzip. There are two hidden `.htaccess` files (root and `api/vendor/`).

**Do NOT upload:** `config.php` and `config.php.example` (neither is in `dist/`; you create `config.php` on the server by hand in step 3), `node_modules/`, `tests/`, `docs/`, `content/`, `src/`, `scripts/`, `.git`, `package*.json`, any `.md` file, `test-results/`.

## 3. Deployment steps

1. Log in to the InfinityFree client area and open the **Online File Manager** for the account that hosts `alinurkadyr.site.je`. Use your own credentials; never paste them into the repository, a chat or a screenshot.
2. Open `htdocs/`. **Delete `index2.html`** (the host's default placeholder) and any other default file such as a stock `index.html` you did not upload. Our own `index.html` is the root page.
3. Create the folders `kk`, `ru`, `en`, `css`, `js`, `api` (and `api/vendor/phpmailer/src` inside it) and upload the files from the tree in section 2 into the matching folders. If the File Manager cannot upload many files at once, use the FTP details from the client area with an FTP client instead.
4. **Create `htdocs/api/config.php` by hand** in the File Manager (new file, then edit), next to `contact.php`. The host blocks PHP `mail()`, so the form sends through your own SMTP account:
   ```php
   <?php
   return [
       'to' => 'YOUR-DEDICATED-ALIAS@your-domain.example',
       'subject' => 'Website contact form',
       'salt' => 'PASTE-A-LONG-RANDOM-STRING-HERE',
       'smtp_host' => 'smtp.YOUR-MAIL-PROVIDER.example',
       'smtp_port' => 465,
       'smtp_secure' => 'ssl',
       'smtp_user' => 'YOUR-SENDER-ACCOUNT@your-mail-provider.example',
       'smtp_pass' => 'YOUR-APP-PASSWORD',
   ];
   ```
   - `to`: the dedicated alias that receives messages (not your private or university address). It exists only on the server.
   - `smtp_host`, `smtp_port`, `smtp_secure`: take them from your mail provider's SMTP settings page: port 465 with `'ssl'`, or port 587 with `'tls'`. Unencrypted SMTP is refused by `contact.php`.
   - `smtp_user`: the sender account's login. It is also the From address of every message (providers require this); the visitor's address goes into Reply-To.
   - `smtp_pass`: an **app password** created in the provider's security settings (never your main password). Never write it in the repository, a chat, an e-mail or a screenshot, and do not send it to me.
   - `salt`: generate one on your Mac with `openssl rand -hex 32` and paste the result.
   - Save the file. Keep your own copy of these values in your password manager, not in the repository.
5. Re-open the uploaded files and confirm sizes match section 1's listing (`.htaccess` 2301 bytes, `api/contact.php` 11748 bytes, `api/vendor/phpmailer/src/PHPMailer.php` 187770 bytes).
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
| P-12 | Real contact message and delivery through SMTP (this is the check D-07 is waiting for) | On `https://alinurkadyr.site.je/kk/contact.html` send: name `Test`, your own e-mail, message `Сынақ хабарлама: ә ғ қ ң ө ұ ү һ і` | The page shows `Рақмет! Хабарламаңыз жіберілді.` The message arrives at the `to` alias within a few minutes (check Spam too). It comes **from your sender account** (`smtp_user`), **Reply-To is the e-mail you typed**, the subject is `Website contact form`, and the Kazakh letters are intact. Record the delay. If the page shows the error text instead: see "If delivery fails" below |
| P-13 | Rate limit live (optional, sends up to 3 real e-mails) | Send 4 valid messages in a row from the form | 3 succeed, the 4th shows `Қысқа уақытта тым көп хабарлама жіберілді. Бір сағаттан кейін қайталап көріңіз.` Do this last: it blocks your own IP for an hour |
| P-14 | Visitor IP seen by PHP (`REMOTE_ADDR`) | Create the temporary file `htdocs/api/ip-check.php` (content below), open `https://alinurkadyr.site.je/api/ip-check.php` on Wi-Fi **and** on your phone with mobile data, compare with your public IP (search "what is my IP"). **Delete the file immediately afterwards** | `REMOTE_ADDR` equals your real public IP, and differs between Wi-Fi and mobile data. If it shows the same host/proxy address for both, the rate limit would treat all visitors as one person: record the address, `X-Forwarded-For` and `HTTP_CF_CONNECTING_IP` values and tell me; `contact.php` then needs a change |
| P-15 | Kazakh letters | Open `/kk/` pages (home, about, contact) on desktop and phone | `ә ғ қ ң ө ұ ү һ і Ә Ғ Қ Ң Ө Ұ Ү Һ І` display as letters, no empty boxes or `?`; `curl -sI` shows `charset=utf-8` (P-04) |
| P-16 | Sitemap and robots | Open `/sitemap.xml` and `/robots.txt` | Sitemap: 21 `https://alinurkadyr.site.je/...` URLs with `hreflang` alternates. robots.txt: `Allow: /` and the sitemap line |
| P-17 | Language metadata | View source of `/ru/projects.html` | `<html lang="ru">`, `<link rel="canonical" href="https://alinurkadyr.site.je/ru/projects.html">`, three `hreflang` alternates plus `x-default` |
| P-18 | Clean-up | In the File Manager | `index2.html` gone; `api/ip-check.php` gone (the URL returns 404); only the files from section 2 plus your `api/config.php` exist |
| P-19 | Optional automated audit (your machine, connects to your site) | `npx lighthouse https://alinurkadyr.site.je/en/ --chrome-flags="--headless=new"` and `A11Y_BASE=https://alinurkadyr.site.je npx pa11y-ci --config .pa11yci.cjs` | Scores close to the local run (100 / 100 / 100 / 100) and 0 pa11y errors; real network and the host's response time will lower Performance a little |
| P-20 | Vendor folder is closed to the web | `curl -sI https://alinurkadyr.site.je/api/vendor/phpmailer/src/PHPMailer.php`, `.../api/vendor/phpmailer/LICENSE`, `.../api/vendor/.htaccess` | `403` for all three (a `404` is also acceptable). **A `200` means the deny rule is not active**: the library source would be downloadable (not secret, but a finding). Also check that `contact.php` still works (P-12): PHP reads the vendor files from disk, so `403` over HTTP must not break sending |
| P-21 | Error log hygiene (only if the host shows an error log) | After P-12 (and after one deliberate failure if you like), open the host's error log | Lines look like `contact.php: smtp send failed: <short reason>`. No password, no message text, no visitor e-mail address anywhere in the log |
| P-22 | HTML on the host carries Cache-Control: no-cache, CSS/JS keep their cache | `curl -sI https://alinurkadyr.site.je/`, `.../en/`, `.../ru/projects.html`, then `curl -sI https://alinurkadyr.site.je/css/styles.css` and `.../js/main.js` | HTML: exactly one `cache-control` header, value `no-cache` (no `max-age=2592000` next to it). CSS/JS: the host's `cache-control: max-age=2592000, public` as before. If HTML still shows `max-age=2592000`, the value comes from the host's proxy and `.htaccess` cannot change it: record **Fail** and a defect |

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

**If delivery fails (P-12):** the page shows the error text when `contact.php` returns `send_failed`. Read the host's error log (client area) for the line `contact.php: smtp send failed: <reason>`; the reason is short and contains no addresses:
| Reason in the log | Most likely cause | What to do |
|-------------------|-------------------|------------|
| `SMTP connect() failed` or `Could not connect to SMTP host` | The free host blocks outgoing connections on the SMTP port, or the host name or port is wrong | Check `smtp_host` and port against the provider's page. Try the other pair once: port 587 with `'tls'`. If it still fails, the host most likely blocks outgoing SMTP: **tell me**; the fallback in ADR-08 is an HTTPS e-mail API on port 443. This is a real possibility on free hosting and is **not yet verified** |
| `SMTP Error: Could not authenticate` | Wrong `smtp_user` or `smtp_pass`, or the provider needs an app password / two-step verification | Create a new app password and update `config.php` |
| `config.php missing or invalid` | Missing file, wrong location (must be `htdocs/api/config.php`), a typo, or `smtp_secure` other than `ssl`/`tls` | Compare with the template in step 3.4 |
| `PHPMailer files missing` | The `api/vendor/` files were not uploaded | Upload them (section 2) |
| Success page but no mail | Spam folder, provider limits, wrong `to` | Check Spam, the provider's sent folder and its daily limit |

Record the result in P-12 and, if it is a defect, in `docs/06_defects.md`. AC-10 stays "delivery not verified" until a message really arrives. The pages deliberately show no e-mail address and no `mailto:` link, so without working delivery the form is the only contact channel.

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
| P-01 root and language redirect | 2026-12-02 | Partial | docs/evidence/deploy-live-checks-2026-12-02.md | Root `/` in a browser with languages ru, ru-KZ, kk-KZ went to `/ru/`. English, Kazakh and the remembered choice were not tested. |
| P-02 http to https | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | `http://alinurkadyr.site.je/en/` ended on `https://alinurkadyr.site.je/en/`, no redirect loop. Status code of the redirect not read (browser only). |
| P-03 HTTPS certificate | 2026-12-02 | Pass (indirect) | docs/evidence/deploy-live-checks-2026-12-02.md | All pages load over HTTPS in the browser without a certificate warning. The certificate details were not opened. |
| P-04 security headers | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | All expected headers present on `/en/` (CSP, nosniff, referrer-policy, permissions-policy, x-frame-options DENY, COOP, charset utf-8). The host adds `cache-control: max-age=2592000, public` (30 days): visitors may see updated pages late. |
| P-05 no CSP errors | 2026-12-02 | Pass (with note) | docs/evidence/deploy-live-checks-2026-12-02.md | Page resources only: `/css/styles.css`, `/js/js-flag.js`, `/js/main.js`, all 200, no inline scripts, nothing injected by the host. The pane console also holds errors caused by my own probe requests to blocked/404 URLs (the host redirects those to errors.infinityfree.net, which `connect-src` blocks); they are not from the pages. |
| P-06 all 21 pages | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | 21 of 21 URLs return 200 with the right `<html lang>`, a canonical URL and a translated title. Visual check of each page not done. |
| P-07 mobile | 2026-12-02 | Pass | owner screenshot (iPhone, `/ru/projects.html`) | Real iPhone at 15:13: page opens over HTTPS, layout fits the screen without sideways scrolling, the menu button and the KK / RU / EN switch are visible. Earlier emulated check at 375x812: no overflow, menu opens and closes with Escape. Android and the full menu/language-switch flow on the phone were not tested |
| P-08 404 page | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | `/en/nope.html` returns status 404 with our own HTML page. |
| P-09 config and hidden files blocked | 2026-12-02 | Pass (partial) | docs/evidence/deploy-live-checks-2026-12-02.md | `/api/config.php` and `/api/config.php.example`: 403. `/.htaccess` could not be opened by the tool, so it is not verified directly. |
| P-10 endpoint wrong method | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | GET `/api/contact.php`: 405, `Allow: POST`, body `{"ok":false,"code":"method_not_allowed"}`. |
| P-11 server-side validation | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | POST with a bad e-mail: 400, `code":"invalid"`, Kazakh message and `errors.email`. No mail sent. |
| P-12 real message and delivery | 2026-12-02 | Pass | owner screenshots | Sent by the owner from the live form (Russian page, 15:02 local time): success text shown, `contact.php` took 2.07 s, the message arrived in the target mailbox (folder "Письма себе" because sender and recipient are the same account). Repeated at 15:12 after the app password was replaced, from `/kk/contact.html` with the checklist text `ә ғ қ ң ө ұ ү һ і`: delivered again, subject `Website contact form`, language `kk`, the Kazakh letters intact in the mail (owner screenshot). |
| P-13 rate limit live (optional) | 2026-12-02 | N/A |  |  |
| P-14 REMOTE_ADDR | 2026-12-02 | Pass | owner screenshots (Mac and iPhone; IP not stored in the repository) | The temporary script showed `REMOTE_ADDR` equal to `X-Forwarded-For` (one client address, not a proxy or host address), `CF-Connecting-IP` none, `mbstring` yes, **PHP 8.4.28 on the host** (the panel setting said 8.3; the code runs on both). Mac and iPhone were on the same Wi-Fi, so they showed the same address; the control panel's "Last Login IP Address" for the same session shows the same address as `REMOTE_ADDR`, which confirms it is the real client address. Script deleted afterwards (P-18) |
| P-15 Kazakh letters | 2026-12-02 | Partial | docs/evidence/deploy-live-checks-2026-12-02.md | On `/kk/contact.html`: charset UTF-8, 0 replacement characters, letters ә ғ қ ң ө ұ ү і Қ found in the text. The mail test at 15:12 also delivered all of `ә ғ қ ң ө ұ ү һ і` correctly. Capital letters and a visual check of the pages are still to do. |
| P-16 sitemap and robots | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | Sitemap has 21 `https://` URLs and 63 alternates; robots.txt has `Allow: /` and the sitemap line. |
| P-17 language metadata | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | `/ru/projects.html`: `lang="ru"`, correct canonical, hreflang kk, ru, en and x-default. |
| P-18 clean-up | 2026-12-02 | Pass | owner screenshots | `htdocs/api/` holds only `vendor/`, `config.php`, `contact.php`, `messages.json`; `ip-check.php` is gone (the URL now shows our trilingual 404 page); no `index2.html` in `htdocs/` |
| P-19 optional Lighthouse and pa11y | 2026-12-02 | N/A |  |  |
| P-20 vendor folder closed to the web | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-2026-12-02.md | `api/vendor/phpmailer/src/PHPMailer.php` and `api/vendor/phpmailer/LICENSE`: 403. Contact form still sends (P-12). |
| P-21 error log hygiene | 2026-12-02 | N/A | owner screenshots of the dashboard and control panel | No error log is offered on the free plan: the dashboard (Advanced: DNS, Redirects, Protected Directories, Error Pages, PHP Options, Blocked IPs) and the control panel (Metrics has only Account Statistics) have no log viewer. Log hygiene is covered only by the code and tests (`contact.php` logs one short reason with no addresses, message text or password, TC-43 and TC-46). Recorded as a known limitation |
| P-22 HTML no-cache, CSS/JS cached | 2026-12-02 | Pass | docs/evidence/deploy-live-checks-r5-2026-12-02.md | HTML: one no-cache header; CSS/JS keep max-age. Host adds Expires, which Cache-Control overrides |

After filling the table: update the AC-10, AC-14 and NFR-05 rows in `docs/05_traceability.md` with the real results (only what you actually saw), and record any failure in `docs/06_defects.md`.
