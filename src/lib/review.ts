import type { Clause, ClauseReview, Finding, Rating, Rule, RuleRow } from "./types";
import { countPhrase, findPhrase, sentenceAt } from "./parse";

export const RATING_LABEL: Record<Rating, string> = { high: "High risk", medium: "Medium risk", low: "Low risk", info: "No playbook rule" };
export const RATING_ORDER: Rating[] = ["high", "medium", "low", "info"];

export const PHRASE = { lines: 30, chars: 120 };
const lines = (s: string) => s.split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
/** One phrase per line. Trims, drops blanks and duplicates. Never cuts: `phraseProblem` rejects what is too long. */
export const cleanList = (s: string): string[] => [...new Set(lines(s))];
export function phraseProblem(s: string): string | null {
  if (lines(s).length > PHRASE.lines) return `at most ${PHRASE.lines} phrases, one per line`;
  return lines(s).some((x) => x.length > PHRASE.chars) ? `each phrase can be ${PHRASE.chars} characters at most` : null;
}
export const toRule = (r: RuleRow): Rule => ({ id: r.id, topic: r.topic.trim(), enabled: r.enabled, applies: cleanList(r.applies), high: cleanList(r.high), medium: cleanList(r.medium), ok: cleanList(r.ok), standard: r.standard, risk: r.risk, fallback: r.fallback });
export const toRow = (r: Rule): RuleRow => ({ ...r, applies: r.applies.join("\n"), high: r.high.join("\n"), medium: r.medium.join("\n"), ok: r.ok.join("\n") });

export function validateRules(rules: Rule[]): string[] {
  const errs: string[] = [];
  const on = rules.filter((r) => r.enabled);
  if (!on.length) errs.push("Turn on at least one playbook rule.");
  for (const r of on) {
    if (!r.topic.trim()) errs.push("Every active playbook rule needs a topic name.");
    else if (!r.applies.length) errs.push(`"${r.topic}": add at least one word that tells the tool which clauses it covers.`);
    else if (!r.fallback.trim()) errs.push(`"${r.topic}": add the fallback wording you would propose.`);
  }
  return errs;
}

function pickRule(c: Clause, rules: Rule[]): Rule | null {
  let best: Rule | null = null, bestScore = 1; // a rule needs a title hit, or two body hits
  for (const r of rules) {
    if (!r.enabled) continue;
    let score = 0;
    for (const k of r.applies) score += 5 * countPhrase(c.title, k) + countPhrase(c.text, k);
    if (score > bestScore) { best = r; bestScore = score; }
  }
  return best;
}

/** Rule-based review of one clause. Deterministic keyword matching against the playbook: not an AI model. */
export function reviewClause(c: Clause, rules: Rule[]): Finding {
  const r = pickRule(c, rules);
  if (!r) return { clauseId: c.id, ruleId: null, rating: "info", quote: "", matched: "", why: "No active playbook rule covers this clause. A person should still read it.", by: "rules" };
  const hit = (list: string[]) => list.map((p) => ({ p, at: findPhrase(c.text, p) })).filter((x) => x.at).sort((a, b) => a.at!.start - b.at!.start)[0];
  const quoteAt = (i: number) => { const s = sentenceAt(c.text, i); return c.text.slice(s.start, s.end); };
  const h = hit(r.high), m = hit(r.medium), ok = hit(r.ok);
  if (h) return { clauseId: c.id, ruleId: r.id, rating: "high", quote: quoteAt(h.at!.start), matched: h.p, why: r.risk, by: "rules" };
  if (m) return { clauseId: c.id, ruleId: r.id, rating: "medium", quote: quoteAt(m.at!.start), matched: m.p, why: r.risk, by: "rules" };
  if (ok) return { clauseId: c.id, ruleId: r.id, rating: "low", quote: quoteAt(ok.at!.start), matched: ok.p, why: `Contains wording the playbook looks for: "${ok.p}".`, by: "rules" };
  const first = r.applies.map((k) => findPhrase(c.text, k)).filter((x): x is { start: number; end: number } => !!x).sort((a, b) => a.start - b.start)[0];
  return { clauseId: c.id, ruleId: r.id, rating: "medium", quote: first ? quoteAt(first.start) : "", matched: "", why: `None of the playbook's protective wording was found. ${r.risk}`, by: "rules" };
}

export const reviewAll = (clauses: Clause[], rules: Rule[]): Finding[] => clauses.map((c) => reviewClause(c, rules));

export const effective = (f: Finding, rv?: ClauseReview): Rating => rv?.override ?? f.rating;
/** A clause needs a reviewer's disposition when it is high or medium, or when a model's quote could not be verified. */
export const needsDisposition = (f: Finding, rv?: ClauseReview) => !!f.unverified || effective(f, rv) === "high" || effective(f, rv) === "medium";

export function signoffBlockers(a: { clauses: Clause[]; findings: Record<string, Finding>; reviews: Record<string, ClauseReview>; reviewer: string; confirmed: boolean; stale: boolean }): string[] {
  const out: string[] = [];
  if (a.stale) out.push("The contract or playbook changed since the last review. Run the review again.");
  const need = a.clauses.filter((c) => a.findings[c.id] && needsDisposition(a.findings[c.id], a.reviews[c.id]));
  const open = need.filter((c) => (a.reviews[c.id]?.disposition ?? "pending") === "pending").length;
  if (open) out.push(`${open} flagged clause${open > 1 ? "s" : ""} still need a decision: accept, negotiate or escalate.`);
  const noReason = need.filter((c) => a.reviews[c.id]?.disposition === "accept" && effective(a.findings[c.id], a.reviews[c.id]) === "high" && !a.reviews[c.id].note.trim()).length;
  if (noReason) out.push(`${noReason} high-risk clause${noReason > 1 ? "s" : ""} accepted without a written reason.`);
  const noOv = a.clauses.filter((c) => a.reviews[c.id]?.override && a.reviews[c.id].override !== a.findings[c.id]?.rating && !a.reviews[c.id].note.trim()).length;
  if (noOv) out.push(`${noOv} changed rating${noOv > 1 ? "s" : ""} need a note saying why.`);
  if (!a.reviewer.trim()) out.push("Sign in to sign off.");
  else if (!a.confirmed) out.push("Tick the confirmation that you read every flagged clause.");
  return out;
}

export function counts(clauses: Clause[], findings: Record<string, Finding>, reviews: Record<string, ClauseReview>): Record<Rating, number> {
  const n: Record<Rating, number> = { high: 0, medium: 0, low: 0, info: 0 };
  for (const c of clauses) if (findings[c.id]) n[effective(findings[c.id], reviews[c.id])]++;
  return n;
}
