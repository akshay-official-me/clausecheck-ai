// The sample workspace. Northfield Dental Group and every other party here is fictional: all people, companies and numbers are invented.
import { emptyState, type AuditEntry, type Member, type State } from "./db";
import { decisionBasis, activeRules, clausesOf, fingerprint, openClauses } from "./derive";
import { parseContract } from "./parse";
import { effective, reviewAll } from "./review";
import { SAMPLE_CONTRACT, SAMPLE_TITLE } from "./sample";
import type { Contract, Disposition } from "./types";

export const RULES_ENGINE = { mode: "rules" as const, label: "Rule-based playbook matcher, no AI model" };
const member = (id: string, name: string, role: Member["role"]): Member => ({ id, name, email: `${name.toLowerCase().replace(/ /g, ".")}@northfielddental.example`, role, status: "active" });
export const SAMPLE_MEMBERS: Member[] = [
  member("u-helen", "Helen Marsh", "admin"),
  member("u-sam", "Sam Oduya", "reviewer"),
  member("u-lena", "Lena Park", "contributor"),
  member("u-chris", "Chris Vale", "viewer"),
];
export const DEMO_USER = "u-helen";

type Past = {
  id: string; title: string; counterparty: string; kind: string; date: string; text: string;
  decide?: "all" | number; signed?: boolean; archived?: boolean; starred?: boolean;
};
const PAST: Past[] = [
  { id: "c-nda", title: "Mutual non-disclosure agreement: Quillon Imaging", counterparty: "Quillon Imaging Ltd", kind: "Non-disclosure", date: "2026-11-24", decide: "all", signed: true, text: `1. Confidentiality
Each party will protect the other's Confidential Information with at least reasonable care and use it only for the Purpose. This duty survives for three (3) years after the Agreement ends.

2. Term and Renewal
This Agreement runs for twelve (12) months. Either party may end it on thirty (30) days before the end of the term by written notice.

3. Governing Law and Disputes
This Agreement is governed by the laws of England and Wales.` },
  { id: "c-dpa", title: "Data processing addendum: Brightwater Analytics", counterparty: "Brightwater Analytics Inc", kind: "Data processing", date: "2026-11-27", decide: 1, starred: true, text: `1. Data Protection and Security
Processor will maintain commercially reasonable security measures and will notify the Controller of a confirmed Security Incident within a reasonable time.

2. Ownership of Content and Licenses
Controller grants Processor a perpetual, irrevocable license to use Controller Data to improve its products.

3. Limitation of Liability
Processor's total aggregate liability shall not exceed the fees paid in the three (3) months before the claim.

4. Termination
Either party may terminate for material breach that remains uncured thirty (30) days after written notice.` },
  { id: "c-lease", title: "Sterilization equipment lease: Harborline Medical", counterparty: "Harborline Medical Supply", kind: "Lease", date: "2026-11-18", text: `1. Term and Renewal
This lease starts on delivery and will automatically renew for further terms of thirty-six (36) months unless Lessee gives notice at least ninety (90) days before the end of the term.

2. Fees and Payment
Lessee pays a fixed monthly rent per month. Lessor may increase the fees at any time on notice.

3. Indemnification
Lessee shall indemnify, defend and hold harmless Lessor against any claim arising from use of the equipment.

4. Assignment
Lessor may assign this lease without Lessee's consent.` },
  { id: "c-consult", title: "Consulting agreement: Maple Row Advisory", counterparty: "Maple Row Advisory LLP", kind: "Consulting", date: "2026-10-30", decide: "all", archived: true, text: `1. Fees and Payment
Fees are payable per month within thirty days of invoice.

2. Confidentiality
Each party will protect the other's Confidential Information with at least reasonable care.

3. Termination
Either party may terminate for convenience on thirty (30) days written notice.` },
];

const NOTE: Record<Disposition, string> = { pending: "", accept: "Acceptable for a low-value, short engagement.", negotiate: "Ask for the fallback wording.", escalate: "Counsel to look before we answer." };

