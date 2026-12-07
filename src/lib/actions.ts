import { allowed, emptyCompose, emptyReview, isDay, isObj, me, MAX, RATINGS, ROLE_LABEL, safeName, parseState, sampleRules, type Compose, type Permission, type Role, type State } from "./db";
import { activeRules, blockersFor, clausesOf, decisionBasis, fingerprint, reviewOf, untieDecisions } from "./derive";
import { parseContract } from "./parse";
import { ensureWorkspace } from "./seed";
import { effective, phraseProblem, RATING_LABEL, validateRules, toRule } from "./review";
import type { Clause, ClauseReview, Contract, Disposition, EngineInfo, Finding, Rating, Rule, RuleRow } from "./types";

export type Result = { s: State; error?: string };
export type Ref = { c: string; k: string };

const DENIED = "Your role cannot do this. Sign in as a role that can.";
const GONE = "That contract is no longer here.";
const ARCHIVED = "This contract is archived. Restore it to change it.";
const fail = (s: State, error: string): Result => ({ s, error });
const now = () => new Date().toISOString();
const n = (x: number) => x.toLocaleString("en-GB");
/** Over-long text is refused whole, never cut. */
const long = (what: string, v: string, max: number) => (v.length > max ? `${what} can be ${n(max)} characters at most; that was ${n(v.length)}. Nothing was changed.` : null);
const firstLong = (list: [string, string, number][]) => list.map(([w, v, m]) => long(w, v, m)).find(Boolean) ?? null;

export function addAudit(s: State, contract: string, type: string, detail: string): State {
  const entry = { id: s.nextId, at: now(), contract, type, detail: detail.slice(0, 600), actor: me(s)?.name ?? "System" };
  return { ...s, nextId: s.nextId + 1, audit: [...s.audit, entry].slice(-MAX.audit) };
}
export function addNotice(s: State, title: string, body: string, href?: string): State {
  return { ...s, nextId: s.nextId + 1, notices: [{ id: s.nextId, at: now(), title, read: false, body: body.slice(0, MAX.why), ...(href ? { href } : {}) }, ...s.notices].slice(0, MAX.notices) };
}
export const contractHref = (id: string, tab?: string) => `/app/contract/?id=${encodeURIComponent(id)}${tab ? `&tab=${tab}` : ""}`;

/** True while a saved sign-off still covers exactly what is on screen and nothing blocks it. */
export const signoffHolds = (s: State, c: Contract) => !!c.signoff && c.signoff.print === fingerprint(c) && blockersFor(s, c, c.signoff.by, true).length === 0;

/**
 * Removes every sign-off that no longer covers what was signed. Runs after every change and on every load,
 * so restoring, reopening or undoing can never bring an old sign-off back to life.
 */
export function voidStale(s: State): State {
  let out = s;
  for (const saved of Object.values(s.contracts)) {
    const { c, dropped } = untieDecisions(saved);
    if (dropped.length) {
      out = put(out, c);
      for (const x of dropped) out = addAudit(out, c.id, "decision withdrawn", `${label(x)}: asked for again because it was made on other wording or another rating`);
    }
    if (!c.signoff || signoffHolds(out, c)) continue;
    const next = { ...c };
    delete next.signoff;
    out = { ...out, contracts: { ...out.contracts, [c.id]: next } };
    out = addAudit(out, c.id, "sign-off withdrawn", `${c.signoff.by}'s sign-off of ${c.title} withdrawn because what was signed changed`);
    out = addNotice(out, "Sign-off withdrawn", `${c.title} changed and needs a fresh sign-off.`, contractHref(c.id, "signoff"));
  }
  return out;
}

/** Every read of saved data goes through here, so damaged data can never show an old decision or sign-off as current. */
export const loadState = (raw: string | null): State => voidStale(ensureWorkspace(parseState(raw)));

