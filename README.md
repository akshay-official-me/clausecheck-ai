# ClauseCheck AI

**Demo project** by Akshay Kumar. Review a vendor contract clause by clause against an editable playbook. Every flag quotes the contract word for word, explains why it matters, and offers fallback wording. A named person signs off before anything is exported.

**Not legal advice.** This is automated first-pass triage for a human reviewer. All sample data is fictional: Cloudvane Systems Ltd and Northfield Dental Group do not exist. No client results or usage numbers are claimed.

## What it does
- **30-second sample:** one click reviews a fictional 13-clause subscription agreement. 5 high, 4 medium, 2 low, 2 with no playbook rule.
- **Exact evidence:** the highlighted quote is an exact slice of the clause text (unit-tested).
- **Editable playbook:** 11 rules in plain words (red-flag, watch and protective phrases, preferred position, fallback wording). Change one, run again.
- **Sign-off gate:** every high or medium clause needs a decision (accept, negotiate with fallback, escalate). Accepting a high-risk clause or changing a rating needs a written reason. A reviewer name and a confirmation are required.
- **Audit log:** review runs, rating changes, decisions, playbook edits, sign-off and exports, with time and actor. Downloadable as CSV.
- **Export:** review CSV and a print report. Cells that start with `= + - @` are neutralised so spreadsheets cannot run them. Both carry the not-legal-advice notice.

## Honest modes
- **Demo mode** is a deterministic rule-based phrase matcher. It is labelled "not an AI model" in the UI and in the export. Nothing is generated and nothing is sent anywhere.
- **Use my own key** (OpenAI, Anthropic or Gemini) sends the contract text and playbook from your browser straight to the provider you pick. The key lives in React state only: never written to storage, logs or the repo. A quote the model returns that is not found in the clause scores 0: the finding is discarded and the clause is flagged for you to read. Unknown rule ids are dropped.

## Limits
Keyword matching cannot understand context, negation in complex sentences, or clauses that span sections. It is a triage aid. A lawyer should review anything that matters. Use fictional or non-sensitive text in the public demo.

## Develop
```
npm ci
npm run dev      # http://localhost:3000
npm run lint && npm test && npm run build && npm run e2e
```
Static export (`out/`), strict CSP in `public/_headers`. Stack: Next.js 16, React 19, TypeScript, Tailwind 4, Vitest, Playwright with axe.

## Design
"Marginalia": blue-grey desk, white page, ballpoint-blue ink. Colour is reserved for risk (margin bar, shape-coded glyph and quote mark), so it never carries meaning alone. Fonts (self-hosted via next/font): Spectral, Figtree, Martian Mono. Screenshots: `docs/design-review/`.

MIT licence.
