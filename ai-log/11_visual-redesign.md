# AI exchange 11: Visual redesign in four stages (dark violet theme)

- Exchange no.: 11
- Phase: implementation, testing, refactoring
- Date and time: 2026-12-04
- Tool and model (as shown): Claude Code (desktop app), model: Sonnet 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-03, NFR-06, D-09

## Exact prompt
~~~~
<pasted_content id="1818">
Prompt #11. Visual redesign: dark "space" theme with a violet accent, inspired by bipinmv.com

CONTEXT
- Read first: AGENTS.md, docs/01_requirements.md, docs/02_content_privacy.md, docs/03_design.md, content/facts.md, content/glossary.md and every tests/*.spec.mjs (the tests encode most of the rules below).
- Goal: restyle the current teal look (exchange 9; light by default, dark via prefers-color-scheme) into a dark, premium portfolio look inspired by bipinmv.com. The spec below is complete: do not open or fetch that site, and do not copy its code, text, icons or images. Inspired by it, not a clone (risk R-04).
- Deadline: 6 December. Work in 4 stages. After each stage the site must build, pass every check and be ready to ship, so we can stop after any stage.
- Do not change facts, existing content text, contact.php, config.php, .htaccess/CSP or the privacy statement. Do not deploy or contact any remote host. Ask me before adding any dependency, font file or localStorage key.

1. MOOD
Near-black background, a slow twinkling starfield behind the hero, one violet accent, generous spacing, crisp cards with hairline borders, monospace "eyebrow" labels above headings, small and calm motion.

2. COLOUR TOKENS (contrast checked with the same formula as TC-22; re-verify every pair you use)
Dark is the base in :root. Light overrides it inside @media (prefers-color-scheme: light). No theme toggle: it would need a new storage key and a privacy text change.
Dark:
  --bg #09090b | --surface #0e0e11 (cards) | --surface-2 #17171c (tiles, inputs, chips) | --border #22222a
  --fg #f8fafc (19.0:1) | --muted #b3bdcc (10.5:1 on bg, 9.4:1 on surface-2)
  --accent #7c5cff: decoration only (glows, dots, lines, borders), never text
  --accent-text #9d87ff: links, eyebrows, the name (7.0:1 on bg, 6.2:1 on surface-2)
  --accent-tint #1a1530 (opaque; current nav item, chips) | --button #6d4aff with white text (5.15:1), hover #5b3fd9 (6.65:1)
  --error #ff8a80 (8.3:1)
Light:
  --bg #ffffff | --surface #ffffff | --surface-2 #f4f4f5 | --border #e4e4e7 | --fg #09090b | --muted #52525b (7.0:1 on surface-2)
  --accent-text and --button #5b3fd9 (6.65:1 on white, 5.6:1 on #ede9fe) | --accent-tint #ede9fe | --error #b42318
  hero glow #ede9fe -> #ffffff
Note: the reference site's own primary button (white on #7c5cff) is 4.15:1 and fails AA. Do not use that pair.

3. TYPOGRAPHY
- Body text: the system font stack, as now.
- Monospace stack for the brand, eyebrows, dates and numbers: ui-monospace, "SF Mono", "Cascadia Mono", Menlo, Consolas, "Liberation Mono", monospace.
- On kk pages check that the Kazakh letters (ә ғ қ ң ө ұ ү һ і) render in the mono stack. If a fallback renders them badly, use mono only for Latin text and digits.
- Sizes:
  - hero name: clamp(2.75rem, 1.6rem + 5vw, 4.5rem), weight 800, letter-spacing -0.03em
  - section h2 and page h1: clamp(1.75rem, 1.2rem + 2.2vw, 2.75rem), weight 800
  - eyebrow: 0.8125rem, mono, --accent-text, letter-spacing .08em
  - body: 1rem/1.65, 1.0625rem from 48em
  - text blocks: max 65ch
- No gradient or transparent text (TC-22 reads `color`).

4. LAYOUT
- <main> becomes full width. Content sits in `.wrap` containers: max 72rem (1152px), gutters 1rem (1.5rem from 48em).
- Section padding: 4rem on mobile, 6–7rem on desktop. Alternate section backgrounds with a subtle vertical gradient from --bg to --surface-2. Use background-image only; background-color stays --bg.
- TC-18 currently requires main ≤ 680px. This redesign changes that rule on purpose:
  - New rule for TC-18: every `main .wrap` is ≤ 1152px wide and centred within 2px, and paragraphs are ≤ 70ch.
  - Keep every other TC-18 assertion: no horizontal scroll, 7 visible nav links, `.cards` = 3 columns.
  - Record the change in docs/03_design.md and docs/05_traceability.md.

5. COMPONENTS
- Header:
  - Sticky at the top. Background is --bg at 80% alpha plus backdrop-filter: blur(12px), with a hairline bottom border. Add scroll-padding-top so anchors and the skip link are not hidden under it.
  - Brand (site.name) on the left: mono, --accent-text, bold.
  - Nav links: --muted text, --fg on hover. Current page: --fg plus a 2px --accent underline. Keep aria-current and the forced-colors rule.
  - Language switch on the right as a small segmented control: --surface-2 background; the current language uses --accent-tint with --accent-text.
  - Hamburger only below 48em, with the current behaviour (TC-17). The language switch stays visible on mobile (TC-01).
  - Between 48em and about 72em the header may use two rows. Check Kazakh for overflow.
  - A 2px violet scroll-progress bar on the header's bottom edge, pure CSS: animation-timeline: scroll(root), inside @supports and prefers-reduced-motion: no-preference.
- Hero (home):
  - A starfield canvas, plus a violet radial glow at the top (#4c1d95 at about 12% in dark, #ede9fe in light).
  - Content is left-aligned, max 40rem, in this order:
    - a mono eyebrow greeting (new key home.greeting: en "Hi, I'm", ru "Привет, я", kk "Сәлем, мен")
    - the h1 "Ali Nurkadyr" in --accent-text; the text stays exactly "Ali Nurkadyr" (TC-01)
    - `.role` in --fg, 1.25rem, semibold
    - `.lead` in --muted
    - two buttons: primary (filled --button) "See projects" and secondary (outline with --border, --fg text) "Contact"
  - From 48em: min-height min(88svh, 760px), content vertically centred.
  - Below 48em: no 100vh. Content starts about 2rem under the header, so the h1, .role, .lead and the language switch fit in 360×640 in all three languages (TC-01).
- Heading pattern for every section and inner-page header: centred mono eyebrow, then a large h2 (or the page h1), then a --muted subtitle of max 60ch.
- Inner pages:
  - A page-header band with the glow and a static CSS star pattern (no canvas), and an eyebrow above the h1.
  - Eyebrows are new short labels in kk/ru/en, for example projects "My work", plans "Roadmap", learning "Courses", about "Who I am", education "Studies", contact "Get in touch".
  - Remove the old short accent line under the h1.
- Cards:
  - --surface background, 1px --border, radius 12px, padding 1.5rem.
  - On hover and focus-within: border becomes --accent, translateY(-2px), box-shadow 0 10px 30px rgb(124 92 255 / .12).
- Chips (`.tags li`): --surface-2 background, 1px --border, --muted text, radius 6px, small size.
- Buttons: radius 8px, min-height 2.75rem, weight 600. The .button transition stays > 0 and ≤ .3s, and is 0 with reduced motion (TC-23).
- Inputs: --surface-2 background, --border, radius 8px. Focus is a 3px --accent-text outline. Focus rings stay `outline`, because the tests read the outline style.
- Icons:
  - A few hand-written 24×24 stroke icons: arrow, GitHub, graduation cap, award, chevron-up.
  - stroke="currentColor", aria-hidden="true", focusable="false".
  - Presentation attributes only, never style="" (CSP). No icon library.
- Footer: hairline top border. On the left: the brand in mono --accent-text plus © year. On the right: GitHub and Privacy links. No new tagline.
- Back-to-top:
  - A fixed 44px violet circle at the bottom right, only from 64em up, so it never covers the contact form on phones.
  - An `<a href="#top">` with visually-hidden localized text (new key ui.back_to_top). Put id="top" on the header; errors.spec checks that every #fragment has a target.

6. PAGES (map our content onto these patterns; content text unchanged)
- Home: the hero, then the Highlights section with the existing 3 cards (keep `.cards`, 3 columns from 48em). Each card gets an icon, title, text and an arrow link.
- Education: the page-header band, then the existing dl as one card: labels in mono --accent-text, values in --fg, rows split by hairlines. No timeline: facts.md has no years, so do not invent dates.
- Learning: a 2-column card grid (1 column on mobile) with a decorative mono index 01–06 (aria-hidden). Keep `ul.entries > li` with its `h2` and `p`.
- Projects:
  - A 2-column grid of project cards.
  - Each card starts with a decorative 16:9 cover made with CSS only (gradient + star pattern + a large mono initial or simple icon), aria-hidden.
  - No <img> in main (content.spec expects 0) and no screenshots.
  - Then name (h2), summary, tech chips, and links (repository, Hi.Events credit) as text links with an arrow.
  - Keep `.entries > li`, `h2`, `p`, `.tags li` and the existing rel/target attributes.
- About: two columns from 64em.
  - Left: intro, interests, and "Work" as a one-item timeline (a vertical violet line and dot, the date in mono --accent-text, role, text).
  - Right: skills as a tile grid (2 columns of --surface-2 tiles, wrapping text; existing items only, no new skills), then achievements with an award icon.
- Plans:
  - A vertical timeline with a centre line and violet dots, items alternating left/right from 64em.
  - On mobile: one column with the line on the left.
  - Keep `ul.entries > li` with its `h2` and `p`; add a modifier class.
- Contact: two columns from 64em.
  - Left: the form in a card. Keep form.contact-form, the field ids, .form-status and the honeypot.
  - Right: "Professional links" (a GitHub tile with icon) and the privacy statement card (#privacy).
  - No e-mail address anywhere.
- 404: a hero-like band with the starfield, a big "404" in mono --accent-text, the text, and the `main a.button` home link.
- Root language page (/): same tokens, three language cards.
- Also check the no-JS result page of contact.php (it uses /css/styles.css) still looks right. Do not edit contact.php.

7. MOTION AND STARFIELD (progressive enhancement)
- Starfield element and code:
  - `<canvas class="starfield" aria-hidden="true">` inside .hero and the 404 band, absolutely positioned behind the content, pointer-events: none.
  - Put the code in main.js. A new JS file would also need the ?v= hash in build.mjs ASSETS, TC-53 and verify-release, so avoid that.
- Stars and performance:
  - About 1 star per 7000 px² (max about 220), radius 0.3–1.4px, slow twinkle (alpha sine), very slow drift.
  - Cap DPR at 2. Use ResizeObserver.
  - Pause when the hero is off screen (IntersectionObserver) and on document.hidden.
  - Star colour comes from a CSS custom property, so both themes work, and it updates when the colour scheme changes.
  - Start after the first paint, so LCP is not delayed.
- With prefers-reduced-motion: reduce, draw one static frame and do not animate.
- Without JS: the same area shows a static CSS star pattern (radial-gradient dots or a data: SVG; img-src data: allows it).
- Reveal on scroll:
  - Only when html has .js and prefers-reduced-motion: no-preference.
  - Cards and timeline items fade up 12px over 400ms, via IntersectionObserver adding .is-visible.
  - Use classes only, never style attributes (CSP).
- Never hide or animate the hero h1, .role or .lead (LCP and TC-01). All content is fully visible without JS. The existing global reduced-motion rule stays.

8. HARD CONSTRAINTS (from the tests and the CSP)
- Keep these exactly:
  - one h1 per page
  - index h1 text exactly "Ali Nurkadyr"
  - `.hero .role` and `.hero .lead`
  - `.lang-switch` with 3 `a[data-lang]`
  - `.skip-link` first in tab order; `main#main` focusable
- Keep the menu hooks: `.menu-toggle` (hidden without JS and from 48em, at least 44px tall), `#site-nav ul`, 7 `#site-nav a`, Escape closes the menu.
- Keep `.cards` (3 columns from 48em), `.entries > li` with `h2` and `p`, and `.tags li`. No img in projects main. Every inline svg is aria-hidden.
- Keep the form hooks: `form.contact-form`, #f-name, #f-email, #f-message and their -error elements, `.form-status`, `#privacy`, `.hp`.
- TC-22 takes the first ancestor with a non-transparent background-color and ignores alpha and gradients:
  - Behind text, use opaque colours. rgba is allowed only when its RGB equals the page background, as in the header.
  - No violet rgba tints behind text.
  - Also check text against the lightest part of every glow by hand.
- No inline <script>, <style>, style="" or on* handlers. No external fonts, CDNs or images. No new localStorage keys.
- No horizontal scroll at 320px in kk, ru and en on every page, including the contact page with all errors shown.
- Borders of inputs and of the secondary button must be >= 3:1 against their background (WCAG 1.4.11). Add --border-strong (dark e.g. #6b6b78, light e.g. #8a8a96, verify the ratios) for them; the hairline --border is for decorative card edges only.
- The current site already has a dark scheme via prefers-color-scheme (default is light). Light is what most visitors will see: it must look finished too, with a visible star/glow treatment. Run TC-22 and pa11y for every new colour pair in BOTH schemes.
- The Learning index (01..N) is generated from the list, not hard-coded to 6.
- New UI strings go into kk.json, ru.json and en.json with identical keys (check-i18n). Short labels only, no new claims about me. Use the glossary terms.

9. STAGES (at least one small commit per stage)
1) Tokens, typography, header, footer, the layout container and the TC-18 update.
2) Home hero, starfield, highlight cards.
3) Inner pages: page-header band, cards, project covers, timelines, contact layout, 404, root page.
4) Motion polish (reveal, progress bar, back-to-top, hovers), evidence and docs.
After each stage run:
  - node scripts/check-i18n.mjs
  - node scripts/build.mjs
  - npx playwright test
  - npm run a11y (with npm run serve running)
  - npm run links
Fix failures in the design, never by weakening tests. The TC-18 change is the only planned test change. If another test looks wrong, stop and ask me.

10. EVIDENCE AND DOCS
- "Before" is docs/evidence/design-after/ (the current look).
- Save the same 6 views (ru index, projects and contact at 390 and 1440 px) to docs/evidence/redesign-after/, plus kk index at 390 and 1440 px, and light versions of ru index, projects and contact at 1440 px. Take them with reduced motion emulated, so all content is visible.
- Save the test outputs to docs/evidence/ with the next run numbers: playwright-run12, pa11y-run7, linkinator-run6.
- Lighthouse: run it only if it is already available locally (do not install anything).
  - Run it in mobile and desktop modes on en/, en/projects and kk/contact.
  - NFR-06 needs mobile performance ≥ 90 and each page under 500 KB.
  - If it was not run, say so.
- Update docs/03_design.md: a visual design section (tokens, components, motion, the new TC-18 rule). Update docs/05_traceability.md: the TC-18 change and the new run numbers. Add a follow-up note under D-09 in docs/06_defects.md.
- Build release r6 with SITE_URL=https://alinurkadyr.site.je and run node scripts/verify-release.mjs. Do not upload it.

11. FINAL REPORT
- What changed in each stage, with commit hashes.
- Real counts for Playwright, pa11y, i18n keys, linkinator and Lighthouse (or "not run").
- The release zip name and its sha256.
- A table of every new i18n key with its kk/ru/en text for my review (Kazakh especially).
- A list of every number and document that changed (i18n key count, test counts, release name and sha, commit ids). Update docs and README only with numbers you measured.
- Anything you could not do or verify, and every deviation from this spec with the reason.
</pasted_content id="1818">
~~~~

## Complete response
~~~~
Stage 2 checks pass. Committing.

Mutation detected, CSS restored. Now stage 3 checks (pa11y, links, axe).

Dark violet redesign is built and committed in four stages, and release r6 is ready and not uploaded. Playwright passes 115 tests, pa11y 26/26 (with one scoped exception, below), links 26/26, and the i18n check passes with 167 keys. Lighthouse was not run, so the mobile ≥ 90 performance target is unmeasured.

## Commits
| Stage | Commit | What changed |
|---|---|---|
| 1 | `2604fcc` | Dark and light tokens, mono brand, sticky blurred header, footer, full-width `.wrap` layout, new TC-18 rule |
| 2 | `c94c370` | Hero with starfield canvas and glow, highlight cards with icons, TC-55, scoped pa11y cap, `scripts/axe-needs-review.mjs` |
| 3 | `5282db4` | Page-header bands, all inner pages, 404 band, root-page cards, 6 eyebrow strings |
| 4 | `25bc5bd` | Reveal on scroll, scroll-progress bar, back-to-top, hover polish |
| docs | `c5cfb67` | Evidence, `docs/03_design.md` section 7, traceability, D-09 follow-up, README |

## Measured results
- **Playwright run 12:** 115 passed, 0 failed, 0 skipped (103 earlier + 12 new TC-55 tests). Evidence is `playwright-run12-redesign.txt`.
- **pa11y run 7:** 26/26 URLs, 0 errors.
- **linkinator run 6:** 26 links, 0 broken.
- **i18n:** 167 keys, up from 158, with 0 `TODO(Ali)`.
- **Direct axe run:** 0 violations and 944 needs-review results, all `color-contrast` (`axe-needs-review-run7.txt`).
- **Lighthouse:** not installed locally and nothing was installed. The heaviest page is 44,365 bytes uncompressed, under the 500 KB budget.
- **Release r6:** `release/alinurkadyr-site-release-2026-12-04-r6.zip`, sha256 `0ec395783fc0b946098ea8a10f0c367e75b05800231221f066d00f4b5c4ffb3a`. `verify-release.mjs` reports "Release check OK" (41 files, 484,262 bytes).

## New i18n keys for your review (Kazakh especially)
| Key | kk | ru | en |
|---|---|---|---|
| `home.greeting` | Сәлем, мен | Привет, я | Hi, I'm |
| `home.highlights_eyebrow` | Шолу | Обзор | Overview |
| `education.eyebrow` | Оқу жолы | Учёба | Studies |
| `learning.eyebrow` | Курстар | Курсы | Courses |
| `projects.eyebrow` | Менің жұмыстарым | Мои работы | My work |
| `about.eyebrow` | Мен кіммін | Кто я | Who I am |
| `plans.eyebrow` | Жол картасы | Дорожная карта | Roadmap |
| `contact.eyebrow` | Байланысу | Связаться | Get in touch |
| `ui.back_to_top` | Жоғарыға өту | Наверх | Back to top |

`contact.eyebrow` in Kazakh duplicates the existing "Contact" button text.

## Deviations
- **pa11y exception (as you approved):**
  - pa11y caps axe's needs-review results at warning on the 24 language pages and on `/`, which redirects to a language home. Real violations stay errors and the root `/404.html` stays strict.
  - pa11y cannot filter by rule, so the cap covers needs-review results of any rule, not only `color-contrast`. The axe script fails if any other rule shows needs-review.
  - TC-55 mutation checks (done once, reverted): disabling the star keep-out and raising the dark dot alpha to .6 each make it fail.
- **Stars kept away from text:** canvas stars fade out near any text box. The static dot pattern is dimmer (dark .14, light .2 alpha) than I first drew it, so TC-55 passes.
- **Gradients and glows on child elements:** they sit on aria-hidden child elements (`.section-bg`, the canvas, `.band-bg`) instead of a `background-image` on the section. Pseudo-elements made axe report more needs-review items.
- **`id="top"`:** it is on a `<div>` at the top of `<body>`, not on the header, because a sticky header cannot be scrolled to.
- **Back-to-top:** it appears only after 600 px of scrolling.
- **Smaller layout choices:**
  - Two icons more than you listed (code, route) for the home cards.
  - Eyebrows appear only above page headings and the home highlights.
  - The About intro is the page subtitle rather than a left-column paragraph.
  - Skill tiles are one column below 30em.
  - Language-switch targets are 40 px high.
- **`axe-core` import:** `scripts/axe-needs-review.mjs` imports `axe-core`, which is installed as a pa11y dependency but is not declared in `package.json`. I did not add a dependency.
- **NFR number:** you wrote NFR-04, but accessibility is NFR-03 in the traceability (NFR-04 is privacy), so the docs say NFR-03.

## Not verified
- Mono font coverage for Kazakh letters: only macOS (Menlo) was checked. Windows, Android and Linux mono fonts were not.
- No second user test on the new look, no real phones, and no browsers other than Chrome.
- The kk/ru/en strings above are unreviewed.
~~~~

## Evaluation
- Output used: Spec reviewed before sending, 5 corrections added (input border contrast, light theme, generated index, kk screenshots, list of changed numbers). The agent ran four stages with the full test suite after each.
- Problems found: axe cannot measure contrast over canvas and gradients: 944 needs-review, 0 violations, pa11y failed on the home pages. Lighthouse was not run by the agent.
- Changes made by me: Prompt corrected by me before sending. Agent changes: commits 2604fcc to c5cfb67, code not edited by hand.
- Verification (tests, commands, sources): Playwright 115 of 115, pa11y 26 of 26 with one scoped exception, linkinator 26, i18n 167 keys, axe 0 violations, TC-55 mutation-checked.
- Decision: Accepted. Deviation approved by me: pa11y caps needs-review at warning for all rules, compensated by TC-55 and the axe script.
