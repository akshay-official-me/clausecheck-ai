# PROGRESS
Done: upgraded to a multi-page workspace (landing, demo sign-in, overview, library, new review, contract view, decision queue, playbook, analytics, activity, team, integrations, billing, settings, share). Research in research/COMPETITORS.md.
QA fixes (2 Dec, on QA 61ee8ab): U1, U2, S1 and 4 lows fixed. A decision carries `decidedOn` (clause words + finding + rating); a mismatch or an older saved decision without it returns to pending on load.
Gates: lint, tsc, 50 unit, build, e2e 48 passed + 4 skipped (axe is Chromium-only), npm audit 0.
Fixed: live-only landing React #418 (3/120 loads before, 0/400 after making page.tsx a client component; root cause not confirmed). Re-check with `node scripts/hydration-check.mjs <url> 400 8`.
Next: QA re-test.
Decisions: browser-only (localStorage clausecheck:v2), no backend; no maxLength attributes, use LimitedInput/LimitedArea/LongText so long paste is refused whole; exports only through releasable(); AI key in memory only.
Gotcha: this host sets NODE_ENV=production, so use `npm install --include=dev`; delete .next if postcss resolution is stale.
Unverified: live BYOK with a real key; Safari/WebKit; screen readers; real phone; paper print.

Theme guard (7 Dec): theme script moved from a hand-written <head> to the top of <body>; ThemeKeeper re-applies it without eval; browser tests serve out/ with public/_headers.
