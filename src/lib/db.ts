import { LIMITS, parseContract } from "./parse";
import { PHRASE, toRow } from "./review";
import { SAMPLE_PLAYBOOK } from "./sample";
import type { Contract, ClauseReview, Disposition, Finding, Rating, Rule, RuleRow, Signoff } from "./types";

export type Role = "admin" | "reviewer" | "contributor" | "viewer";
export const ROLE_LABEL: Record<Role, string> = { admin: "Legal ops (admin)", reviewer: "Reviewer", contributor: "Contributor", viewer: "Viewer" };
export type Member = { id: string; name: string; email: string; role: Role; status: "active" | "invited"; roleRev?: number };
export type AuditEntry = { id: number; at: string; contract: string; type: string; detail: string; actor: string };
export type Notice = { id: number; at: string; title: string; body: string; href?: string; read?: boolean };
export type ApiKey = { id: string; name: string; prefix: string; createdAt: string };
export type Settings = { workspace: string; party: string; rev?: number };
export type Onboarding = { dismissed: boolean; steps: Record<string, boolean> };
export type Compose = { title: string; counterparty: string; kind: string; date: string; text: string };
export type Integration = { on: boolean; rev?: number };
export type State = {
  v: 2; seeded: boolean; me: string | null;
  contracts: Record<string, Contract>; order: string[]; rules: RuleRow[]; compose: Compose; audit: AuditEntry[]; notices: Notice[];
  members: Member[]; apiKeys: ApiKey[]; integrations: Record<string, Integration>;
  settings: Settings; onboarding: Onboarding; nextId: number;
};

export const KEY = "clausecheck:v2";
export const MAX = {
  contracts: 60, rules: 40, audit: 600, notices: 40, title: 120, counterparty: 80, kind: 40, note: 400, wording: 1200,
  topic: 80, prose: 600, phrases: PHRASE.lines * (PHRASE.chars + 1), name: 80, email: 120, workspace: 80, keyName: 60,
  why: 300, quote: 4000, chars: LIMITS.chars,
};
export const KINDS = ["Subscription", "Non-disclosure", "Data processing", "Supplier", "Lease", "Consultancy", "Other"];
export const FALLBACK_TIME = "2026-12-02T09:00:00.000Z";

export const emptyCompose = (): Compose => ({ title: "", counterparty: "", kind: "Subscription", date: "", text: "" });
export const sampleRules = (): RuleRow[] => SAMPLE_PLAYBOOK.map(toRow);
export const DEFAULT_SETTINGS: Settings = { workspace: "Northfield Dental Group · contracts desk", party: "Northfield Dental Group" };
export const emptyState = (): State => ({
  v: 2, seeded: false, me: null, contracts: {}, order: [], rules: sampleRules(), compose: emptyCompose(), audit: [], notices: [],
  members: [], apiKeys: [], integrations: {}, settings: { ...DEFAULT_SETTINGS }, onboarding: { dismissed: false, steps: {} }, nextId: 1,
});

