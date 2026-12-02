import { parseContract } from "./parse";
import { counts, effective, needsDisposition, signoffBlockers, toRule } from "./review";
import type { Clause, Contract, ClauseReview, Finding, Rating, Rule } from "./types";
import { emptyReview, type State } from "./db";

export const clausesOf = (c: Pick<Contract, "text">): Clause[] => parseContract(c.text).clauses;
export const reviewOf = (c: Contract, id: string): ClauseReview => (Object.hasOwn(c.reviews, id) ? c.reviews[id] : emptyReview());
export const activeRules = (s: Pick<State, "rules">): Rule[] => s.rules.filter((r) => r.enabled).map(toRule);
/** True when the rules that are switched on now differ from the ones this review used. */
export const playbookChanged = (s: Pick<State, "rules">, c: Contract) => JSON.stringify(activeRules(s)) !== JSON.stringify(c.ran);
export const isStale = (s: Pick<State, "rules">, c: Contract) => c.textEdit !== undefined || playbookChanged(s, c);

/** 53-bit string hash (cyrb53). Detects change; it is not a security signature. */
function hash(s: string) {
  let a = 0xdeadbeef, b = 0x41c6ce57;
  for (let i = 0; i < s.length; i++) { const x = s.charCodeAt(i); a = Math.imul(a ^ x, 2654435761); b = Math.imul(b ^ x, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}
/** Everything a decision answers: the clause's words, the tool's finding and the rating in force. */
export function decisionBasis(x: Clause, f: Finding, r: ClauseReview): string {
  const body = JSON.stringify([x.title, x.text.replace(/\s+/g, " ").trim(), f.ruleId, f.rating, f.quote, !!f.unverified, effective(f, r)]);
  return `${body.length.toString(36)}-${hash(body)}`;
}
/** Returns every decision that no longer matches its clause and rating to "pending". Notes and wording stay. */
export function untieDecisions(c: Contract): { c: Contract; dropped: Clause[] } {
  const dropped: Clause[] = [], reviews = { ...c.reviews };
  for (const x of clausesOf(c)) {
    const r = reviewOf(c, x.id), f = c.findings[x.id];
    if (r.disposition === "pending" || (f && r.decidedOn === decisionBasis(x, f, r))) continue;
    const next: ClauseReview = { ...r, disposition: "pending" };
    delete next.dispositionRev; delete next.decidedOn;
    reviews[x.id] = next;
    dropped.push(x);
  }
  return { c: dropped.length ? { ...c, reviews } : c, dropped };
}
/** Fingerprint of everything a sign-off covers: the words, the findings, the decisions and the rules used. */
export function fingerprint(c: Contract): string {
  const clauses = clausesOf(c);
  const body = JSON.stringify([
    c.title, c.counterparty, c.kind, c.date, c.text, c.ran, c.engine.label,
    clauses.map((x) => { const f = c.findings[x.id], r = reviewOf(c, x.id); return [f && [f.ruleId, f.rating, f.quote, f.why, !!f.unverified], r.override ?? "", r.disposition, r.note, r.wording]; }),
  ]);
  return `${body.length.toString(36)}-${hash(body)}`;
}
export function blockersFor(s: Pick<State, "rules">, c: Contract, reviewer: string, confirmed: boolean): string[] {
  const out = signoffBlockers({ clauses: clausesOf(c), findings: c.findings, reviews: c.reviews, reviewer, confirmed, stale: isStale(s, c) });
  return c.archived ? ["This contract is archived. Restore it first.", ...out] : out;
}
export type Status = "signed off" | "ready to sign" | "needs decisions" | "needs re-run" | "archived";
export function statusOf(s: Pick<State, "rules">, c: Contract): Status {
  if (c.archived) return "archived";
  if (c.signoff) return "signed off";
  if (isStale(s, c)) return "needs re-run";
  return openClauses(c).length ? "needs decisions" : "ready to sign";
}
export const openClauses = (c: Contract) => clausesOf(c).filter((x) => c.findings[x.id] && needsDisposition(c.findings[x.id], c.reviews[x.id]) && reviewOf(c, x.id).disposition === "pending");
export const ratingCounts = (c: Contract) => counts(clausesOf(c), c.findings, c.reviews);
export const liveContracts = (s: State) => s.order.map((id) => s.contracts[id]).filter((c) => c && !c.archived);

export type QueueRow = { c: Contract; clause: Clause; f: Finding; rating: Rating };
const WEIGHT: Record<Rating, number> = { high: 0, medium: 1, low: 3, info: 2 };
/** Every undecided clause across live contracts, most serious first. */
export const queue = (s: State): QueueRow[] => liveContracts(s)
  .flatMap((c) => openClauses(c).map((clause) => ({ c, clause, f: c.findings[clause.id], rating: effective(c.findings[clause.id], c.reviews[clause.id]) })))
  .sort((a, b) => WEIGHT[a.rating] - WEIGHT[b.rating]);

export function analytics(s: State) {
  const list = liveContracts(s);
  const topics = new Map<string, [number, number]>();
  const ratings: Record<Rating, number> = { high: 0, medium: 0, low: 0, info: 0 };
  const decisions = { accept: 0, negotiate: 0, escalate: 0, pending: 0 };
  let quoted = 0, clauses = 0, unverified = 0, overridden = 0;
  for (const c of list) for (const x of clausesOf(c)) {
    const f = c.findings[x.id], r = reviewOf(c, x.id);
    if (!f) continue;
    clauses++;
    const e = effective(f, r);
    ratings[e]++;
    if (f.quote) quoted++;
    if (f.unverified) unverified++;
    if (r.override && r.override !== f.rating) overridden++;
    if (needsDisposition(f, r)) decisions[r.disposition]++;
    const topic = c.ran.find((q) => q.id === f.ruleId)?.topic;
    if (topic && (e === "high" || e === "medium")) { const t = topics.get(topic) ?? [0, 0]; t[e === "high" ? 0 : 1]++; topics.set(topic, t); }
  }
  const byStatus = new Map<Status, number>();
  for (const c of list) byStatus.set(statusOf(s, c), (byStatus.get(statusOf(s, c)) ?? 0) + 1);
  return {
    contracts: list.length, clauses, quoted, unverified, overridden, ratings, decisions, byStatus,
    topics: [...topics].map(([label, parts]) => ({ label, parts })).sort((a, b) => b.parts[0] - a.parts[0] || b.parts[1] - a.parts[1]),
  };
}
