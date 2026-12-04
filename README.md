# Ali Nurkadyr: personal website (KK / RU / EN)

Trilingual static personal website built for Software Engineering TSIS #01 through a documented vibe-coding workflow.

- Vibe-coding tool: Claude Code (model name recorded in each `ai-log/` entry)
- Hosting: InfinityFree free hosting + free subdomain (HTTPS)
- Status: release r5 is deployed (2026-12-02, https://alinurkadyr.site.je). The dark violet redesign (D-09 follow-up, 2026-12-04) is built as release r6 but **not uploaded**: the owner deploys it by hand. Live site: https://alinurkadyr.site.je
- Tests: 115 Playwright tests (34 against real PHP), pa11y-ci 26/26 URLs (scoped exception for text over the canvas, see `docs/03_design.md` section 7.5), linkinator, i18n check; traceability in `docs/05_traceability.md`, live checks in `docs/07_deploy_checklist.md`
- Known limitations: `docs/06_defects.md` (open issues) and the report

## Structure
```
AGENTS.md        instructions for AI agents
content/         facts.md (source of truth), glossary.md, kk/ru/en JSON
src/             templates, CSS, JS
scripts/         build.mjs, check-i18n.mjs
tests/           Playwright tests mapped to acceptance criteria
docs/            requirements, privacy, design, UML sources, traceability, tests
prompts/         initial prompt and follow-ups
ai-log/          AI exchanges and agentic review
dist/            generated site, uploaded to InfinityFree htdocs/
```

## Commands
```
node scripts/check-i18n.mjs
node scripts/build.mjs
npx serve dist
```
More in `AGENTS.md`.

## Engineering documents
1. `docs/01_requirements.md`: audience, FR/NFR, user stories, acceptance criteria, backlog
2. `docs/02_content_privacy.md`: content inventory, privacy classification, risk assessment
3. `docs/03_design.md`: sitemap, wireframes, architecture, ADRs, UML (Mermaid sources in `docs/diagrams/`)

## Deployment (manual, by the owner)
Run the build, upload the contents of `dist/` to InfinityFree `htdocs/` through File Manager or FTP, then test the public HTTPS URL in every language.

## Licences and third-party items
- Code: MIT (see LICENSE).
- Text and photos: all rights reserved by Ali Nurkadyr.
- Icons: own inline SVG or Lucide (ISC), listed here if used.
- Fonts: system font stack, no external font files.
- Runtime dependencies: none in the browser. Server side only: PHPMailer 6.12.0 (GNU LGPL 2.1, unmodified, vendored in `src/php/vendor/phpmailer/` with its `LICENSE`; see ADR-08 in `docs/03_design.md`). Dev dependencies (testing only): Playwright, pa11y-ci, linkinator, Lighthouse.
