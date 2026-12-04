# AI exchange 12: Fix mobile performance regression after the redesign

- Exchange no.: 12
- Phase: debugging, testing
- Date and time: 2026-12-04
- Tool and model (as shown): Claude Code (desktop app), model: Sonnet 5.5
- Context provided: AGENTS.md, docs/01-03, content/facts.md, repository files
- Linked requirements: NFR-06, D-10

## Exact prompt
~~~~
<pasted_content id="1818">
Prompt #12. Fix mobile performance regression from the redesign (NFR-06)

CONTEXT
- Lighthouse mobile on http://127.0.0.1:4173/en/ (built with SITE_URL=http://127.0.0.1:4173) gives Performance 80 (was 100 before the redesign): FCP 1.0 s, LCP 1.0 s, CLS 0, but Total Blocking Time 880 ms (score 0.32) and main-thread work 2.1 s (score 0). Accessibility, Best Practices and SEO are 100. NFR-06 needs mobile performance >= 90.
- Read first: AGENTS.md, docs/03_design.md section 7, src/js/main.js (starfield, reveal, back-to-top), src/css/styles.css.
- Rules as before: do not change facts, content text, contact.php, config.php, .htaccess/CSP or the privacy statement. Do not deploy or contact any remote host. Do not weaken any test. Ask me before adding a dependency, a font or a localStorage key. Do not touch files under ai-log/ and leave other untracked files alone.
- You may run `npx lighthouse` (it uses the npx cache only; do NOT add it to package.json). Use: CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npx lighthouse http://127.0.0.1:4173/en/ --chrome-flags="--headless=new" --only-categories=performance --output=json --output-path=/tmp/lh.json
  Serve with `npm run serve` after `SITE_URL=http://127.0.0.1:4173 node scripts/build.mjs`.

TASK
1. MEASURE FIRST, do not guess. Run Lighthouse 3 times and keep the median. Read the long-tasks, mainthread-work-breakdown and bootup-time audits and the trace to see which of these costs the most: starfield canvas drawing, the sticky header backdrop-filter blur, large radial gradients and glows, the scroll-progress animation, the reveal IntersectionObserver, layout/paint of cards with box-shadow. Test by disabling each candidate one at a time and re-measuring. Save a table (candidate, TBT, performance score) to docs/evidence/lighthouse-run3-diagnosis.txt.
2. FIX the biggest costs with the least visible change. Ideas, use only what the measurement supports:
   - Start the starfield after the load event and an idle moment (requestIdleCallback with a timeout, fallback setTimeout), not right after first paint, so it stays out of the TBT window; draw one static frame first.
   - Cap animation to about 30 fps, use fewer stars on small screens (for example 1 per 14000 px2, max 90 below 48em), batch all stars into one path or a few alpha buckets, no per-frame gradients or shadowBlur, avoid per-frame getComputedStyle, reuse the offscreen canvas.
   - If backdrop-filter is costly: keep the header opaque-ish with --bg at 92% alpha (RGB must equal the page background, TC-22 rule) and remove the blur only below 48em or entirely, whichever the measurement justifies.
   - Reduce huge blur or gradient layers (smaller glow area, no filter: blur, static background instead of animated).
   - Keep TC-55 passing: stars must still keep out of text boxes and the dot alpha limits stay.
3. TARGET: median mobile performance >= 90 on en/, en/projects.html and kk/contact.html (also run desktop preset). If the target cannot be reached without changing the design noticeably, stop and tell me what the cheapest remaining option costs. Do not invent numbers.
4. After the fix run: node scripts/check-i18n.mjs, node scripts/build.mjs (with SITE_URL), npx playwright test, npm run a11y (with npm run serve running), npm run links. Fix failures in the design, never by weakening tests. Save outputs as playwright-run13, pa11y-run8, linkinator-run7, and the final Lighthouse results as docs/evidence/lighthouse-run3-redesign.txt (before: 80, after: ...; keep the "before" numbers in the file).
5. Update docs: docs/03_design.md section 7 (what changed and why), docs/05_traceability.md (NFR-06 row with the real numbers, run numbers), docs/06_defects.md (new defect D-10: performance regression found by Lighthouse after the redesign, with cause and fix).
6. Commit in small commits. Build release r7 with SITE_URL=https://alinurkadyr.site.je and run node scripts/verify-release.mjs. Do not upload it. Do not create a tag.

FINAL REPORT
- Cause (measured), what you changed, commit hashes.
- Lighthouse before/after table (median of 3) for the three pages, mobile and desktop.
- Real counts for Playwright, pa11y, links, i18n keys.
- r7 zip name and sha256.
- Anything not verified, and every deviation from this prompt with the reason.
</pasted_content id="1818">
~~~~

