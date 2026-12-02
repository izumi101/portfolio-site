# Manual checks by the owner, 2026-12-02

These checks were done by the site owner on the deployed site https://alinurkadyr.site.je after the r2 release (repository commit df376d7 at the time of the check). They are recorded here as the owner's statements.

| Check | Result |
|---|---|
| Browsers | Safari (Mac) and Chrome (Mac) confirmed working; the contact page in English was seen in Chrome. Safari on iPhone was checked earlier (P-07). |
| Kazakh text review | Read through by the site owner, who is a native Kazakh speaker. No corrections were needed; the source content is unchanged. This is a self-review, not an independent one (see risk R-02). |
| User test with another person | Done on the same day. The participant did not get stuck on any task; no change to the site followed from it. |
| Automated end-to-end tests | The owner reports a full pass of the Playwright suite. The count to be quoted in the report is the one in `docs/evidence/playwright-run8-review-fixes.txt` (100 passed, 0 failed, 0 skipped at 097337c). |

Details of the user test (who, which tasks, what was observed) are to be added by the owner as a short note below.

## User test with another person (T6), 2026-12-02

- **Participant:** a groupmate, 19 years old, not involved in building the site. The name is not stored in the repository.
- **Tasks given:** (1) switch between the three languages; (2) check the structure of the site and find the main sections; (3) send a message to the owner through the contact form; (4) walk through the whole site freely.
- **Duration:** about 15 minutes.
- **Observed:** the participant completed all tasks without getting stuck and without help from the owner.
- **Verbal feedback:** the site works well overall; the visual design is not attractive (the participant criticised the design more than once).
- **Action taken:** none yet. Functionality and navigation needed no change. The design remark is recorded as a finding; see the decision in the report (`docs/06_defects.md` entry if a fix is made, otherwise listed under known limitations).
