# QA — clausecheck-ai auto-deploy (2026-12-05) — **PASS**
Reviewer: QA & Security Engineer · commit `398ee7e` · live https://clausecheck-ai.pages.dev

| Check | Result |
|---|---|
| Action run | [push to main](https://github.com/akshay-official-me/clausecheck-ai/actions/runs/47541605771): build + deploy succeeded, first attempt; 50 unit, 48 e2e (4 skipped) |
| Live | 200; CSP (matches public/_headers), nosniff, X-Frame-Options, Referrer-Policy; home page identical to this run's deployment; all home-page scripts 200 |
| Live smoke | demo sign-in → dashboard with clauses to decide |
| Security | PR runs get no secrets (deploy gated to push on main); token permission read-only; no secret patterns or .env files in history; npm audit 0 |

Shared workflow findings: /data/portfolio/_qa/autodeploy-QA-2026-12-05.md

---

# QA retest: ClauseCheck, live https://clausecheck-ai.pages.dev, commit b7df1b9

**Verdict: PASS.** Both blockers, the medium and the 4 lows from a7a6912 are fixed on live; no blocking issue found. Checked 2 Dec 2026 (IST) by QA & Security Engineer.
**Design review: no generic AI look: PASS** (no visual change; `docs/design-review/qa3-*`: landing, overview, contract, analytics; 1280 and 360; light and dark)

## Earlier findings, re-run on live
- U1 undo of a rating change (Accept and Negotiate): FIXED. Decision returns to pending, note kept.
- U2 old "Decision cleared" undo onto a changed clause: FIXED. Stays pending.
- S1 damaged signed contract: FIXED. Shows "Needs decisions"; no export buttons; print refuses.
- Lows: word-level compare claim removed; note section stays open when emptied; Settings edit survives browser Back; empty saved title (code read, unit tests, fuzz).

## Neighbouring undo and sign-off paths
- Random sequences against the app's own action code: 1,500 runs, 89,230 steps, 21,791 undos, 236 sign-offs (rating, decide, clear, note, bulk escalate, text change and re-run, archive, withdraw, reload). No decision ever appeared on wording, finding or rating it was not clicked on; no undo brought back a sign-off; every sign-off shown was real and still held.

## Migration (real data from a local a7a6912 build, loaded into live)
- Signed contract with 9 decisions: shows "Needs decisions", sign-off withdrawn, sign button blocked, no exports, print refuses. Note, proposed wording and changed rating kept. History records the withdrawals once saved. Deciding again and signing works and survives reload.
- A signed contract with no decisions (c-nda, all low) correctly stays signed.

## Regression and gates
- Clean clone: `npm ci --include=dev`, lint, tsc, 50/50 unit, build, `npm audit` 0 (also `--omit=dev`). Repo browser + axe tests against live, Chromium + Firefox: 48 passed, 4 skipped.
- Live JS matches the clean build (only the 3 build-ID manifests differ). Security headers present; no key patterns in the new commits.
- 19 pages at 360 and 1280, light and dark: no sideways scroll, right theme, no page errors; 28 links OK.
- Damaged saved data (local build of b7df1b9): 120 fields x 17 bad values, 2,040 states: no error screen, no blank heading.
- Landing hydration on live: 400 loads, 8 parallel: 0 errors, 0 theme flips. Root cause still unconfirmed.

## Open, LOW (not blocking)
1. Settings > "Your organisation": type, then reload or close the tab without leaving the box: the edit is lost. Fix: also save on `pagehide`, or save on change.
2. Returning visitors see decisions and sign-offs reset with the reason only in History. Optional: a one-time notice.
- Polish carried over: contract actions wrap to a lone "Delete" row at 360.

## Not verified
AI with a real provider key; Safari/WebKit; screen readers; real phone; paper print.

---

# Earlier report (a7a6912, FAIL; superseded)

# QA report: ClauseCheck upgrade (live)

**Verdict: FAIL.** Two blocking undo bugs can put a decision on something nobody decided on. Commit a7a6912, live https://clausecheck-ai.pages.dev, checked 2 Dec 2026 (IST) by QA & Security Engineer against PRODUCT-UPGRADE.md Step 2 + 3 and DESIGN-BAR.md.
**Design review: no generic AI look: PASS**

## Blocking
**U1. Undoing a rating change leaves the decision that was made for the other rating.**
- Repro: clause 2 (tool: High) > set rating Medium > Accept with note "Only medium: short engagement." (or Negotiate) > Undo on the "Rating changed" toast. Rating returns to High, decision stays.
- Live end to end: escalated the other clauses; sign-off showed no blockers and succeeded. CSV: `"2","Term and Renewal","high","high","no","accepted as is","Only medium: short engagement."`; print: "High risk · Accepted as is".
- Cause: `unitsOf` (`src/lib/actions.ts`) treats `override` and `disposition` as separate undo units.
- Fix: when an undo changes the effective rating, set `disposition` to pending (remove `dispositionRev`), or make the two one unit. Add a test for Accept and Negotiate.

**U2. An old "Decision cleared" undo puts "Accept" onto a changed clause.**
- Repro: c-msa clause 2: Accept > let the toast go > click Accept again (toast "Decision cleared") > Contract text: append "Vendor may also charge an unlimited penalty at its sole discretion." after the quoted sentence > Run the review again > Undo on "Decision cleared". The changed clause is now "accept".
- Cause: `mergeReviews` keeps `dispositionRev` (and `overrideRev` when there is no override) on a pending review of a changed clause.
- Fix: whenever the review is not kept as is, always delete or re-stamp `dispositionRev`; when the clause changed, the same for `overrideRev`. Add a test.

## Also fix
1. MEDIUM, S1: a signed contract with damaged saved data still reads as signed. Set `localStorage` `clausecheck:v2` > `contracts["c-nda"].findings.c1.quote` to "not in the text", reload: "Signed off by Sam Oduya" stays while 1 clause needs a decision, and Print prints it as signed. Review CSV is refused, but the sign-off stays until another write. Fix: run `voidStale` on load (`src/lib/use-db.ts`; both load paths skip it), or gate status and `PrintReport` on `signoffHolds`.
2. LOW: `research/COMPETITORS.md` (line 44) says ClauseCheck has a "word-level compare". No such feature exists. Remove the claim.
3. LOW: on an unflagged clause, open "Change rating or add a note", type, delete all: the section closes mid-edit. Fix: do not drive `<details open>` from the field values after first render (`clause-card.tsx`).
4. LOW: Settings > "Your organisation": type, then browser Back: edit lost (saved only on blur/submit). Fix: save on change or on unmount.
5. LOW: a saved empty title gives a blank heading on the contract page and history. Fix: fall back to "Untitled contract" for "" too (`db.ts`).

## Passed
- Clean clone: `npm ci --include=dev`, lint, tsc, 42/42 unit, build (18 static pages), `npm audit` 0 (also `--omit=dev`). Repo browser + axe tests against live, Chromium + Firefox: 40 passed, 4 skipped. Live JS chunks match the clean build (only build-ID manifests differ).
- 19 pages at 360 and 1280, light and dark, on live: no sideways scroll, right theme, heading present, no page or console errors; 28 links OK. Click-through of exports, backup, team, demo key, simulated integration, playbook, queue bulk action, billing, shortcut: works.
- Exact quote: invented quotes are discarded (repo browser test, mocked provider).
- Hand-written text: over-limit paste (40,001) and file (41,005) refused whole with a message; upload over typed text asks first.
- AI key: cleared on provider switch (also A>B>A), sign-out (also from another tab) and reset; never in localStorage, sessionStorage or cookies; mocked call went only to the chosen provider. Reset asks first.
- Damaged saved data: 119 fields x 17 bad values (2,023 states, 4 pages each, local copy of the same build): no error screen. Only item 5 and S1 above.
- Landing #418: not reproduced in 1,200 live loads (400 dark 4 parallel, 600 dark 24 parallel, 200 light): 0 errors, 0 theme flips. Root cause still unconfirmed.
- Print of a signed review from dark (browser emulation): complete and readable, nothing clipped.
- Dialogs: palette stays visible after Back, delete dialog visible at 360, drawer closes on widen.
- Security: headers and tight CSP on live; no key patterns or secret files in git history; only `dangerouslySetInnerHTML` is the theme script; share link carries no text, quotes or notes; bad link rejected; markup renders as text.
- No legal-advice claims. README honest. Research covers real US/UK/EU/CA/AU vendors and says what could not be fetched (except item 2).

## Design review (`docs/design-review/qa2-*`: landing, overview, contract, analytics; 1280 and 360; light and dark)
PASS. Identity: ink-blue legal-desk look with a risk rail and wavy underline on the quoted words, distinct from the other demos. Type: Spectral, Figtree, Martian Mono with a clear scale. Spacing: consistent, holds at 360. Empty and error states: plain and specific. Motion: restrained. Copy: concrete, sample data labelled, fictional company named. Polish only: contract actions wrap to a lone "Delete" row at 360.

## Not verified
AI with a real provider key (mocked only); Safari/WebKit; screen readers; a real phone; printing on paper.

---

# Earlier report (commit 91a5500, 1 Dec; superseded)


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