const put = (s: State, c: Contract): State => ({ ...s, contracts: { ...s.contracts, [c.id]: c } });
function open(s: State, id: string, p: Permission = "edit"): { c: Contract } | { error: string } {
  if (!allowed(s, p)) return { error: DENIED };
  if (!Object.hasOwn(s.contracts, id)) return { error: GONE };
  const c = s.contracts[id];
  return c.archived ? { error: ARCHIVED } : { c };
}
const step = (s: State, k: string): State => ({ ...s, onboarding: { ...s.onboarding, steps: { ...s.onboarding.steps, [k]: true } } });

/* ---------- session ---------- */
export function signIn(s: State, id: string): Result {
  const who = s.members.find((m) => m.id === id && m.status === "active");
  if (!who) return fail(s, "That person cannot sign in.");
  return { s: addAudit({ ...s, me: id }, "", "signed in", `${who.name} signed in as ${ROLE_LABEL[who.role]} (demo, no password)`) };
}
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function person(s: State, f: { name: string; email: string }): { name: string; email: string } | { error: string } {
  const name = f.name.trim(), email = f.email.trim();
  const l = firstLong([["The name", name, MAX.name], ["The email", email, MAX.email]]);
  if (l) return { error: l };
  if (!safeName(name)) return { error: "Enter a name." };
  if (!EMAIL.test(email)) return { error: "Enter a valid email address." };
  if (s.members.some((m) => m.email.toLowerCase() === email.toLowerCase())) return { error: "That email already has a profile here." };
  return { name, email };
}
/** A local demo profile: no password and no server. The person becomes admin of the copy in this browser. */
export function signUp(s: State, f: { name: string; email: string }): Result {
  const p = person(s, f); if ("error" in p) return fail(s, p.error);
  const id = `u-${s.nextId}`;
  const out: State = { ...s, me: id, nextId: s.nextId + 1, members: [...s.members, { id, ...p, role: "admin", status: "active" }], onboarding: { dismissed: false, steps: {} } };
  return { s: addAudit(out, "", "signed up", `${p.name} created a demo profile`) };
}
export const signOut = (s: State): Result => ({ s: { ...s, me: null } });

/* ---------- contracts ---------- */
type Details = { title: string; counterparty: string; kind: string; date: string };
const detailsLong = (f: Details) => firstLong([["The title", f.title, MAX.title], ["The other party", f.counterparty, MAX.counterparty], ["The type", f.kind, MAX.kind]]);

export function saveCompose(s: State, p: Partial<Compose>): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const next = { ...s.compose, ...p };
  const l = detailsLong(next) ?? long("The contract", next.text, MAX.chars);
  return l ? fail(s, l) : { s: { ...s, compose: next } };
}
export const clearCompose = (s: State): Result => ({ s: { ...s, compose: emptyCompose() } });

