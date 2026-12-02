# Contract review competitors

Public pages only, read 2 December 2026. US/UK/EU/CA/AU market. Nothing was signed up for, so workflows come from each
vendor's own pages and public review listings, not hands-on use. Third-party prices are marked as such and often disagree.
spellbook.com, juro.com/pricing, docjuris.com and goheather.com/pricing could not be fetched; those rows rest on the
listings linked below. Inspiration only: no competitor text, brand or layout is used.

## LegalOn ([site](https://www.legalontech.com/), [pricing](https://www.legalontech.com/pricing), [G2](https://www.g2.com/products/legalon))
- Core: AI review and redlining in a Word add-in, attorney-built playbooks, matter intake, contract repository, translation.
- Workflow: open contract in Word → run a playbook → accept or edit suggested redlines → file in the repository.
- UI/onboarding: assistant beside the document; sales-led (book a demo), guided onboarding; no self-serve trial seen.
- Pricing: quote only; packages Core Review, Contracting Suite, Productivity Suite.
- Reviews (G2, about 8–10): praise accuracy and playbook help; ask for more integrations.

## Ivo ([site](https://www.ivo.ai/))
- Core: playbook checks and redlines, benchmarking, repository questions and deviation analysis, assistant, collaboration.
- Workflow: upload or work in Word/Google Docs → playbook review → redlines → query the repository.
- UI/onboarding: document-first with side panel; request-a-demo only. Pricing not published.

## Spellbook ([site](https://spellbook.com/), [G2](https://www.g2.com/products/spellbook), [third-party pricing](https://www.hyperstart.com/blog/spellbook-pricing/))
- Core: Word add-in, AI redlining and drafting, custom playbooks; benchmarking (third-party claim).
- UI/onboarding: lives inside Word, so little to learn. Pricing quote only; a third party calls it upper-range.
- Reviews (G2 4.7/5, 28): praise straightforward use and tailoring.

## goHeather ([G2](https://www.g2.com/products/goheather/reviews), [Capterra](https://www.capterra.com/p/10005628/goHeather/))
- Core: AI contract review aimed at smaller teams; annual plans include lawyer-built playbooks (Capterra UK).
- Pricing: listings conflict (G2: US$25 and US$85 a month plus Enterprise; Capterra: US$39.99 and US$49.99 per user a month).

## Juro ([third-party pricing](https://signeasy.com/blog/business/juro-pricing), [guide](https://www.spotdraft.com/blog/juro-pricing-guide))
- Core: full contract lifecycle: templates, editor, approvals, e-signature, repository.
- Pricing: custom, unlimited users; median annual spend reported by Vendr as US$31,164 (third party).

## DocJuris ([Capterra](https://www.capterra.com/p/183727/DocJuris/), [G2](https://www.g2.com/products/docjuris))
- Core: negotiation workspace with a playbook-aligned checklist and redlines.
- Reviews (Capterra 4.8/5 from 6; G2 2): praise easy playbook updates; one complaint is limited formatting.
- Pricing: listings conflict (US$995 a month, US$15, or on request).

## Feature matrix
"Yes" = stated on a page above. "?" = not stated there, which is not the same as absent.

| Feature | LegalOn | Ivo | Spellbook | goHeather | Juro | DocJuris | ClauseCheck (after upgrade) |
|---|---|---|---|---|---|---|---|
| Playbook review | Yes | Yes | Yes | Yes (annual) | ? | Yes | Yes, plain-words editable rules |
| Redlining in Word/Docs | Yes | Yes | Yes | ? | own editor | Yes | No: proposed wording box only, no compare |
| Repository and search | Yes | Yes | ? | ? | Yes | ? | Yes, this browser only |
| Approvals / sign-off | ? | ? | ? | ? | Yes | ? | Yes, withdraws itself on change |
| Exact quote proven present before a rating | ? | ? | ? | ? | ? | ? | Yes, enforced in code |
| Analytics | ? | Yes (deviation) | ? | ? | ? | ? | Yes, from app data |
| E-signature, integrations | partial | ? | Word | ? | Yes | ? | Simulated only |
| Try without sales call | not seen | No | ? | listed prices | No | ? | Yes, one-click demo |

## What we copy (as ideas)
1. Playbook as the centre: every finding names the rule, the standard position and a fallback.
2. A repository with filters and cross-contract views (open decisions, risk by topic).
3. A clear path: intake → review → decide → sign off → export or share.
4. Proposed wording next to the original, so a negotiator can act at once.

## What we aim to do better (our design choices, not a claim about their internals)
1. **Exact quote or nothing:** a rating needs wording that is verifiably in the clause; otherwise it is marked unverified.
2. **Sign-off that cannot go stale:** any change to text, findings, decisions or the playbook removes it, with a log entry.
3. **Open and free to try:** no sales call, rules readable in plain words, data stays in the browser, bring your own key.

ClauseCheck is a portfolio demo, not a product these vendors compete with, and it gives no legal advice.
