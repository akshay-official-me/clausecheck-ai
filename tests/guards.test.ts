// Guards against defects that earlier demos in this series actually shipped.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { emptyState, parseState, MAX, type State } from "../src/lib/db";
import { activeRules, analytics, clausesOf, fingerprint, openClauses, queue, statusOf } from "../src/lib/derive";
import { auditCsv, exportOf, reviewCsv, reviewMemo } from "../src/lib/exporter";
import { parseContract } from "../src/lib/parse";
import { reviewAll } from "../src/lib/review";
import { RULES_ENGINE, seedState } from "../src/lib/seed";
import { decodeShare, encodeShare, summaryOf } from "../src/lib/share";

const MSA = "c-msa";
const as = (s: State, id: string) => A.signIn(s, id).s;
const base = () => as(seedState(), "u-helen");
const ok = (r: A.Result) => { expect(r.error).toBeUndefined(); return r.s; };
const rv = (s: State, k: string, c = MSA) => s.contracts[c].reviews[k];
const k = { c: MSA, k: "c2" };
const run = (s: State, text: string) => ({ findings: reviewAll(parseContract(text).clauses, activeRules(s)), ran: activeRules(s), engine: RULES_ENGINE });
const decideAll = (s: State) => openClauses(s.contracts[MSA]).reduce((x, c) => ok(A.setDisposition(x, { c: MSA, k: c.id }, "negotiate")), s);
const sign = (s: State, id = MSA) => ok(A.signOff(s, id, { confirmed: true, seen: fingerprint(s.contracts[id]) }));
const signed = () => sign(decideAll(base()));
const reload = (s: State) => A.voidStale(parseState(JSON.stringify(s)));

describe("sample workspace", () => {
  it("survives a reload unchanged, including the playbook and the signed sample", () => {
    const s = base();
    const back = reload(s);
    expect(back).toEqual(s);
    expect(back.rules).toHaveLength(emptyState().rules.length);
    expect(back.contracts["c-nda"].signoff).toBeDefined();
    expect(statusOf(back, back.contracts["c-nda"])).toBe("signed off");
  });
  it("rates the main sample as documented and has undecided work", () => {
    const c = base().contracts[MSA];
    expect(clausesOf(c).map((x) => c.findings[x.id].rating[0]).join("")).toBe("ihmmmllhhhhmi");
    expect(openClauses(c)).toHaveLength(9);
  });
});