type Obj = Record<string, unknown>;
export const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const obj = (v: unknown): Obj => (isObj(v) ? v : {});
const str = (v: unknown, fallback = "", max = MAX.why) => (typeof v === "string" ? v.slice(0, max) : fallback);
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d{1,3})?)?(Z|[+-]\d\d:\d\d)$/;
/** Only a full timestamp in a sensible range counts; "2026" or a number does not. */
export const optTime = (v: unknown): string | undefined => {
  const t = typeof v === "string" && ISO.test(v) ? Date.parse(v) : NaN;
  return t >= Date.UTC(2000, 0, 1) && t < Date.UTC(2100, 0, 1) ? new Date(t).toISOString() : undefined;
};
const time = (v: unknown) => optTime(v) ?? FALLBACK_TIME;
export const isDay = (v: unknown): v is string => {
  if (typeof v !== "string" || !/^20\d\d-\d\d-\d\d$/.test(v)) return false;
  const t = Date.parse(`${v}T00:00:00Z`);
  return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === v;
};
/** Counter-sized whole numbers only, so adding one always gives a new value. */
const count = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) < 1e12;
const rev = <K extends string>(k: K, v: unknown) => (count(v) ? { [k]: v } as Record<K, number> : {});
/** Ids are object keys, so they are limited to a safe shape. */
export const safeId = (v: unknown): v is string => typeof v === "string" && /^[a-z]{1,3}-[a-z0-9-]{1,40}$/i.test(v);
/** Playbook rule ids are short words in the sample ("liab"); anything that names an object internal is refused. */
export const safeRuleId = (v: unknown): v is string => typeof v === "string" && /^[a-z][a-z0-9-]{0,40}$/i.test(v) && !(v in Object.prototype);
export const safeName = (v: unknown): v is string => typeof v === "string" && v.trim().length > 0 && v.length <= MAX.name && !(v in Object.prototype) && v !== "__proto__";

export const RATINGS: Rating[] = ["high", "medium", "low", "info"];
const isRating = (v: unknown): v is Rating => RATINGS.includes(v as Rating);
const DISPOSITIONS: Disposition[] = ["pending", "accept", "negotiate", "escalate"];
export const emptyReview = (): ClauseReview => ({ disposition: "pending", note: "", wording: "" });

