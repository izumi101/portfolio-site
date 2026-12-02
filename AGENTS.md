# AGENTS.md

Instructions for AI coding agents working in this repository. Read this file first, then `docs/01_requirements.md`, `docs/02_content_privacy.md`, `docs/03_design.md`.

## Project
Personal website of Ali Nurkadyr, trilingual (Kazakh `kk`, Russian `ru`, English `en`), static, responsive, accessible. Deployed manually to InfinityFree by the owner. Course: Software Engineering TSIS #01.

## Scope
- Pages per language: index, education, learning, projects, about, plans, contact, 404.
- Static build via `scripts/build.mjs` (Node 20+, no runtime dependencies) into `dist/`.
- One PHP endpoint `dist/api/contact.php` for the contact form.
- Out of scope: authentication, databases, analytics, cookies for tracking, paid services, external CDNs.

## Hard rules
1. Never invent facts about the owner. Use only `content/facts.md`. If a fact is missing, write `TODO(Ali)` in the content file and tell the owner.
2. Never publish: phone, address, student ID, grades, documents, teammates' names, employer internal data.
3. Do not connect to, deploy to, or modify any remote system (hosting, production, GitHub settings). The owner deploys manually.
4. No secrets in the repository. No credentials in code, docs or commits.
5. Ask before adding any dependency. Runtime dependencies are not allowed, with one exception approved by the owner on 2026-12-02: PHPMailer 6.12.0, vendored for server-side SMTP (ADR-08); dev dependencies only for testing (Playwright, pa11y-ci, linkinator, Lighthouse).
6. Keep content separate from presentation: text lives in `content/*.json`, not in templates.
7. Every important change gets a small commit with a meaningful message.

## Commands
- Build: `node scripts/build.mjs`
- Check translations: `node scripts/check-i18n.mjs`
- Serve locally: `npx serve dist`
- Links: `npx linkinator dist --recurse`
- Accessibility: `npx pa11y-ci`
- Performance: `npx lighthouse http://localhost:3000/en/ --preset=desktop`
- Tests: `npx playwright test`

## Conventions
- HTML: semantic elements, one `<h1>` per page, `lang` on `<html>`, UTF-8, skip link, `aria-current="page"` on active nav item.
- CSS: mobile-first, CSS variables, no framework, system font stack, contrast at least 4.5:1, visible focus, respect `prefers-reduced-motion`.
- JS: vanilla ES modules, no frameworks, progressive enhancement (site must work without JS).
- i18n: identical keys in `kk.json`, `ru.json`, `en.json`; no empty values; terminology from `content/glossary.md`.
- File names: lowercase, hyphen-separated.
- Alt text in the page language; decorative images use `alt=""`.

## Acceptance criteria (summary)
See AC-01 to AC-14 in `docs/01_requirements.md`. A task is done when: build and i18n check pass, links check passes, no horizontal scroll at 320 px, keyboard navigation works, all three languages are complete, no hard rule is violated.

## Context for prompts
Repository map: `content/` text and facts, `src/` templates/CSS/JS, `scripts/` build tools, `tests/` Playwright tests, `docs/` engineering documents, `ai-log/` AI exchange records, `dist/` generated output.
