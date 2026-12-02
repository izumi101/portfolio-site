# T2. Content, Privacy and Ethics

## 1. Content inventory (all three languages)

Status legend: TODO = Ali must supply the fact; DRAFT = text prepared, needs Ali's approval; REVIEWED = checked by Ali.
Rule: nothing is published unless it is a fact Ali confirmed in `content/facts.md`.

| ID | Item | Page | KK | RU | EN | Source | Owner / licence |
|----|------|------|----|----|----|--------|-----------------|
| C-01 | Name and one-sentence introduction | Home | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-02 | KBTU, Information Systems, 3rd year | Education | REVIEWED | REVIEWED | REVIEWED | Ali / KBTU programme page | Ali |
| C-03 | Previous high school | Education | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-04 | Completed subjects (selected) with descriptions | Learning | REVIEWED | REVIEWED | REVIEWED | Ali's transcript (not published; only subject names) | Ali |
| C-05 | Interests (technology, Central Asian and Mongol history, problem solving) | About | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-06 | Achievements | About | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-07 | Extracurricular activities | About | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-08 | Project: EventHub (event ticketing, Angular + Django, team project) | Projects | REVIEWED | REVIEWED | REVIEWED | Ali; team work, teammates not named | Team; public repo link only if the team agrees |
| C-09 | Project: operator console prototype (generic description, no bank data) | Projects | REVIEWED | REVIEWED | REVIEWED | Ali | Ali; no employer screenshots |
| C-10 | Project: AI call-quality analysis agent (generic description, no real calls or data) | Projects | REVIEWED | REVIEWED | REVIEWED | Ali | Ali; no employer data |
| C-11 | Work: Online Bank Department, Freedom Bank Kazakhstan (role at department level) | About / Plans | REVIEWED | REVIEWED | REVIEWED | Ali | Ali; wording must not disclose internal systems |
| C-12 | Future study and career plans | Plans | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-13 | Contact method (public alias e-mail or form), GitHub link | Contact | REVIEWED | REVIEWED | REVIEWED | Ali | Ali |
| C-14 | Privacy statement | Contact | DRAFT | DRAFT | DRAFT | Written for this site | Ali |
| C-15 | Portrait photo (optional) | Home | n/a | n/a | n/a | Ali's own photo | Ali; alt text in 3 languages |
| C-16 | Icons | All | n/a | n/a | n/a | Own inline SVG or Lucide (ISC licence, attribution kept) | Listed in README |
| C-17 | Fonts | All | n/a | n/a | n/a | System font stack (no external font) | None |
| C-18 | UI labels, navigation, buttons, validation messages | All | DRAFT | DRAFT | DRAFT | Generated, manually reviewed | Ali |
| C-19 | Page metadata (title, description) | All | DRAFT | DRAFT | DRAFT | Generated, manually reviewed | Ali |

Items with owner "team" or other people (C-08) need permission: names and photos of teammates are not published.

## 2. Classification of personal details

| Detail | Class | Decision and reason |
|--------|-------|---------------------|
| Full name (Ali Nurkadyr) | Public | Needed for identity on a portfolio |
| City: Almaty | Public | City only, no address |
| University, major, year of study | Public | Required by assignment |
| Previous high school | Public | Required by assignment; school name only |
| Employer and department (Freedom Bank, Online Bank Department) | Public | Chosen by Ali; role described generally, no internal systems, numbers or customers |
| Projects (EventHub, console prototype, AI agent) | Public (limited) | Generic descriptions; no bank data; teammates not named |
| GitHub username | Public | Professional link |
| Contact e-mail | Public (alias) | Use a dedicated address, not the main private or university one |
| Visitor message (name, e-mail, text) | Visitor data, third-party processing | Sent by `contact.php` through SMTP to Ali's dedicated alias. The SMTP provider and the hosting service process it in transit; it is **not stored on the site**. Only a salted SHA-256 hash of the visitor IP plus timestamps is kept for the rate limit until the next submission after one hour has passed (cleanup runs only inside the rate limiter, so there is no deletion while nobody submits), and is used for nothing else. The privacy statement says so (ADR-08) |
| Student ID | Omitted from content | Private identifier. Only appears in the subdomain if Ali picks the teacher's suggested format (see ADR-05) |
| Phone number | Omitted | Required by assignment |
| Home address | Omitted | Required by assignment |
| Grades, transcript, documents | Omitted | Required by assignment; only subject names appear |
| Family details | Omitted | Not relevant |
| Photos of other people | Omitted | Permission required |
| Employer internal systems, screenshots, customer or call data | Omitted | Confidentiality |

## 3. Privacy and ethical risk assessment

| Risk | Description | Likelihood | Impact | Control |
|------|-------------|-----------|--------|---------|
| Oversharing | Publishing identifiers or details that enable profiling or social engineering | Medium | High | Classification table; final pre-launch checklist (section 4) |
| Employer confidentiality | Project descriptions reveal internal systems | Medium | High | Generic wording; Ali checks that nothing is internal; consider telling the line manager |
| Copyright | Images, icons, fonts or code with unclear licence | Low | Medium | Own SVG or Lucide only; system fonts; licence list in README |
| False claims | AI invents achievements, skills, dates | Medium | High | Facts only from `content/facts.md`; agentic review checks claims; Ali signs off |
| Bias in generated text | Stereotyped or odd wording, uneven quality across languages | Medium | Medium | Manual review of KK/RU/EN; neutral tone; second reader for Kazakh |
| Account security | Weak password on hosting or GitHub account | Medium | High | Unique password, 2FA on GitHub and e-mail; never store credentials in the repository |
| Spam / abuse of contact form | Bots flood the form or misuse mail sending | Medium | Low | Honeypot, server validation, rate limit, escaped output, mailto fallback |
| Third parties | Teammates named without permission | Medium | Medium | Do not name teammates, or get written consent |
| Mail provider and host see messages | The SMTP provider (and the hosting service) can read contact messages in transit and may keep copies under their own policies | Medium | Medium | Say so in the privacy statement (done); use a dedicated sender account with an app password; never put secrets in messages; choose a provider Ali already trusts |

## 4. Pre-launch privacy checklist
- [ ] No phone, address, student ID, grades or documents anywhere (pages, metadata, alt text, source, comments, git history).
- [ ] No private e-mail; contact alias only.
- [ ] No teammate names or photos without permission.
- [ ] No internal employer data or screenshots.
- [ ] All claims on the site are in `content/facts.md` and confirmed by Ali.
- [ ] Image EXIF metadata removed.
- [ ] Privacy statement visible in KK, RU, EN.

## 5. Contact method
Primary: dedicated public e-mail alias (Ali to create) shown as text and `mailto:` link. Secondary: contact form on the Contact page that sends to the alias without exposing it in HTML. Professional link: GitHub.

## 6. Privacy statement (draft, EN)
"This website does not use cookies for tracking and does not collect analytics. Your language choice is stored only in your browser. If you send a message through the contact form, your name, e-mail and text are passed to my mail provider and to the hosting service only to deliver the message, are used only to reply to you, are not stored on this website and are not shared otherwise. To limit spam, a scrambled (hashed) form of your IP address is kept until the next message submission after one hour has passed, and it is used for nothing else. I do not publish my phone number, home address, grades or documents."

KK and RU versions are produced and reviewed during implementation (C-14).
