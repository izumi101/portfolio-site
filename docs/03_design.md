# T3. Software Design and UML

## 1. Sitemap

```
/ (root: language redirect)
├── /kk/  ── index, education, learning, about, projects, plans, contact, 404
├── /ru/  ── index, education, learning, about, projects, plans, contact, 404
└── /en/  ── index, education, learning, about, projects, plans, contact, 404
```

Each language has an identical set of 8 pages. Navigation order: Home, Education, Learning, Projects, About, Plans, Contact.

## 2. Low-fidelity wireframes

### Desktop (1280 px)
```
+------------------------------------------------------------------+
| [skip link]                                                      |
| Ali Nurkadyr        Home Education Learning Projects About       |
|                     Plans Contact                [ KK | RU | EN ] |
+------------------------------------------------------------------+
|                                                                  |
|  Short intro (h1 + 1-2 sentences)            [ portrait (opt.) ] |
|  [ See projects ]  [ Contact ]                                   |
|                                                                  |
|  ---- Highlights: Education | Projects | Plans (3 cards) -------- |
|                                                                  |
+------------------------------------------------------------------+
| Footer: GitHub - Contact - Privacy - (c) 2026 Ali Nurkadyr       |
+------------------------------------------------------------------+
```

### Mobile (360 px)
```
+---------------------------+
| Ali Nurkadyr     [menu]   |
| [ KK | RU | EN ]         |
+---------------------------+
| h1 + intro                |
| [ See projects ]          |
| [ Contact ]               |
|---------------------------|
| Card: Education           |
| Card: Projects            |
| Card: Plans               |
+---------------------------+
| Footer links              |
+---------------------------+
```
Mobile menu is a native `<details>`/button disclosure that works with keyboard and without heavy JS; the language selector stays visible outside the menu.

## 3. Architecture

Static multi-page site generated at build time. No runtime framework, no backend except one small PHP endpoint for the contact form.

Components:
- `content/{kk,ru,en}.json`: all translatable text, page titles, descriptions, validation messages.
- `content/facts.md`: confirmed personal facts (source of truth, reviewed by Ali).
- `src/templates/*.html`: page templates with placeholders; `src/css/styles.css`; `src/js/main.js` (language memory, menu, form validation).
- `scripts/build.mjs`: renders templates with each language JSON into `dist/{kk,ru,en}/` and creates the root redirect page, sitemap and 404 pages.
- `scripts/check-i18n.mjs`: fails the build if a key exists in one language but not in another, or if a value is empty.
- `dist/`: what is uploaded to InfinityFree `htdocs/`.
- `dist/api/contact.php`: validates, escapes, rate-limits and sends the message.

Page structure: header (brand, nav, language selector), `<main>` with one `<h1>`, footer. All pages share one template shell, so navigation and terminology are consistent.

Navigation: relative links within the same language directory (`/ru/projects.html`). Current page highlighted with `aria-current="page"`.

Language-switching mechanism: every page contains links to the same page in the other two languages (generated at build time with `hreflang` alternates). JS saves the choice in `localStorage` key `lang`. The root `index.html` reads `localStorage`, then `navigator.language`, otherwise English, and redirects; a `<noscript>` block shows three plain links.

Storage approach: no database and no cookies. Only `localStorage.lang` in the visitor's browser. Contact messages are sent by e-mail and not stored on the server except an optional rate-limit counter file (IP hash and timestamp, deleted after one hour).

## 4. Design decisions (ADR) and trade-offs

**ADR-01: Separate static pages per language instead of client-side JavaScript translation.**
- Decision: generate `/kk/`, `/ru/`, `/en/` pages at build time.
- Pros: correct `lang`, title and description per page; works without JS; crawlers and screen readers see the right language; fast.
- Cons: build step required; three copies of HTML to upload; more files.
- Rejected: one page with `data-i18n` swapping at runtime (simpler to upload but wrong metadata, flash of untranslated text, fails without JS).