## Complete response
~~~~
Checks pass. Now the final Lighthouse set (3 pages, mobile and desktop, median of 3), plus a 10× CPU stress run.

Now docs (design 7.4, traceability, D-10), then commits.

I could not reproduce your Performance 80. Here, mobile `/en/` scores 100 (TBT 0 ms, main thread 544 ms), so the cause below is inferred from measurements, not from a reproduced failure. I changed the starfield, which was the only measurable cost, and every page and preset now scores 100 locally. I can't confirm the fix on your machine from here.

## Cause (measured)
The CPU slowdown stress runs at 6× and 10× also scored 100 with TBT 0. At 10× I switched off one candidate at a time and compared main-thread work:

| Candidate disabled | Main thread (ms) |
|---|---|
| none | 1343 |
| starfield canvas | 544 |
| header blur | 1660 |
| hero glow gradient | 2093 |
| scroll-progress animation | 1063 |
| reveal observer | 1339 |

Only the starfield matters, at about 800 ms. The blur, glow and progress-bar rows are within noise; the machine was loaded. The old code started the starfield right after first paint and drew 220 stars at 30 fps, which on a slower or busier device lands inside the blocking-time window. The full table is in `docs/evidence/lighthouse-run3-diagnosis.txt`.

## What changed
Only `src/js/main.js` (commit `ceca6f0`):
- The starfield starts after the load event and an idle moment, with one static frame first.
- Below 768 px there are at most 90 stars and the device pixel ratio is 1.
- Stars are drawn in 6 alpha buckets (6 fills per frame).
- Star keep-out and alpha limits are unchanged, so TC-55 still passes.
- I left the header blur, glow and other motion alone because the measurement did not justify touching them.

Other commits: `fb32117` (evidence) and `e36d462` (docs: design 7.7, NFR-06 row, D-10).

## Lighthouse, median of 3
Performance, TBT 0 ms, CLS 0 in every row below. TBT was 0 to 2 ms with the 10× CPU slowdown; the first row (mobile `/en/`) had only 2 parsable runs, so its median is of those 2.

| Page | Before (c5cfb67, measured here) | Before (your run) | After mobile | After desktop | After mobile, 10× CPU |
|---|---|---|---|---|---|
| `/en/` | 100 | 80 | 100 | 100 | 100 |
| `/en/projects.html` | 100 | not given | 100 | 100 | 100 |
| `/kk/contact.html` | 100 | not given | 100 | 100 | 100 |

Final numbers are in `lighthouse-run3-redesign.txt`, with your 80 kept as the "before".

## Checks
- **Playwright run 13:** 115 passed, 0 failed.
- **pa11y run 8:** 26/26 URLs, 0 errors (same scoped exception as before).
- **Links:** 26, 0 broken (linkinator run 7).
- **i18n:** 167 keys.

## Release r7
`release/alinurkadyr-site-release-2026-12-04-r7.zip`, sha256 `f481616818fe6bc5badc0d700cf9c6523194102f156a264b86b2e52e212a27cd`. `verify-release.mjs` reports "Release check OK". Not uploaded, no tag.

## Not verified and deviations
- **Your machine:** re-run Lighthouse there to confirm the 80 is gone.
- **Scope:** real phones, a real network, and gzip were not tested, and I only re-ran the performance category (accessibility, best practices and SEO were not re-run this round).
- **Stress runs:** the 6×/10× CPU runs are my extra measurement, not part of your prompt.
- **Untracked `ai-log/` files:** I left them untouched.
- **Empty Lighthouse evidence file:** `lighthouse-run3-redesign.txt` already existed, untracked and empty, and I wrote it as asked.
- **Cause is inferred:** D-10 says so explicitly.
~~~~

## Evaluation
- Output used: Prompt prepared from my own Lighthouse run (Performance 80, TBT 880 ms). The agent was told to measure first and not to guess.
- Problems found: The agent could not reproduce the 80 (its runs scored 100). The cause is inferred from a disable-one-at-a-time experiment: the starfield is about 800 ms of main-thread work at 10x CPU slowdown.
- Changes made by me: Agent changes: ceca6f0 (src/js/main.js only), fb32117, e36d462. I did not edit code by hand.
- Verification (tests, commands, sources): Playwright 115 of 115, pa11y 26 of 26 with the same scoped exception, linkinator 26, i18n 167 keys, agent Lighthouse medians of 3 at 100 on three pages. My own re-run is in docs/evidence/lighthouse-run4-owner-machine.txt.
- Decision: Accepted as a precaution. The regression was not reproduced by the agent, so my re-run decides.
