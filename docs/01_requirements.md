# T1. Requirements Baseline and Agile Plan

Project: Vibe-coded personal website of Ali Nurkadyr (KBTU, Information Systems)
Course: Software Engineering, TSIS #01
Version: 1.0 (baseline, before Checkpoint #1)

## 1. Context

### 1.1 Target audience
| ID | Audience | What they want |
|----|----------|----------------|
| A-01 | Teacher and teaching assistants | Verify the engineering process and the working site |
| A-02 | Recruiters and internship hosts (KZ and international) | Quickly understand education, skills, projects |
| A-03 | Peers, classmates, collaborators | Find projects and a contact method |
| A-04 | Kazakh-, Russian- and English-speaking visitors | Read everything in their own language |

### 1.2 User goals
- G-01: understand in under 30 seconds who Ali is and what he studies.
- G-02: find education, projects and contact details in at most 2 clicks.
- G-03: read all essential content in Kazakh, Russian or English without losing the current page.

### 1.3 Scope
In scope: static multilingual personal site (KK/RU/EN), responsive, accessible, privacy-aware, deployed on InfinityFree over HTTPS, with documented engineering evidence.

### 1.4 Exclusions
- No user accounts, no authentication, no private/restricted area (see ADR-03).
- No publication of grades, documents, phone, home address, student ID in content, or personal photos of other people.
- No internal data or screenshots from the employer's systems.
- No paid hosting, domain or subscription.
- No analytics or tracking cookies.

### 1.5 Constraints
- C-01: Hosting only InfinityFree + free subdomain (HTTPS).
- C-02: Free tokens of the vibe-coding tool only.
- C-03: Deadline December 06, 2026 23:59:59; submission by e-mail in the required format.
- C-04: Individual work; the student must be able to explain all code.

### 1.6 Risks
| ID | Risk | Likelihood | Impact | Mitigation |
|----|------|-----------|--------|------------|
| R-01 | InfinityFree outage or slow deploy near deadline | Medium | High | Deploy a first version by Dec 4; keep a zip backup; record hosting limitations |
| R-02 | Kazakh text is machine-translated and sounds wrong | High | Medium | Manual review of every KK string; glossary; second reader |
| R-03 | AI invents achievements or claims | Medium | High | Content only from `content/facts.md` approved by Ali; claim review in agentic review |
| R-04 | Site looks too similar to another student's | Low | Critical | Own structure, own copy, own visual identity; no shared templates |
| R-05 | Oversharing about employer or teammates | Medium | High | Privacy classification (T2); permission before naming others |
| R-06 | Free tokens run out | Medium | Medium | Plan prompts; small context; use local build script instead of regeneration |
| R-07 | Contact form abused by spam | Medium | Low | Honeypot, server-side validation, rate limit, mailto fallback |

## 2. Functional requirements

| ID | Requirement | Priority |
|----|-------------|----------|
| FR-01 | The home page shows a short introduction and a visible language selector (KK / RU / EN). | Must |
| FR-02 | An Education page presents KBTU, the major (Information Systems), year of study and previous high school. | Must |
| FR-03 | A Learning page presents completed subjects or a selected learning portfolio with accurate descriptions. | Must |
| FR-04 | An About page presents interests, achievements and extracurricular activities. | Must |
| FR-05 | A Projects page presents projects or evidence of skills; external links appear only when safe to publish. | Must |
| FR-06 | A Plans page presents future study and career plans. | Must |
| FR-07 | A Contact page offers a contact method that does not expose unnecessary personal data, professional links and a short privacy statement. | Must |
| FR-08 | A visitor can switch language from every main page and lands on the same page in the new language; the choice is remembered. | Must |
| FR-09 | Each page has a localized title, meta description and correct `lang` attribute; all UI labels and validation messages are localized. | Must |
| FR-10 | The contact form validates input on client and server and shows localized error and success messages. | Should |
| FR-11 | A localized 404 page offers links back to the home page. | Should |
| FR-12 | The site offers subtle animations that respect `prefers-reduced-motion`. | Could |

## 3. Non-functional requirements

| ID | Category | Requirement | How measured |
|----|----------|-------------|--------------|
| NFR-01 | Responsiveness | Layout works from 320 px to 1920 px width without horizontal scrolling. | Manual + Playwright viewport checks |
| NFR-02 | Usability | Any page is reachable within 2 clicks from the home page; navigation is consistent on all pages. | Manual user test |
| NFR-03 | Accessibility | Meets WCAG 2.2 AA basics: semantic HTML, alt text, contrast 4.5:1, visible focus, keyboard navigation, skip link. | pa11y / axe + keyboard test |
| NFR-04 | Privacy | No private identifiers, address, phone, grades or documents; no tracking; privacy statement published. | Content review checklist |
| NFR-05 | Security | HTTPS only; no secrets in the repository; server-side validation and output escaping; security headers where hosting allows. | Security review, repo scan |
| NFR-06 | Performance | Mobile Lighthouse Performance at least 90; each page under 500 KB transferred; no render-blocking third-party code. | Lighthouse |
| NFR-07 | Maintainability | No runtime dependencies in the browser and one vendored server-side library (PHPMailer, ADR-08); content separated from templates; build and check commands documented. | Code review, README |
| NFR-08 | Compatibility | Works in the latest two versions of Chrome, Firefox, Safari, Edge; iOS Safari; Android Chrome. | Manual matrix |
| NFR-09 | Internationalization | UTF-8 everywhere; Kazakh letters (ә ғ қ ң ө ұ ү һ і) render correctly; consistent terminology. | Visual check on deployed site |
| NFR-10 | Reliability | Missing JS or a failed request does not break reading; source files are backed up. | No-JS test, backup record |

## 4. User stories and acceptance criteria

Format: Given / When / Then.

**US-01.** As a recruiter, I want to see who Ali is on the first screen so that I can decide quickly whether to read more. (FR-01)
- AC-01: Given I open the home page, When it loads, Then I see name, one-sentence introduction, study programme and the language selector without scrolling on a 360x640 screen.

**US-02.** As a Russian-speaking visitor, I want to switch the whole site to Russian so that I can read it comfortably. (FR-08, FR-09)
- AC-02: Given I am on any main page in English, When I choose RU, Then I land on the same page in Russian and `<html lang>` is `ru`.
- AC-03: Given I chose a language, When I reopen the site root later, Then I am sent to my last chosen language.

**US-03.** As a Kazakh-speaking visitor, I want all content in Kazakh so that nothing is left untranslated. (FR-08, FR-09, NFR-09)
- AC-04: Given I switch to KK, When any main page renders, Then no English or Russian placeholder text remains and Kazakh letters display correctly.

**US-04.** As a teacher, I want to see education and learning content so that I can verify the student's profile. (FR-02, FR-03)
- AC-05: Given I open Education, When the page loads, Then I see KBTU, the major, year of study and high school.
- AC-06: Given I open Learning, When the page loads, Then each listed subject has a short accurate description.

**US-05.** As a peer, I want to find Ali's projects so that I can see his skills. (FR-05)
- AC-07: Given I open Projects, When the page loads, Then each project has a description, technologies and a link only if it is safe to publish.

**US-06.** As a visitor, I want to contact Ali without his phone or home address being exposed. (FR-07, FR-10)
- AC-08: Given I open Contact, When the page loads, Then I see an e-mail or form, professional links and the privacy statement, and no phone or address.
- AC-09: Given I submit the form with an invalid e-mail, When I press Send, Then I see a localized error message next to the field and nothing is sent.
- AC-10: Given I submit valid data, When the server accepts it, Then I see a localized success message.

**US-07.** As a mobile visitor, I want the site to fit my screen so that I do not need to zoom or scroll sideways. (NFR-01)
- AC-11: Given a viewport of 320 px, When I open any page, Then there is no horizontal scrollbar and the menu is operable by touch.

**US-08.** As a keyboard or screen-reader user, I want to navigate the site without a mouse. (NFR-03)
- AC-12: Given I use only the keyboard, When I press Tab from the top of any page, Then the first stop is the skip link and every interactive element shows a visible focus.
- AC-13: Given any image, When a screen reader reads it, Then it has meaningful alternative text in the page language (or empty alt if decorative).

**US-09.** As a visitor who opens a wrong address, I want a helpful page so that I am not lost. (FR-11)
- AC-14: Given I open a non-existing URL, When the server responds, Then I see a localized 404 page with a link to the home page.

## 5. Prioritized backlog (MoSCoW) and iterations

| Rank | Item | Linked | Priority | Iteration |
|------|------|--------|----------|-----------|
| 1 | Build script, templates, i18n structure, AGENTS.md/README | FR-08, FR-09, NFR-07 | Must | 1 |
| 2 | Home, Education, About pages in 3 languages | FR-01, FR-02, FR-04 | Must | 1 |
| 3 | Language switcher + remembered choice + root redirect | FR-08, AC-02, AC-03 | Must | 1 |
| 4 | Responsive layout + accessibility basics | NFR-01, NFR-03 | Must | 1 |
| 5 | Learning, Projects, Plans, Contact pages | FR-03, FR-05, FR-06, FR-07 | Must | 2 |
| 6 | Contact form (client and server validation) | FR-10 | Should | 2 |
| 7 | 404 page, security headers (.htaccess), meta/OG tags | FR-11, NFR-05 | Should | 2 |
| 8 | Tests, traceability table, agentic review fixes | NFR-all | Must | 2 |
| 9 | Subtle animations with reduced-motion support | FR-12 | Could | 2 (if time) |
| 10 | Extra language (e.g., Turkish or Japanese) | - | Won't (this release) | - |

### Iteration log (fill honestly after each checkpoint)
| Iteration | Dates | Goal | Checkpoint feedback received | What changed |
|-----------|-------|------|------------------------------|--------------|
| 1 | Dec 2 | Skeleton, Home/Education/About, language switching, contact form, first deploy | Live test of the form on the host: mail() is blocked (D-07) | Sending moved to external SMTP with PHPMailer (ADR-08, D-07, D-08) |
| 2 | Dec 2 | Remaining pages, tests, review, polish, final deploy | Independent agentic review (6 findings accepted, 1 corrected, 2 rejected); user test with a groupmate (all tasks done, design called unattractive) | Review fixes (exchange 8); visual polish D-09 (exchange 9); versioned assets and no-cache HTML (exchange 10) |

## 6. Traceability preview (completed in T6)
Every AC-xx is mapped to a test case TC-xx and a result in `docs/05_traceability.md`.