export type Run = { findings: Finding[]; ran: Rule[]; engine: EngineInfo };
const findingMap = (list: Finding[]) => Object.fromEntries(list.map((f) => [f.clauseId, f]));
/** What must be true of any review run before it can be saved against this text. */
function checkRun(s: State, text: string, r: Run): string | null {
  if (JSON.stringify(r.ran) !== JSON.stringify(activeRules(s))) return "The playbook changed while the review ran. Run it again.";
  const clauses = clausesOf({ text });
  const by = findingMap(r.findings);
  if (!clauses.every((c) => Object.hasOwn(by, c.id) && c.text.includes(by[c.id].quote))) return "The review did not cover every clause with wording from this text. Run it again.";
  return null;
}
export function addContract(s: State, f: Details & { text: string; isSample: boolean }, run: Run): Result & { id?: string } {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  const l = detailsLong(f) ?? long("The contract", f.text, MAX.chars);
  if (l) return fail(s, l);
  if (!f.title.trim()) return fail(s, "Give the contract a title.");
  if (!isDay(f.date)) return fail(s, "Choose the date you received it.");
  const parsed = parseContract(f.text);
  const bad = parsed.errors[0] ?? checkRun(s, f.text, run);
  if (bad) return fail(s, bad);
  if (Object.keys(s.contracts).length >= MAX.contracts) return fail(s, `This browser demo holds ${MAX.contracts} contracts. Delete one first.`);
  const id = `c-${s.nextId}`;
  const c: Contract = {
    id, title: f.title.trim(), counterparty: f.counterparty.trim(), kind: f.kind, date: f.date, text: f.text, isSample: f.isSample,
    findings: findingMap(run.findings), ran: run.ran, ranAt: now(), engine: run.engine,
    reviews: Object.fromEntries(parsed.clauses.map((x) => [x.id, emptyReview()])), archived: false, starred: false, createdAt: now(),
  };
  const out = step({ ...put({ ...s, nextId: s.nextId + 1 }, c), order: [id, ...s.order], compose: s.compose.text === f.text ? emptyCompose() : s.compose }, "contract");
  return { s: addAudit(out, id, "reviewed", `${c.title}: ${parsed.clauses.length} clauses, ${run.engine.label}`), id };
}
export function updateDetails(s: State, id: string, f: Details): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  const l = detailsLong(f); if (l) return fail(s, l);
  if (!f.title.trim()) return fail(s, "Give the contract a title.");
  if (!isDay(f.date)) return fail(s, "Choose a valid date.");
  const c = { ...o.c, title: f.title.trim(), counterparty: f.counterparty.trim(), kind: f.kind, date: f.date, detailsRev: s.nextId };
  return { s: addAudit(put(s, c), id, "details", `Contract details saved: ${c.title}`) };
}
export function toggleStar(s: State, id: string): Result {
  if (!allowed(s, "edit")) return fail(s, DENIED);
  if (!Object.hasOwn(s.contracts, id)) return fail(s, GONE);
  const c = s.contracts[id];
  return { s: put({ ...s, nextId: s.nextId + 1 }, { ...c, starred: !c.starred, starredRev: s.nextId }) };
}
export function setArchived(s: State, ids: string[], archived: boolean): Result & { changed: number } {
  if (!allowed(s, "edit")) return { ...fail(s, DENIED), changed: 0 };
  let out = s, changed = 0;
  for (const id of ids) {
    const c = Object.hasOwn(out.contracts, id) ? out.contracts[id] : null;
    if (!c || c.archived === archived) continue;
    out = addAudit(put(out, { ...c, archived, archivedRev: out.nextId }), id, archived ? "archived" : "restored", `${c.title} ${archived ? "archived" : "restored"}`);
    changed++;
  }
  return changed ? { s: out, changed } : { ...fail(s, "Nothing to change."), changed };
}
export function deleteContract(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can delete a contract. Archive it instead.");
  if (!Object.hasOwn(s.contracts, id)) return fail(s, GONE);
  const contracts = { ...s.contracts };
  const title = contracts[id].title;
  delete contracts[id];
  return { s: addAudit({ ...s, contracts, order: s.order.filter((i) => i !== id) }, id, "deleted", `${title} deleted`) };
}

