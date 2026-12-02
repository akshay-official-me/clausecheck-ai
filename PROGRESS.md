# PROGRESS
Done: upgraded to a multi-page workspace (landing, demo sign-in, overview, library, new review, contract view, decision queue, playbook, analytics, activity, team, integrations, billing, settings, share). Research in research/COMPETITORS.md.
Gates (2 Dec 2026): lint, tsc, 42 unit, build, e2e 40 passed + 4 skipped (axe is Chromium-only) local and live, npm audit 0.
Fixed: live-only landing React #418 (3/120 loads before, 0/400 after making page.tsx a client component; root cause not confirmed). Re-check with `node scripts/hydration-check.mjs <url> 400 8`.
Next: QA re-test.
Decisions: browser-only (localStorage clausecheck:v2), no backend; no maxLength attributes, use LimitedInput/LimitedArea/LongText so long paste is refused whole; exports only through releasable(); AI key in memory only.
Gotcha: this host sets NODE_ENV=production, so use `npm install --include=dev`; delete .next if postcss resolution is stale.
Unverified: live BYOK with a real key; Safari/WebKit; screen readers; real phone; paper print.