const phrases = (v: unknown): string[] => arr(v).filter((x): x is string => typeof x === "string").map((x) => x.slice(0, PHRASE.chars)).slice(0, PHRASE.lines);
function ran(raw: unknown): Rule | null {
  if (!isObj(raw) || !safeRuleId(raw.id)) return null;
  return { id: raw.id, topic: str(raw.topic, "", MAX.topic), enabled: raw.enabled === true, applies: phrases(raw.applies), high: phrases(raw.high), medium: phrases(raw.medium), ok: phrases(raw.ok), standard: str(raw.standard, "", MAX.prose), risk: str(raw.risk, "", MAX.prose), fallback: str(raw.fallback, "", MAX.prose) };
}
function ruleRow(raw: unknown): RuleRow | null {
  if (!isObj(raw) || !safeRuleId(raw.id)) return null;
  const s = (v: unknown) => str(v, "", MAX.phrases);
  return { id: raw.id, topic: str(raw.topic, "", MAX.topic), enabled: raw.enabled === true, applies: s(raw.applies), high: s(raw.high), medium: s(raw.medium), ok: s(raw.ok), standard: str(raw.standard, "", MAX.prose), risk: str(raw.risk, "", MAX.prose), fallback: str(raw.fallback, "", MAX.prose), ...rev("rev", raw.rev) };
}
function review(raw: unknown): ClauseReview {
  const r = obj(raw);
  return {
    ...(isRating(r.override) ? { override: r.override } : {}),
    disposition: DISPOSITIONS.includes(r.disposition as Disposition) ? (r.disposition as Disposition) : "pending",
    ...(typeof r.decidedOn === "string" ? { decidedOn: r.decidedOn.slice(0, 40) } : {}),
    note: str(r.note, "", MAX.note), wording: str(r.wording, "", MAX.wording),
    ...rev("overrideRev", r.overrideRev), ...rev("dispositionRev", r.dispositionRev), ...rev("noteRev", r.noteRev), ...rev("wordingRev", r.wordingRev),
  };
}
/** A rating is only kept with a quote that is really in the clause. Anything damaged goes back to a person as unverified. */
function finding(raw: unknown, clauseId: string, text: string, rules: Rule[]): Finding {
  const f = obj(raw);
  const by = f.by === "llm" ? "llm" : "rules";
  const ruleId = rules.find((r) => r.id === f.ruleId)?.id ?? null;
  const quote = typeof f.quote === "string" && f.quote.length <= MAX.quote && text.includes(f.quote) ? f.quote : null;
  const ok = f.clauseId === clauseId && isRating(f.rating) && quote !== null && typeof f.why === "string";
  if (!ok) return { clauseId, ruleId, rating: "info", quote: "", matched: "", why: "The saved finding for this clause was damaged. Read the clause yourself, or run the review again.", by, unverified: true };
  return { clauseId, ruleId, rating: f.rating as Rating, quote, matched: str(f.matched, "", PHRASE.chars), why: str(f.why), by, ...(f.unverified === true ? { unverified: true } : {}) };
}
function signoff(raw: unknown): Signoff | undefined {
  if (!isObj(raw) || typeof raw.by !== "string" || !safeId(raw.byId) || typeof raw.print !== "string") return undefined;
  const at = optTime(raw.at);
  return at ? { by: raw.by.slice(0, MAX.name), byId: raw.byId, at, print: raw.print.slice(0, 80) } : undefined;
}
function contract(raw: unknown): Contract | null {
  if (!isObj(raw) || !safeId(raw.id) || typeof raw.text !== "string") return null;
  const text = raw.text.slice(0, MAX.chars);
  const rules = arr(raw.ran).map(ran).filter((x): x is Rule => !!x).slice(0, MAX.rules);
  const savedF = obj(raw.findings), savedR = obj(raw.reviews);
  const clauses = parseContract(text).clauses.slice(0, LIMITS.clauses);
  const own = (o: Obj, k: string) => (Object.hasOwn(o, k) ? o[k] : undefined);
  const e = obj(raw.engine);
  return {
    id: raw.id, title: str(raw.title, "", MAX.title).trim() || "Untitled contract", counterparty: str(raw.counterparty, "", MAX.counterparty), kind: str(raw.kind, "Other", MAX.kind),
    date: isDay(raw.date) ? raw.date : "2026-12-01", text, ...(typeof raw.textEdit === "string" ? { textEdit: raw.textEdit.slice(0, MAX.chars) } : {}),
    findings: Object.fromEntries(clauses.map((c) => [c.id, finding(own(savedF, c.id), c.id, c.text, rules)])),
    reviews: Object.fromEntries(clauses.map((c) => [c.id, review(own(savedR, c.id))])),
    ran: rules, ranAt: time(raw.ranAt), engine: { mode: e.mode === "llm" ? "llm" : "rules", label: str(e.label, "Rule-based playbook matcher, no AI model", 120) },
    ...(signoff(raw.signoff) ? { signoff: signoff(raw.signoff) } : {}),
    archived: raw.archived === true, starred: raw.starred === true, isSample: raw.isSample === true, createdAt: time(raw.createdAt),
    ...rev("detailsRev", raw.detailsRev), ...rev("archivedRev", raw.archivedRev), ...rev("starredRev", raw.starredRev),
  };
}
const unique = <T extends { id: string | number }>(list: T[]) => [...new Map(list.map((x) => [x.id, x])).values()];