/* ---------- clause decisions and hand-written text ---------- */
function change(s: State, ref: Ref, p: Permission, f: (r: ClauseReview, x: Clause, finding: Finding) => ClauseReview, type: string, detail: (x: Clause, r: ClauseReview) => string): Result {
  const o = open(s, ref.c, p); if ("error" in o) return fail(s, o.error);
  const clause = clausesOf(o.c).find((x) => x.id === ref.k);
  const finding = o.c.findings[ref.k];
  if (!clause || !finding) return fail(s, "That clause is no longer here.");
  const was = reviewOf(o.c, ref.k);
  const next: ClauseReview = { ...f(was, clause, finding) };
  let changed = false;
  for (const k of ["override", "disposition", "note", "wording"] as const) if (next[k] !== was[k]) { next[`${k}Rev`] = s.nextId; changed = true; }
  if (!changed) return { s };
  if (next.disposition === "pending") delete next.decidedOn;
  else if (next.disposition !== was.disposition) next.decidedOn = decisionBasis(clause, finding, next);
  const out = put(s, { ...o.c, reviews: { ...o.c.reviews, [ref.k]: next } });
  const last = s.audit[s.audit.length - 1];
  const text = detail(clause, next);
  // Typing saves on every change, so repeated edits of one field share one log line.
  if ((type === "note" || type === "wording") && last && last.contract === ref.c && last.type === type && last.detail === text) return { s: { ...out, nextId: s.nextId + 1 } };
  return { s: addAudit(out, ref.c, type, text) };
}
const label = (x: Clause) => `Clause ${x.no} ${x.title}`;
const WORD: Record<Disposition, string> = { pending: "decision cleared", accept: "accepted as is", negotiate: "negotiate", escalate: "escalate to counsel" };
export function setDisposition(s: State, ref: Ref, disposition: Disposition): Result {
  if (!Object.hasOwn(WORD, disposition)) return fail(s, "Choose a decision.");
  const r = change(s, ref, "decide", (x) => ({ ...x, disposition }), "decision", (x) => `${label(x)}: ${WORD[disposition]}`);
  return r.error || disposition === "pending" ? r : { s: step(r.s, "decide") };
}
export function setOverride(s: State, ref: Ref, rating: Rating): Result {
  if (!RATINGS.includes(rating)) return fail(s, "Choose a rating.");
  return change(s, ref, "decide", (x, _c, f) => {
    const next: ClauseReview = { ...x, override: rating === f.rating ? undefined : rating };
    // A decision was made about the old rating, so a new one is asked for.
    if (effective(f, next) !== effective(f, x)) next.disposition = "pending";
    return next;
  }, "rating", (x) => `${label(x)}: rating set to ${RATING_LABEL[rating].toLowerCase()} by a person`);
}
export function setNote(s: State, ref: Ref, note: string): Result {
  const l = long("A note", note, MAX.note); if (l) return fail(s, l);
  return change(s, ref, "edit", (x) => ({ ...x, note }), "note", (x) => `${label(x)}: note edited by hand`);
}
export function setWording(s: State, ref: Ref, wording: string): Result {
  const l = long("Proposed wording", wording, MAX.wording); if (l) return fail(s, l);
  return change(s, ref, "edit", (x) => ({ ...x, wording }), "wording", (x) => `${label(x)}: proposed wording edited by hand`);
}
/** The safe direction only: many clauses can be sent to counsel at once, never accepted at once. */
export function escalateMany(s: State, refs: Ref[]): Result & { changed: number } {
  let out = s, changed = 0, error: string | undefined;
  for (const r of refs) { const x = setDisposition(out, r, "escalate"); if (x.error) error = x.error; else if (x.s !== out) { out = x.s; changed++; } }
  return { s: out, changed, error: changed ? undefined : error ?? "Nothing selected." };
}

/* ---------- editing the text and running the review again ---------- */
export function saveTextEdit(s: State, id: string, text: string | null): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (text !== null) { const l = long("The contract", text, MAX.chars); if (l) return fail(s, l); }
  const c = { ...o.c };
  if (text === null || text === c.text) delete c.textEdit; else c.textEdit = text;
  return { s: put(s, c) };
}
const touched = (r: ClauseReview) => !!(r.override || r.disposition !== "pending" || r.note || r.wording);
const sameFinding = (a: Finding, b: Finding) => a.ruleId === b.ruleId && a.rating === b.rating && a.quote === b.quote && !!a.unverified === !!b.unverified;
const norm = (s: string) => s.replace(/\s+/g, " ").trim();
/**
 * Carries a person's work from the old review to a new one. Notes and proposed wording follow their clause.
 * A decision or changed rating survives only while the clause and the finding it answered are the same.
 * Everything that cannot follow is listed in `lost`.
 */