describe("hand-written text is never lost", () => {
  const written = () => ok(A.setWording(ok(A.setNote(base(), k, "My own reasoning")), k, "Our proposed sentence."));
  it("survives a reload and a decision", () => {
    const s = reload(ok(A.setDisposition(written(), k, "negotiate")));
    expect(rv(s, "c2")).toMatchObject({ note: "My own reasoning", wording: "Our proposed sentence.", disposition: "negotiate" });
  });
  it("follows its clause through a re-run, even when the clause is renumbered or edited", () => {
    let s = written();
    const c = s.contracts[MSA];
    const text = c.text.replace("2. Term and Renewal", "2. Term and Renewal\nA new sentence.");
    expect(A.applyRun(s, MSA, { ...run(s, text), text, from: A.basisOf(c) }).error).toBeUndefined();
    s = ok(A.applyRun(s, MSA, { ...run(s, text), text, from: A.basisOf(c) }));
    expect(rv(s, "c2")).toMatchObject({ note: "My own reasoning", wording: "Our proposed sentence." });
  });
  it("refuses a re-run that would drop work until each loss is agreed", () => {
    let s = ok(A.setDisposition(written(), k, "negotiate"));
    const c = s.contracts[MSA];
    const text = c.text.slice(0, c.text.indexOf("2. Term")) + c.text.slice(c.text.indexOf("3. Fees"));
    const r = { ...run(s, text), text, from: A.basisOf(c) };
    expect(A.applyRun(s, MSA, r).error).toMatch(/would drop/);
    const lost = A.mergeReviews(c, text, r.findings).lost;
    expect(lost.join()).toMatch(/removed with your note, your proposed wording, your decision/);
    s = ok(A.applyRun(s, MSA, r, lost));
    expect(rv(s, "c2")).toBeUndefined();
  });
  it("refuses a run that started before newer typing", () => {
    const s0 = base();
    const from = A.basisOf(s0.contracts[MSA]);
    const s = ok(A.setNote(s0, k, "typed while the model was answering"));
    expect(A.applyRun(s, MSA, { ...run(s, s.contracts[MSA].text), text: s.contracts[MSA].text, from }).error).toMatch(/changed while/);
  });
  it("is refused whole when too long, never cut", () => {
    const s = written();
    for (const r of [A.setNote(s, k, "x".repeat(MAX.note + 1)), A.setWording(s, k, "x".repeat(MAX.wording + 1)), A.saveCompose(s, { text: "x".repeat(MAX.chars + 1) }),
      A.saveCompose(s, { title: "x".repeat(MAX.title + 1) }), A.saveTextEdit(s, MSA, "x".repeat(MAX.chars + 1)), A.saveSettings(s, { workspace: "x".repeat(MAX.workspace + 1), party: "" }),
      A.saveRule(s, { ...s.rules[0], high: "x".repeat(121) }), A.saveRule(s, { ...s.rules[0], fallback: "x".repeat(MAX.prose + 1) }),
      A.inviteMember(s, { name: "x".repeat(MAX.name + 1), email: "a@b.co", role: "viewer" })]) { expect(r.error).toBeTruthy(); expect(r.s).toBe(s); }
  });
  it("no field in the app uses the browser's silent maxlength cut", () => {
    const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
    const bad = walk("src").filter((f) => /\.tsx$/.test(f) && /\bmaxLength=/.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });
});

describe("undo only reverts its own change", () => {
  const undo = (cur: State, before: State, after: State) => A.undoChange(cur, before, after);
  it("keeps newer changes to other clauses and other fields", () => {
    const a = base(), b = ok(A.setDisposition(a, k, "accept"));
    let c = ok(A.setNote(b, k, "written afterwards"));
    c = ok(A.setDisposition(c, { c: MSA, k: "c8" }, "escalate"));
    const s = ok(undo(c, a, b));
    expect(rv(s, "c2")).toMatchObject({ disposition: "pending", note: "written afterwards" });
    expect(rv(s, "c8").disposition).toBe("escalate");
  });
  it("A to B to A: undoing the first change leaves the later choice and its stamp", () => {
    const a = base(), b = ok(A.setDisposition(a, k, "negotiate"));
    const c = ok(A.setDisposition(ok(A.setDisposition(b, k, "escalate")), k, "negotiate"));
    const r = undo(c, a, b);
    expect(r.skipped).toBeGreaterThan(0);
    expect(rv(r.s, "c2")).toEqual(rv(c, "c2"));
  });
  it("never reverts a stamp while keeping its value", () => {
    const a = ok(A.setNote(base(), k, "A")), b = ok(A.setNote(a, k, "B"));
    const c = ok(A.setNote(ok(A.setNote(b, k, "C")), k, "B"));
    expect(rv(ok(undo(c, a, b)), "c2")).toEqual(rv(c, "c2"));
    expect(rv(ok(undo(b, a, b)), "c2")).toEqual(rv(a, "c2"));
  });
  it("undoes an archive without touching later work, and restores a deleted contract unsigned", () => {
    const a = base(), b = ok(A.setArchived(a, [MSA, "c-dpa"], true));
    const c = ok(A.toggleStar(b, MSA));
    const s = ok(undo(c, a, b));
    expect([s.contracts[MSA].archived, s.contracts["c-dpa"].archived, s.contracts[MSA].starred]).toEqual([false, false, false]);
    const d = signed(), e = ok(A.deleteContract(d, MSA));
    const back = ok(undo(e, d, e));
    expect(back.order).toEqual(d.order);
    expect(back.contracts[MSA].signoff).toBeUndefined();
  });
  it("keeps a newer playbook edit of another rule", () => {
    const a = base(), b = ok(A.removeRule(a, "fees"));
    const c = ok(A.saveRule(b, { ...b.rules.find((r) => r.id === "term")!, topic: "Renewal" }));
    const s = ok(undo(c, a, b));
    expect(s.rules.map((r) => r.id)).toEqual(a.rules.map((r) => r.id));
    expect(s.rules[0].topic).toBe("Renewal");
  });
  it("is refused after the person changed", () => {
    const a = base(), b = ok(A.setDisposition(a, k, "accept"));
    expect(undo(as(b, "u-sam"), a, b).error).toMatch(/same person/);
  });
});

describe("sign-off always needs a fresh look", () => {
  it("is blocked until every flagged clause is decided, and needs the box ticked", () => {
    const s = base();
    expect(A.signOff(s, MSA, { confirmed: true, seen: fingerprint(s.contracts[MSA]) }).error).toMatch(/still need a decision/);
    const d = decideAll(s);
    expect(A.signOff(d, MSA, { confirmed: false, seen: fingerprint(d.contracts[MSA]) }).error).toMatch(/Tick/);
  });
  it("refuses a stale screen", () => {
    const d = decideAll(base()), seen = fingerprint(d.contracts[MSA]);
    expect(A.signOff(ok(A.setNote(d, k, "late")), MSA, { confirmed: true, seen }).error).toMatch(/changed since you looked/);
  });
  it("is only for reviewers and the admin", () => {
    const d = as(decideAll(base()), "u-lena");
    expect(A.signOff(d, MSA, { confirmed: true, seen: fingerprint(d.contracts[MSA]) }).error).toMatch(/Only a reviewer/);
  });
  const voided = (s: State) => A.voidStale(s).contracts[MSA]?.signoff;
  it("is withdrawn by any change to what was signed", () => {
    const s = signed(), c = s.contracts[MSA];
    expect(voided(s)).toBeDefined();
    for (const next of [A.setNote(s, k, "changed"), A.setWording(s, k, "changed"), A.setDisposition(s, k, "escalate"), A.setOverride(s, k, "low"), A.updateDetails(s, MSA, { title: "Other", counterparty: "", kind: "Other", date: c.date }),
      A.saveTextEdit(s, MSA, c.text + " x"), A.removeRule(s, "fees"), A.setArchived(s, [MSA], true)]) expect(voided(ok(next))).toBeUndefined();
  });
  it("does not come back through restore, undo, playbook restore or reload", () => {
    const s = signed();
    const archived = A.voidStale(ok(A.setArchived(s, [MSA], true)));
    expect(reload(ok(A.setArchived(archived, [MSA], false))).contracts[MSA].signoff).toBeUndefined();
    expect(reload(ok(A.undoChange(archived, s, ok(A.setArchived(s, [MSA], true))))).contracts[MSA].signoff).toBeUndefined();
    const edited = A.voidStale(ok(A.removeRule(s, "fees")));
    expect(reload(ok(A.restorePlaybook(edited))).contracts[MSA].signoff).toBeUndefined();
    const reopened = A.voidStale(ok(A.setDisposition(s, k, "pending")));
    expect(ok(A.setDisposition(reopened, k, "negotiate")).contracts[MSA].signoff).toBeUndefined();
  });
  it("a tampered saved sign-off is dropped on load", () => {
    const s = signed();
    const forged = { ...s, contracts: { ...s.contracts, [MSA]: { ...s.contracts[MSA], signoff: { ...s.contracts[MSA].signoff!, print: "forged" } } } };
    expect(reload(forged).contracts[MSA].signoff).toBeUndefined();
  });
  it("gates every release on the sign-off still holding", () => {
    const s = signed(), seen = fingerprint(s.contracts[MSA]);
    expect(A.releasable(base(), MSA, fingerprint(base().contracts[MSA]))).toBeNull();
    expect(A.releasable(s, MSA, seen)).not.toBeNull();
    expect(A.releasable(ok(A.setNote(s, k, "x")), MSA, seen)).toBeNull();
    expect(A.releasable(A.signOut(s).s, MSA, seen)).toBeNull();
    const c = s.contracts[MSA];
    expect(reviewCsv(exportOf(c))).toContain("Helen Marsh");
    expect(reviewMemo(c)).toContain("Not legal advice");
    expect(decodeShare(encodeShare(summaryOf(c))!)).toEqual(summaryOf(c));
    expect(encodeShare(summaryOf(c))!.length).toBeLessThan(4000);
    expect(decodeShare("not-a-link")).toBeNull();
  });
});

describe("damaged saved data never breaks a screen", () => {
  const BAD: unknown[] = [undefined, null, 0, -1, 1e300, NaN, "", "x", "2026", "2026-13-45", "__proto__", "constructor", true, [], [null], [[1]], {}, { id: 1 }, "x".repeat(50_000)];
  /** Every field of every record; two entries of each list or id map. */
  const MAPS = ["contracts", "findings", "reviews"];
  const paths = (v: unknown, at: (string | number)[] = [], out: (string | number)[][] = []): (string | number)[][] => {
    if (at.length) out.push(at);
    if (v && typeof v === "object") Object.keys(v).slice(0, Array.isArray(v) || MAPS.includes(String(at[at.length - 1])) ? 2 : 99).forEach((key) => paths((v as Record<string, unknown>)[key], [...at, key], out));
    return out;
  };
  const full = () => { let s = signed(); s = ok(A.setNote(s, k, "n")); s = ok(A.addApiKey(s, "ci", "cc_demo_abcdef")); s = ok(A.setIntegration(s, "Chat", true)); return ok(A.saveTextEdit(s, "c-dpa", "1. A\nb")); };
  const use = (s: State) => {
    for (const c of Object.values(s.contracts)) { statusOf(s, c); fingerprint(c); reviewMemo(c); reviewCsv(exportOf(c)); summaryOf(c); new Date(c.ranAt).toISOString(); new Date(c.createdAt).toISOString(); }
    for (const x of [...s.audit, ...s.notices, ...s.apiKeys]) new Date("at" in x ? x.at : x.createdAt).toISOString();
    analytics(s); queue(s); auditCsv(s.audit); A.voidStale(s);
  };
  it("holds for every field, list and number replaced with junk", () => {
    const text = JSON.stringify(full());
    let tried = 0;
    for (const p of paths(JSON.parse(text))) for (const bad of BAD) {
      const j = JSON.parse(text);
      let o = j; for (const key of p.slice(0, -1)) o = o[key];
      o[p[p.length - 1]] = bad;
      expect(() => use(parseState(JSON.stringify(j))), `${p.join(".")} = ${String(bad).slice(0, 20)}`).not.toThrow();
      tried++;
    }
    expect(tried).toBeGreaterThan(1500);
  }, 120_000);
  it("never reuses an id after a broken counter", () => {
    const s = parseState(JSON.stringify({ ...base(), nextId: -5 }));
    const out = ok(A.inviteMember(s, { name: "New Person", email: "new@example.com", role: "viewer" }));
    expect(new Set(out.audit.map((a) => a.id)).size).toBe(out.audit.length);
  });
});
