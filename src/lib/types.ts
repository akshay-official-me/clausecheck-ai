export type Rating = "high" | "medium" | "low" | "info";
export type Rule = {
  id: string; topic: string; enabled: boolean;
  applies: string[]; high: string[]; medium: string[]; ok: string[];
  standard: string; risk: string; fallback: string;
};
/** A playbook rule as saved and edited: phrase lists stay as typed, one phrase per line. */
export type RuleRow = Omit<Rule, "applies" | "high" | "medium" | "ok"> & { applies: string; high: string; medium: string; ok: string; rev?: number };
export type Clause = { id: string; no: string; title: string; text: string };
export type Finding = {
  clauseId: string; ruleId: string | null; rating: Rating; quote: string; matched: string; why: string;
  by: "rules" | "llm"; unverified?: boolean;
};
export type Disposition = "pending" | "accept" | "negotiate" | "escalate";
export type ClauseReview = {
  override?: Rating; disposition: Disposition; note: string;
  /** Wording a person proposes instead of the clause. */
  wording: string;
  /** The clause words and rating a decision was made on. A decision without a match is asked for again. */
  decidedOn?: string;
  /** Stamp of the last change to each field, so undo can tell "changed back" from "never changed". */
  overrideRev?: number; dispositionRev?: number; noteRev?: number; wordingRev?: number;
};
export type EngineInfo = { mode: "rules" | "llm"; label: string };
export type Signoff = { by: string; byId: string; at: string; print: string };
export type Contract = {
  id: string; title: string; counterparty: string; kind: string; date: string;
  text: string; textEdit?: string;
  findings: Record<string, Finding>; ran: Rule[]; ranAt: string; engine: EngineInfo;
  reviews: Record<string, ClauseReview>; signoff?: Signoff;
  archived: boolean; starred: boolean; isSample: boolean; createdAt: string;
  detailsRev?: number; archivedRev?: number; starredRev?: number;
};