export function mergeReviews(old: Contract, text: string, findings: Finding[]): { reviews: Record<string, ClauseReview>; lost: string[] } {
  const before = clausesOf(old), after = clausesOf({ text });
  const by = findingMap(findings);
  const used = new Set<string>();
  const match = new Map<string, Clause>();
  for (const a of after) { const b = before.find((x) => !used.has(x.id) && norm(x.text) === norm(a.text) && x.title === a.title) ?? undefined; if (b) { used.add(b.id); match.set(a.id, b); } }
  for (const a of after) { if (match.has(a.id)) continue; const b = before.find((x) => !used.has(x.id) && norm(x.text) === norm(a.text)) ?? before.find((x) => !used.has(x.id) && x.id === a.id && x.title === a.title); if (b) { used.add(b.id); match.set(a.id, b); } }
  const lost: string[] = [];
  const reviews = Object.fromEntries(after.map((a) => {
    const b = match.get(a.id);
    if (!b) return [a.id, emptyReview()];
    const was = reviewOf(old, b.id);
    const unchanged = norm(a.text) === norm(b.text) && a.title === b.title;
    const keep = unchanged && !!old.findings[b.id] && sameFinding(old.findings[b.id], by[a.id]);
    if (keep) return [a.id, was];
    const next: ClauseReview = { ...was, disposition: "pending" };
    delete next.dispositionRev; delete next.decidedOn;
    if (was.disposition !== "pending") lost.push(`${label(b)}: decision (${WORD[was.disposition]})`);
    // On changed words an older rating, and any undo of a rating, no longer applies.
    if (!unchanged) { if (was.override) lost.push(`${label(b)}: your rating (${RATING_LABEL[was.override]})`); delete next.override; delete next.overrideRev; }
    return [a.id, next];
  }));
  for (const b of before) if (!used.has(b.id) && touched(reviewOf(old, b.id))) { const r = reviewOf(old, b.id); lost.push(`${label(b)}: removed with ${[r.note && "your note", r.wording && "your proposed wording", r.disposition !== "pending" && "your decision", r.override && "your rating"].filter(Boolean).join(", ")}`); }
  return { reviews, lost };
}
/** Identifies the saved work a new review started from. */
export const basisOf = (c: Contract) => JSON.stringify([c.text, c.textEdit ?? null, c.reviews, c.ranAt]);
/** Applies a new review run. `agreed` lists the work the person has accepted losing. */
export function applyRun(s: State, id: string, run: Run & { text: string; from: string }, agreed: string[] = []): Result {
  const o = open(s, id); if ("error" in o) return fail(s, o.error);
  if (run.from !== basisOf(o.c)) return fail(s, "The contract changed while it was being reviewed. Nothing was replaced. Run it again.");
  const parsed = parseContract(run.text);
  const bad = parsed.errors[0] ?? long("The contract", run.text, MAX.chars) ?? checkRun(s, run.text, run);
  if (bad) return fail(s, bad);
  const m = mergeReviews(o.c, run.text, run.findings);
  const left = [...agreed];
  for (const t of m.lost) { const k = left.indexOf(t); if (k < 0) return fail(s, `Running again would drop: ${m.lost.join("; ")}`); left.splice(k, 1); }
  const c: Contract = { ...o.c, text: run.text, findings: findingMap(run.findings), ran: run.ran, ranAt: now(), engine: run.engine, reviews: m.reviews, isSample: o.c.isSample && run.text === o.c.text };
  delete c.textEdit; delete c.signoff;
  const out = o.c.signoff ? addAudit(put(s, c), id, "sign-off withdrawn", `${o.c.signoff.by}'s sign-off withdrawn by a new review`) : put(s, c);
  return { s: addAudit(out, id, "reviewed again", `${run.engine.label}${m.lost.length ? `; ${m.lost.length} earlier item(s) dropped with your agreement` : ""}`) };
}