/** Reads saved state defensively: each damaged field is replaced and each unreadable row dropped, so no screen can crash on it. */
export function parseState(raw: string | null): State {
  const base = emptyState();
  if (!raw) return base;
  try {
    const j: unknown = JSON.parse(raw);
    if (!isObj(j) || j.v !== 2) return base;
    const members = unique(arr(j.members).flatMap((m): Member[] => (isObj(m) && safeId(m.id) && typeof m.name === "string" && m.name.trim() && typeof m.role === "string" && Object.hasOwn(ROLE_LABEL, m.role)
      ? [{ id: m.id, name: m.name.slice(0, MAX.name), email: str(m.email, "", MAX.email), role: m.role as Role, status: m.status === "invited" ? "invited" : "active", ...rev("roleRev", m.roleRev) }] : [])));
    if (!members.some((m) => m.role === "admin" && m.status === "active")) return base;
    const contracts: Record<string, Contract> = {};
    for (const [k, v] of Object.entries(obj(j.contracts))) { const c = contract(v); if (c && c.id === k) contracts[k] = c; }
    const listed = arr(j.order).filter((i): i is string => typeof i === "string" && Object.hasOwn(contracts, i));
    const c = obj(j.compose), s = obj(j.settings), o = obj(j.onboarding);
    const audit = unique(arr(j.audit).flatMap((a) => (isObj(a) && count(a.id) && typeof a.detail === "string"
      ? [{ id: a.id, at: time(a.at), contract: str(a.contract, "", 50), type: str(a.type, "note", 30), detail: a.detail.slice(0, 600), actor: str(a.actor, "Unknown", MAX.name) }] : []))).slice(-MAX.audit);
    const notices = unique(arr(j.notices).flatMap((n) => (isObj(n) && count(n.id) && typeof n.title === "string"
      ? [{ id: n.id, at: time(n.at), title: n.title.slice(0, 120), body: str(n.body), ...(typeof n.href === "string" && n.href.startsWith("/app/") ? { href: n.href.slice(0, 300) } : {}), read: n.read === true }] : []))).slice(0, MAX.notices);
    const apiKeys = unique(arr(j.apiKeys).flatMap((k) => (isObj(k) && safeId(k.id) && typeof k.name === "string" ? [{ id: k.id, name: k.name.slice(0, MAX.keyName), prefix: str(k.prefix, "", 20), createdAt: time(k.createdAt) }] : [])));
    const rules = Array.isArray(j.rules) ? unique(j.rules.map(ruleRow).filter((x): x is RuleRow => !!x)).slice(0, MAX.rules) : base.rules;
    // The next id must be above every id already in use, whatever the saved counter says.
    const used = [...audit, ...notices].map((x) => x.id).concat([...Object.values(contracts), ...rules, ...members, ...apiKeys].map((x) => Number(/^[a-z]-(\d{1,11})$/.exec(x.id)?.[1] ?? 0)));
    return {
      v: 2, seeded: true,
      me: typeof j.me === "string" && members.some((m) => m.id === j.me && m.status === "active") ? j.me : null,
      contracts, order: [...new Set([...listed, ...Object.keys(contracts)])], rules,
      compose: { title: str(c.title, "", MAX.title), counterparty: str(c.counterparty, "", MAX.counterparty), kind: str(c.kind, "Subscription", MAX.kind), date: isDay(c.date) ? c.date : "", text: str(c.text, "", MAX.chars) },
      audit, notices, members, apiKeys,
      integrations: Object.fromEntries(Object.entries(obj(j.integrations)).filter(([k, v]) => safeName(k) && isObj(v)).map(([k, v]) => [k, { on: (v as Obj).on === true, ...rev("rev", (v as Obj).rev) }])),
      settings: { workspace: str(s.workspace, base.settings.workspace, MAX.workspace), party: str(s.party, base.settings.party, MAX.workspace), ...rev("rev", s.rev) },
      onboarding: { dismissed: o.dismissed === true, steps: Object.fromEntries(Object.entries(obj(o.steps)).filter(([, v]) => v === true)) as Record<string, boolean> },
      nextId: used.reduce((n, id) => Math.max(n, id + 1), count(j.nextId) && j.nextId >= 1 ? j.nextId : 1),
    };
  } catch { return base; }
}

export const me = (s: State) => s.members.find((m) => m.id === s.me) ?? null;
export type Permission = "edit" | "decide" | "playbook" | "admin";
/** Mock role permissions, enforced in the browser only. A real product would also enforce them on a server. */
export function can(role: Role | undefined, p: Permission): boolean {
  if (role === "admin") return true;
  if (role === "reviewer") return p === "edit" || p === "decide" || p === "playbook";
  return role === "contributor" && p === "edit";
}
export const allowed = (s: State, p: Permission) => can(me(s)?.role, p);
