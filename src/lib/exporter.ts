import type { AuditEvent, Clause, ClauseReview, Finding, Rule } from "./types";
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
  const head = ["clause_no", "clause_title", "final_rating", "tool_rating", "rating_changed_by_reviewer", "decision", "reviewer_note", "why_flagged", "evidence_quote", "playbook_rule", "suggested_fallback", "method", "reviewed_by", "signed_off_at", "contract", "notice"];
  const rows = s.clauses.map((c) => {
    const f = s.findings[c.id], rv = s.reviews[c.id], r = s.rules.find((x) => x.id === f?.ruleId);
    const fin = effective(f, rv);
    return line([c.no, c.title, fin, f.rating, rv?.override && rv.override !== f.rating ? "yes" : "no", DISP[rv?.disposition ?? "pending"], rv?.note ?? "", f.why, f.quote, r?.topic ?? "", fin === "high" || fin === "medium" ? r?.fallback ?? "" : "", s.method, s.reviewer.trim(), s.signedAt, s.contract, NOT_LEGAL_ADVICE]);
  });
  return [line(head), ...rows].join("\r\n") + "\r\n";
}

export function auditCsv(log: AuditEvent[]): string {
  return [line(["time_utc", "actor", "action", "detail"]), ...log.map((e) => line([e.at, e.actor, e.action, e.detail]))].join("\r\n") + "\r\n";
}