/* ---------- sign-off ---------- */
/** `seen` is the fingerprint of what the person was looking at when they ticked the box. */
export function signOff(s: State, id: string, f: { confirmed: boolean; seen: string }): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error === DENIED ? "Only a reviewer or the admin can sign off." : o.error);
  const print = fingerprint(o.c);
  if (f.seen !== print) return fail(s, "The contract changed since you looked at it. Read it again, then sign off.");
  const who = me(s)!;
  const b = blockersFor(s, o.c, who.name, f.confirmed);
  if (b.length) return fail(s, b[0]);
  const c: Contract = { ...o.c, signoff: { by: who.name, byId: who.id, at: now(), print } };
  return { s: addAudit(step(put(s, c), "signoff"), id, "signed off", `${c.title} signed off, ${c.engine.label}`) };
}
export function withdrawSignoff(s: State, id: string): Result {
  const o = open(s, id, "decide"); if ("error" in o) return fail(s, o.error);
  if (!o.c.signoff) return fail(s, "This contract is not signed off.");
  const c = { ...o.c };
  delete c.signoff;
  return { s: addAudit(put(s, c), id, "sign-off withdrawn", `Sign-off of ${c.title} withdrawn by a person`) };
}
/** Re-checks against the latest saved state at the moment of exporting, copying or sharing. */
export function releasable(s: State, id: string, seen: string): Contract | null {
  if (!me(s) || !Object.hasOwn(s.contracts, id)) return null;
  const c = s.contracts[id];
  return signoffHolds(s, c) && c.signoff!.print === seen ? c : null;
}

export function logExport(s: State, id: string, what: string): Result {
  if (!Object.hasOwn(s.contracts, id)) return fail(s, GONE);
  return { s: addAudit(s, id, "exported", `${what} of ${s.contracts[id].title}`) };
}

/* ---------- playbook ---------- */
function ruleProblem(r: RuleRow): string | null {
  const l = firstLong([["The topic", r.topic, MAX.topic], ["The standard position", r.standard, MAX.prose], ["Why it matters", r.risk, MAX.prose], ["The fallback wording", r.fallback, MAX.prose]]);
  if (l) return l;
  for (const [what, v] of [["Words that pick the clause", r.applies], ["Red-flag phrases", r.high], ["Watch phrases", r.medium], ["Protective phrases", r.ok]] as const) { const p = phraseProblem(v); if (p) return `${what}: ${p}. Nothing was saved.`; }
  if (!r.topic.trim()) return "Give the rule a topic name.";
  return r.enabled ? validateRules([toRule(r)])[0] ?? null : null;
}
export function saveRule(s: State, r: RuleRow): Result {
  if (!allowed(s, "playbook")) return fail(s, "Only a reviewer or the admin can change the playbook.");
  const bad = ruleProblem(r); if (bad) return fail(s, bad);
  const found = s.rules.some((x) => x.id === r.id);
  if (!found && s.rules.length >= MAX.rules) return fail(s, `The playbook holds ${MAX.rules} rules at most.`);
  const id = found ? r.id : `r-${s.nextId}`;
  const row: RuleRow = { ...r, id, topic: r.topic.trim(), rev: s.nextId };
  const rules = found ? s.rules.map((x) => (x.id === id ? row : x)) : [...s.rules, row];
  return { s: addAudit({ ...s, nextId: s.nextId + 1, rules }, "", found ? "rule saved" : "rule added", `Playbook rule “${row.topic}” ${found ? "saved" : "added"}${row.enabled ? "" : " (switched off)"}`) };
}
export function removeRule(s: State, id: string): Result {
  if (!allowed(s, "playbook")) return fail(s, "Only a reviewer or the admin can change the playbook.");
  const r = s.rules.find((x) => x.id === id);
  if (!r) return fail(s, "That rule is already gone.");
  return { s: addAudit({ ...s, rules: s.rules.filter((x) => x.id !== id) }, "", "rule removed", `Playbook rule “${r.topic}” removed`) };
}
export function restorePlaybook(s: State): Result {
  if (!allowed(s, "playbook")) return fail(s, "Only a reviewer or the admin can change the playbook.");
  return { s: addAudit({ ...s, rules: sampleRules() }, "", "playbook restored", "Sample playbook restored") };
}