**ADR-02: Handwritten CSS and vanilla JS instead of a CSS framework.**
- Decision: one small stylesheet with CSS variables and a mobile-first grid.
- Pros: zero runtime dependencies, tiny page weight, full control, easier to explain.
- Cons: more manual work for components; no ready-made patterns.
- Rejected: Bootstrap or Tailwind (allowed, but add weight or a build toolchain and make the site look generic).

**ADR-03: No authentication.**
- Decision: all content is public and safe to publish, so no private area exists.
- Pros: no password storage, no session or account attack surface; matches the rule that cosmetic login earns no credit.
- Cons: no private photos or documents can be shown.
- Rejected: cosmetic login (no real access control) and a real login (needs a threat model and server code for no content benefit).

**ADR-04: Contact via form with PHP endpoint plus `mailto` fallback.**
- Decision: keep the e-mail address out of HTML where possible; validate on server.
- Pros: reduces address scraping; demonstrates validation and graceful failure.
- Cons: PHP `mail()` on free hosting may be limited or land in spam; needs a fallback.
- Rejected: third-party form services (privacy and dependency concerns).

**ADR-05: Subdomain choice.**
- Decision: Ali picks one: `<studentID>.freedev.app` (teacher's example) or a name-based subdomain.
- Trade-off: the student ID is a private identifier by the assignment's wording, but the teacher uses it as an acceptable example; a name-based subdomain avoids the question entirely.

## 5. UML (editable Mermaid source)

Source files are in `docs/diagrams/`.

### 5.1 Sequence diagram: language switching (`docs/diagrams/sequence_language_switch.mmd`)
```mermaid
sequenceDiagram
    actor V as Visitor
    participant B as Browser
    participant S as Web server (InfinityFree)
    V->>B: Open site root /
    B->>B: Read localStorage.lang or navigator.language
    B->>S: GET /ru/index.html
    S-->>B: HTML (lang=ru, UTF-8)
    V->>B: Click EN on /ru/projects.html
    B->>B: Save localStorage.lang = en
    B->>S: GET /en/projects.html
    S-->>B: HTML (lang=en)
    B-->>V: Same page in English
```

### 5.2 Component diagram: build and deployment (`docs/diagrams/component_architecture.mmd`)
```mermaid
flowchart LR
    subgraph Source
        C[content JSON kk ru en]
        T[templates HTML]
        S[CSS and JS]
        F[facts.md]
    end
    subgraph Build
        K[check-i18n.mjs]
        B[build.mjs]
    end
    subgraph Output
        D[dist kk ru en]
        P[api contact.php]
    end
    H[(InfinityFree htdocs)]
    F -. reviewed by Ali .-> C
    C --> K --> B
    T --> B
    S --> B
    B --> D
    D --> H
    P --> H
```

### 5.3 Class diagram: build script modules (`docs/diagrams/class_build.mmd`)
```mermaid
classDiagram
    class Builder {
      +loadContent(lang)
      +renderPage(template, content)
      +writeDist(lang)
      +buildRootRedirect()
      +buildSitemap()
    }
    class I18nChecker {
      +compareKeys(kk, ru, en)
      +findEmptyValues()
      +report()
    }
    class Template {
      +name
      +placeholders
    }
    class ContentBundle {
      +lang
      +pages
      +ui
      +meta
    }
    Builder --> Template
    Builder --> ContentBundle
    I18nChecker --> ContentBundle
```

## 6. Multilingual plan
- Languages: KK, RU, EN (required). Optional later: none in this release.
- Glossary file `content/glossary.md` fixes terminology (for example "Information Systems" = "Ақпараттық жүйелер" / "Информационные системы").
- Every UI string, nav label, button, validation message and meta tag lives in `content/<lang>.json` with the same keys.
- `check-i18n.mjs` blocks the build on missing or empty keys.
- Manual review checklist: Kazakh letters, terminology consistency, no machine-translation artifacts, same meaning across all three.