function build(s: State, p: Past): Contract {
  const clauses = parseContract(p.text).clauses;
  const ran = activeRules(s);
  const findings = Object.fromEntries(reviewAll(clauses, ran).map((f) => [f.clauseId, f]));
  const c: Contract = {
    id: p.id, title: p.title, counterparty: p.counterparty, kind: p.kind, date: p.date, text: p.text, findings, ran, ranAt: `${p.date}T09:30:00.000Z`, engine: RULES_ENGINE,
    reviews: Object.fromEntries(clauses.map((x) => [x.id, { disposition: "pending" as Disposition, note: "", wording: "" }])),
    archived: false, starred: !!p.starred, isSample: true, createdAt: `${p.date}T09:00:00.000Z`,
  };
  const open = openClauses(c);
  open.slice(0, p.decide === "all" ? open.length : p.decide ?? 0).forEach((x) => {
    const d: Disposition = effective(findings[x.id]) === "high" ? "escalate" : "negotiate";
    const r = { disposition: d, note: NOTE[d], wording: "" };
    c.reviews[x.id] = { ...r, decidedOn: decisionBasis(x, findings[x.id], r) };
  });
  if (p.signed) c.signoff = { by: "Sam Oduya", byId: "u-sam", at: `${p.date}T15:00:00.000Z`, print: fingerprint(c) };
  c.archived = !!p.archived;
  return c;
}

export function seedState(): State {
  const s = emptyState();
  const text = SAMPLE_CONTRACT;
  const current: Past = { id: "c-msa", title: SAMPLE_TITLE.slice(0, 120), counterparty: "Cloudvane Systems Ltd", kind: "Subscription", date: "2026-12-01", text, starred: true };
  const list = [current, ...PAST].map((p) => build(s, p));
  const audit: AuditEntry[] = [...list].reverse().flatMap((c, i) => [
    { id: i * 2 + 1, at: c.ranAt, contract: c.id, type: "reviewed", detail: `${c.title}: ${clausesOf(c).length} clauses, ${c.engine.label} (sample)`, actor: "Lena Park" },
    ...(c.signoff ? [{ id: i * 2 + 2, at: c.signoff.at, contract: c.id, type: "signed off", detail: `${c.title} signed off (sample)`, actor: c.signoff.by }] : []),
  ]);
  return {
    ...s, seeded: true, members: SAMPLE_MEMBERS.map((m) => ({ ...m })), contracts: Object.fromEntries(list.map((c) => [c.id, c])), order: list.map((c) => c.id), audit,
    notices: [{ id: 90, at: "2026-12-01T09:31:00.000Z", title: "Sample contract waiting", read: false, body: "The Cloudvane agreement has clauses that need a decision.", href: "/app/contract/?id=c-msa" }],
    nextId: 100,
  };
}
/** True when nothing but signing in has happened since the sample was written, so replacing it loses no work. */
function untouched(s: State): boolean {
  const revs = (o: object) => Object.keys(o).some((k) => k === "rev" || k.endsWith("Rev"));
  const sample = new Set(["c-msa", ...PAST.map((p) => p.id)]);
  return !s.compose.text && !s.apiKeys.length && !Object.keys(s.integrations).length && !revs(s.settings) && !s.rules.some(revs)
    && s.members.length === SAMPLE_MEMBERS.length && !s.members.some(revs) && s.order.length === sample.size
    && s.audit.every((a) => a.id < 100 || a.type === "signed in")
    && Object.values(s.contracts).every((c) => sample.has(c.id) && c.textEdit === undefined && !revs(c) && !Object.values(c.reviews).some(revs));
}
/** Fills an empty or unreadable workspace with the sample. Saved work is kept; only an untouched older sample (British spelling) is refreshed. */
export const ensureWorkspace = (s: State): State => {
  if (!s.seeded) return seedState();
  if (!s.contracts["c-lease"]?.title.startsWith("Sterilisation") || !untouched(s)) return s;
  const fresh = seedState();
  return { ...fresh, me: s.me, onboarding: s.onboarding, audit: [...fresh.audit, ...s.audit.filter((a) => a.id >= 100)], nextId: s.nextId };
};