/* ---------- workspace ---------- */
export function inviteMember(s: State, f: { name: string; email: string; role: Role }): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage the team.");
  const p = person(s, f); if ("error" in p) return fail(s, p.error);
  if (!Object.hasOwn(ROLE_LABEL, f.role)) return fail(s, "Choose a role.");
  const out = { ...s, nextId: s.nextId + 1, members: [...s.members, { id: `u-${s.nextId}`, ...p, role: f.role, status: "invited" as const }] };
  return { s: addAudit(out, "", "member invited", `${p.name} added as ${ROLE_LABEL[f.role]} (no email is sent in this demo)`) };
}
const lastAdmin = (s: State, id: string) => !s.members.some((m) => m.id !== id && m.role === "admin" && m.status === "active");
export function setRole(s: State, id: string, role: Role): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage the team.");
  const who = s.members.find((m) => m.id === id);
  if (!who || !Object.hasOwn(ROLE_LABEL, role)) return fail(s, "That person is no longer here.");
  if (role !== "admin" && lastAdmin(s, id)) return fail(s, "The workspace needs at least one admin.");
  return { s: addAudit({ ...s, members: s.members.map((m) => (m.id === id ? { ...m, role, roleRev: s.nextId } : m)) }, "", "role changed", `${who.name} is now ${ROLE_LABEL[role]}`) };
}
export function removeMember(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage the team.");
  const who = s.members.find((m) => m.id === id);
  if (!who) return fail(s, "That person is no longer here.");
  if (id === s.me) return fail(s, "You cannot remove yourself.");
  if (lastAdmin(s, id)) return fail(s, "The workspace needs at least one admin.");
  return { s: addAudit({ ...s, members: s.members.filter((m) => m.id !== id) }, "", "member removed", `${who.name} removed from the team`) };
}
export function saveSettings(s: State, f: { workspace: string; party: string }): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change workspace settings.");
  const l = firstLong([["The workspace name", f.workspace, MAX.workspace], ["Your organization", f.party, MAX.workspace]]); if (l) return fail(s, l);
  if (!f.workspace.trim()) return fail(s, "Enter a workspace name.");
  return { s: addAudit({ ...s, settings: { workspace: f.workspace.trim(), party: f.party.trim(), rev: s.nextId } }, "", "settings", "Workspace settings saved") };
}
export function addApiKey(s: State, name: string, secret: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  const l = long("The key name", name.trim(), MAX.keyName); if (l) return fail(s, l);
  if (!name.trim()) return fail(s, "Name the key.");
  // Only a short prefix is kept; the full demo key is shown once and then forgotten.
  const key = { id: `k-${s.nextId}`, name: name.trim(), prefix: secret.slice(0, 10), createdAt: now() };
  return { s: addAudit({ ...s, nextId: s.nextId + 1, apiKeys: [...s.apiKeys, key] }, "", "key created", `Demo key “${key.name}” created`) };
}
export function revokeApiKey(s: State, id: string): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can manage keys.");
  const k = s.apiKeys.find((x) => x.id === id);
  if (!k) return fail(s, "That key is already gone.");
  return { s: addAudit({ ...s, apiKeys: s.apiKeys.filter((x) => x.id !== id) }, "", "key revoked", `Demo key “${k.name}” revoked`) };
}
export function setIntegration(s: State, id: string, on: boolean): Result {
  if (!allowed(s, "admin")) return fail(s, "Only the admin can change integrations.");
  return { s: addAudit({ ...s, integrations: { ...s.integrations, [id]: { on, rev: s.nextId } } }, "", "integration", `${id}: simulated connection turned ${on ? "on" : "off"}`) };
}
export const markStep = (s: State, k: string): Result => ({ s: s.onboarding.steps[k] ? s : step(s, k) });
export const dismissOnboarding = (s: State): Result => ({ s: { ...s, onboarding: { ...s.onboarding, dismissed: true } } });
export const readNotices = (s: State): Result => ({ s: { ...s, notices: s.notices.map((x) => ({ ...x, read: true })) } });

