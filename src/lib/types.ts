export type Rating = "high" | "medium" | "low" | "info";
export type Rule = {
  id: string; topic: string; enabled: boolean;
  applies: string[]; high: string[]; medium: string[]; ok: string[];
  standard: string; risk: string; fallback: string;
};
export type Clause = { id: string; no: string; title: string; text: string };
export type Finding = {
  clauseId: string; ruleId: string | null; rating: Rating; quote: string; matched: string; why: string;
  by: "rules" | "llm"; unverified?: boolean;
};
export type Disposition = "pending" | "accept" | "negotiate" | "escalate";
export type ClauseReview = { override?: Rating; disposition: Disposition; note: string };
export type AuditEvent = { at: string; actor: string; action: string; detail: string };
