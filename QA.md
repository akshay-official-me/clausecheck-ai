# QA report: clausecheck-ai

**Verdict: PASS** (functional, security, design). Commit 91a5500, live https://clausecheck-ai.pages.dev, checked 1 Dec 2026 by QA & Security Engineer.
**Design review: no generic AI look: PASS**

## Evidence
- Clean clone: `npm ci`, lint clean, 19 unit tests pass, build OK, `npm audit --omit=dev` 0 vulnerabilities.
- Live site: the earlier 522 did not recur; 3/3 curls returned 200 with CSP (connect-src only the 3 AI providers, object-src none, frame-ancestors none), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.
- Repo e2e against live (Chromium): 15/15 (onboarding, exact quote + fallback, sign-off gate, high-risk accept needs a reason, playbook edit marks stale, invalid text error, markup inert, BYOK, invented quote, both dark-on-load cases, axe + 44px at 360/1280 light/dark).
- Invented quotes score 0: `parseLive` runs every model quote through `locateQuote` (whitespace-tolerant exact slice). A quote not in the clause is discarded, rated info, marked "Quote not verified" and sent to the reviewer (e2e with a mocked provider).
- Sign-off gate (my own run): export is disabled until every flagged clause is decided, a reviewer name is entered and the confirmation is ticked. Editing the contract after that re-locks export with "Run the review again". Empty text and text without numbered clauses give a clear error and keep the text.
- CSV formula safety: clause titles `=HYPERLINK(...)`, `@SUM(...)`, `+cmd` were exported as `'=HYPERLINK...`, `'@SUM...`, `'+cmd...`; a reviewer name of tab + `=1+1` was neutralised too.
- XSS: `<script>` and `<img onerror>` in contract text render as text; 0 script nodes, no dialogs.
- BYOK key is never written to storage or cookies. Dark applies on load for OS dark and a saved dark choice; no #418; Spectral, Figtree and Martian Mono load; no overflow at 360.
- Lighthouse mobile: performance 98, accessibility 100, best practices 100, SEO 100, CLS 0, LCP 0.9 s.
- No secrets in git history or tracked files.

## Design review (screenshots: `docs/design-review/qa-*`, 1280 and 360, light and dark, home / flagged clauses / sign-off)
- Own identity: Spectral serif headline with a blue italic emphasis, legal-document layout with a red/amber/green risk rail, wavy-underline highlights on the exact quote, "Not legal advice" note.
- Distinct from MeetingActions (mono/pink/ink) and from the dashboards.
- Reads as a product: risk bar across clauses, filter chips with counts, playbook position next to the suggested fallback, sign-off panel with live blockers list.

## Low, not blocking (optional polish)
1. `locateQuote` has no minimum length, so a one-word model "quote" such as "the" counts as verified. Require at least about 3 words or 15 characters.
2. The review is not kept across a reload (the contract text is lost). That is consistent with the "stays in this tab" copy, but say it near the Review button or keep the draft in local storage.
3. The `<html>` element has no font-variable classes; fonts still load, so this is only a robustness note.

## Not verified
Live BYOK against a real provider key (mocked only); Firefox and WebKit on live; real print layout on paper; screen reader; reduced motion.