/* ---------- undo ---------- */
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const keyed = (v: unknown): v is { id: unknown }[] => Array.isArray(v) && v.every((x) => isObj(x) && "id" in x);
/** Fields that only make sense together, each with the stamp of its last change. */
function unitsOf(v: Record<string, unknown>): string[][] {
  if ("disposition" in v) return [["override", "overrideRev"], ["disposition", "dispositionRev", "decidedOn"], ["note", "noteRev"], ["wording", "wordingRev"]];
  if ("findings" in v) return [["title", "counterparty", "kind", "date", "detailsRev"], ["archived", "archivedRev"], ["starred", "starredRev"]];
  if ("fallback" in v && "applies" in v && typeof v.applies === "string") return [["topic", "enabled", "applies", "high", "medium", "ok", "standard", "risk", "fallback", "rev"]];
  if ("email" in v) return [["role", "roleRev"]];
  if ("party" in v) return [["workspace", "party", "rev"]];
  if ("on" in v) return [["on", "rev"]];
  return [];
}
/** Reverts only what one change altered, and only where nothing newer has altered it since. */
function revert(before: unknown, after: unknown, current: unknown, skipped: { n: number }): unknown {
  if (same(before, after)) return current;
  if (same(current, after)) return before;
  if (keyed(before) && keyed(after) && keyed(current)) {
    const map = (l: { id: unknown }[]) => Object.fromEntries(l.map((x) => [String(x.id), x]));
    const merged = revert(map(before), map(after), map(current), skipped) as Record<string, { id: unknown } | undefined>;
    const order = [...new Set([...before, ...current].map((x) => String(x.id)))];
    return order.flatMap((k) => (merged[k] ? [merged[k]] : []));
  }
  if (isObj(before) && isObj(after) && isObj(current)) {
    const out: Record<string, unknown> = {};
    const grouped = new Set<string>();
    for (const unit of unitsOf(current)) {
      const pick = (o: Record<string, unknown>) => unit.map((k) => o[k] ?? null);
      let from = current;
      if (!same(pick(before), pick(after))) { if (same(pick(current), pick(after))) from = before; else skipped.n++; }
      for (const k of unit) { grouped.add(k); if (from[k] !== undefined) out[k] = from[k]; }
    }
    for (const k of new Set([...Object.keys(before), ...Object.keys(after), ...Object.keys(current)])) {
      if (grouped.has(k)) continue;
      const v = revert(before[k], after[k], current[k], skipped);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  skipped.n++;
  return current;
}
export function undoChange(current: State, before: State, after: State): Result & { skipped: number } {
  if (!current.me || current.me !== after.me || !allowed(current, "edit")) return { s: current, error: "Sign in as the same person to undo this.", skipped: 0 };
  const strip = (s: State) => ({ contracts: s.contracts, rules: s.rules, members: s.members, apiKeys: s.apiKeys, integrations: s.integrations, settings: s.settings });
  const skipped = { n: 0 };
  const r = revert(strip(before), strip(after), strip(current), skipped) as ReturnType<typeof strip>;
  const contracts = Object.fromEntries(Object.entries(r.contracts).map(([id, c]) => {
    // Undo can take a sign-off away but never hand one back: that takes a fresh look.
    const next = { ...c };
    const live = current.contracts[id]?.signoff;
    if (live) next.signoff = live; else delete next.signoff;
    return [id, next];
  }));
  const back = before.order.filter((i) => Object.hasOwn(contracts, i) && !current.order.includes(i));
  const order = [...new Set([...current.order, ...Object.keys(contracts)])].filter((i) => Object.hasOwn(contracts, i));
  for (const id of back) { order.splice(order.indexOf(id), 1); order.splice(Math.min(before.order.indexOf(id), order.length), 0, id); }
  return { s: addAudit({ ...current, ...r, contracts, order }, "", "undo", "Last change undone"), skipped: skipped.n };
}
