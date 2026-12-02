import type { AuditEntry } from "./db";
import type { Clause, ClauseReview, Contract, Finding, Rule } from "./types";
import { clausesOf, reviewOf } from "./derive";
import { effective } from "./review";

export const csvCell = (v: string | number) => {
  let s = String(v).replace(/\r?\n/g, " ");
  if (/^[\s]*[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replace(/"/g, '""')}"`;
};
export const safeFileName = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "contract-review";
const line = (cells: (string | number)[]) => cells.map(csvCell).join(",");
export const NOT_LEGAL_ADVICE = "Not legal advice. Automated first-pass triage for a human reviewer; have a qualified lawyer confirm anything that matters.";

export type ExportState = {
  clauses: Clause[]; findings: Record<string, Finding>; reviews: Record<string, ClauseReview>; rules: Rule[];
  reviewer: string; method: string; signedAt: string; contract: string;
};

const DISP: Record<string, string> = { pending: "none needed", accept: "accepted as is", negotiate: "negotiate with fallback", escalate: "escalate to counsel" };

export function reviewCsv(s: ExportState): string {
  const head = ["clause_no", "clause_title", "final_rating", "tool_rating", "rating_changed_by_reviewer", "decision", "reviewer_note", "proposed_wording", "why_flagged", "evidence_quote", "playbook_rule", "suggested_fallback", "method", "reviewed_by", "signed_off_at", "contract", "notice"];
  const rows = s.clauses.map((c) => {
    const f = s.findings[c.id], rv = s.reviews[c.id], r = s.rules.find((x) => x.id === f?.ruleId);
    const fin = effective(f, rv);
    return line([c.no, c.title, fin, f.rating, rv?.override && rv.override !== f.rating ? "yes" : "no", DISP[rv?.disposition ?? "pending"], rv?.note ?? "", rv?.wording ?? "", f.why, f.quote, r?.topic ?? "", fin === "high" || fin === "medium" ? r?.fallback ?? "" : "", s.method, s.reviewer.trim(), s.signedAt, s.contract, NOT_LEGAL_ADVICE]);
  });
  return [line(head), ...rows].join("\r\n") + "\r\n";
}

export function auditCsv(log: AuditEntry[]): string {
  return [line(["time_utc", "actor", "action", "detail", "contract_id"]), ...log.map((e) => line([e.at, e.actor, e.type, e.detail, e.contract]))].join("\r\n") + "\r\n";
}

/** The shape the exporters read, taken from a signed-off contract. */
export const exportOf = (c: Contract): ExportState => ({ clauses: clausesOf(c), findings: c.findings, reviews: c.reviews, rules: c.ran, reviewer: c.signoff?.by ?? "", method: c.engine.label, signedAt: c.signoff?.at ?? "", contract: c.title });

/** Plain-text review memo in Markdown. */
export function reviewMemo(c: Contract): string {
  const clauses = clausesOf(c);
  const body = clauses.map((x) => {
    const f = c.findings[x.id], r = reviewOf(c, x.id), rule = c.ran.find((q) => q.id === f.ruleId);
    return [
      `## ${x.no}. ${x.title}`, `Rating: ${effective(f, r)}${r.override ? ` (tool said ${f.rating})` : ""} · Decision: ${DISP[r.disposition]}${f.unverified ? " · UNVERIFIED" : ""}`,
      f.quote ? `> ${f.quote.replace(/\n/g, "\n> ")}` : "No quote: no playbook rule matched, or the finding could not be verified.", `Why: ${f.why}`,
      ...(rule ? [`Playbook position (${rule.topic}): ${rule.standard}`] : []), ...(r.note ? [`Reviewer note: ${r.note}`] : []), ...(r.wording ? [`Proposed wording: ${r.wording}`] : []),
    ].join("\n\n");
  });
  return [`# ${c.title}`, `Other party: ${c.counterparty || "not stated"} · Received ${c.date}`, `Signed off by ${c.signoff?.by ?? "nobody"}${c.signoff ? ` at ${c.signoff.at}` : ""} · Method: ${c.engine.label}`, `_${NOT_LEGAL_ADVICE}_`, ...body].join("\n\n") + "\n";
}
