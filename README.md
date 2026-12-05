# ClauseCheck AI

**Demo project** by Akshay Kumar. A first-pass contract review workspace: each clause is checked against your own playbook, each rating quotes the contract word for word, and a signed-in reviewer signs off before anything is exported.

**Not legal advice.** This is automated triage for a person to check. All sample data is fictional: Northfield Dental Group, Cloudvane Systems Ltd and the other names do not exist. No client results or usage numbers are claimed.

Live: https://clausecheck-ai.pages.dev (open the one-click demo account).

**Source:** https://github.com/akshay-official-me/clausecheck-ai

## What it does
- **Review:** paste or upload (`.txt`, `.md`) a contract with numbered clauses. One click fills a fictional 13-clause subscription agreement: 5 high, 4 medium, 2 low, 2 with no playbook rule.
- **Exact evidence:** the highlighted quote is an exact slice of the clause. Each rating says how it was reached; there is no invented confidence score.
- **Decisions:** accept, negotiate with fallback or escalate; reviewer notes and your own proposed wording. A decision queue lists open clauses across contracts.
- **Sign-off gate:** every high, medium or unverified clause needs a decision; accepting a high-risk clause or changing a rating needs a written reason. The sign-off covers the exact text, details, decisions and playbook; changing any of them withdraws it.
- **After sign-off:** review CSV, Markdown memo, print/PDF, and a read-only share link that holds clause titles, ratings and decisions (no contract text, quotes or notes). Spreadsheet formula cells are neutralised.
- **Workspace:** library with search, filters, sort and bulk archive/delete with undo; editable playbook with a test box; analytics from your own data; activity log with CSV; team roles; settings; ⌘K palette; light and dark; works from 360 px.

## Honest modes
- **Demo mode** is a deterministic rule-based phrase matcher, labelled "no AI model" in the app and exports. Nothing is generated and nothing is sent anywhere.
- **Use my own key** (OpenAI, Anthropic or Gemini) sends the contract and playbook from your browser to the provider you pick, with a streamed answer you can cancel or retry. The key is held in memory only and forgotten when you switch provider or user. A returned quote that is not in the clause is discarded and the clause is flagged for you to read.

## Simulated, not real
Sign-in (no passwords, no server), team invitations and roles (enforced in this browser only), integrations, API keys, plans and prices. The activity log is not tamper-proof. Data lives in this browser's storage; the JSON backup includes contract text and notes whether or not they are signed off.

## Limits
Keyword matching does not understand context, complex negation or clauses that depend on each other. A model can be wrong even when its quote is real, and can miss a risk by rating a clause as having none. No PDF or Word input. 40,000 characters and 60 clauses per contract; longer input is refused, not cut. A lawyer should review anything that matters. Use fictional or non-sensitive text in the public demo.

## Not verified
A live call with a real provider key (browser tests mock the provider); Safari/WebKit; screen readers; a physical phone; printing on paper (print styles are tested in the browser only).

## Develop
```
npm ci
npm run dev      # http://localhost:3000
npm run lint && npx tsc --noEmit && npm test && npm run build && npm run e2e
BASE_URL=https://clausecheck-ai.pages.dev npx playwright test
```
Static export (`out/`), strict CSP in `public/_headers`. Next.js 16, React 19, TypeScript, Tailwind 4, Vitest, Playwright with axe (axe runs in Chromium). Competitor notes: `research/COMPETITORS.md`. Screenshots: `docs/design-review/`.

## Design
"Marginalia": blue-grey desk, white page, ballpoint-blue ink. Colour is reserved for risk and always paired with a shape or words. Self-hosted fonts: Spectral, Figtree, Martian Mono.

MIT licence.

## Auto-deploy

Every push to `main` runs lint, tests, build and browser tests in [GitHub Actions](https://github.com/akshay-official-me/clausecheck-ai/actions). If all pass, the build is deployed to https://clausecheck-ai.pages.dev (Cloudflare Pages).
