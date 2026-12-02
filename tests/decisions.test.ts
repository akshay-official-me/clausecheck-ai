// A decision belongs to the exact clause text and rating it was made on (QA U1, U2, S1).
import { describe, expect, it } from "vitest";
import * as A from "../src/lib/actions";
import { parseState, type State } from "../src/lib/db";
import { activeRules, openClauses, statusOf } from "../src/lib/derive";
import { parseContract } from "../src/lib/parse";
import { reviewAll } from "../src/lib/review";
import { RULES_ENGINE, seedState } from "../src/lib/seed";

const MSA = "c-msa", k = { c: MSA, k: "c2" };
const base = () => A.signIn(seedState(), "u-helen").s;
const ok = (r: A.Result) => { expect(r.error).toBeUndefined(); return r.s; };
const rv = (s: State) => s.contracts[MSA].reviews.c2;
/** What the app does after every change. */
const undo = (cur: State, before: State, after: State) => A.voidStale(A.undoChange(cur, before, after).s);
const rerun = (s: State, text: string) => {
  const c = s.contracts[MSA];
  const r = { findings: reviewAll(parseContract(text).clauses, activeRules(s)), ran: activeRules(s), engine: RULES_ENGINE, text, from: A.basisOf(c) };
  return ok(A.applyRun(s, MSA, r, A.mergeReviews(c, text, r.findings).lost));
};
const changedText = (s: State) => {
  const text = s.contracts[MSA].text, clause = parseContract(text).clauses[1];
  const end = clause.text.slice(-60);
  return text.replace(end, `${end} Vendor may also charge an unlimited penalty at its sole discretion.`);
};

describe("a decision is tied to the rating it was made on", () => {
  for (const d of ["accept", "negotiate"] as const) it(`undoing a rating change drops the ${d} made for the other rating`, () => {
    const a = base(), b = ok(A.setOverride(a, k, "medium"));
    const c = ok(A.setDisposition(ok(A.setNote(b, k, "Only medium: short engagement.")), k, d));
    const s = undo(c, a, b);
    expect(rv(s)).toMatchObject({ disposition: "pending", note: "Only medium: short engagement." });
    expect(rv(s).override).toBeUndefined();
    expect(openClauses(s.contracts[MSA]).map((x) => x.id)).toContain("c2");
  });
  it("undoing a rating change brings back the decision made on that same rating", () => {
    const a = ok(A.setDisposition(base(), k, "negotiate")), b = ok(A.setOverride(a, k, "medium"));
    expect(rv(undo(b, a, b)).disposition).toBe("negotiate");
  });
});

describe("a decision is tied to the clause text it was made on", () => {
  it("an old 'Decision cleared' undo cannot accept a changed clause", () => {
    const a = ok(A.setDisposition(base(), k, "accept")), b = ok(A.setDisposition(a, k, "pending"));
    const c = rerun(b, changedText(b));
    expect(c.contracts[MSA].text).toContain("unlimited penalty");
    expect(rv(undo(c, a, b)).disposition).toBe("pending");
  });
  it("an old rating undo cannot re-rate a changed clause", () => {
    const a = ok(A.setOverride(base(), k, "low")), b = ok(A.setOverride(a, k, "high"));
    const c = rerun(b, changedText(b));
    expect(rv(undo(c, a, b)).override).toBeUndefined();
  });
  it("saved data holding a decision for other words asks for it again", () => {
    const s = ok(A.setDisposition(base(), k, "accept"));
    const j = JSON.parse(JSON.stringify(s));
    j.contracts[MSA].text = changedText(s);
    expect(rv(A.voidStale(parseState(JSON.stringify(j)))).disposition).toBe("pending");
  });
});

describe("a damaged signed contract does not read as signed", () => {
  it("loses the sign-off on load", () => {
    const j = JSON.parse(JSON.stringify(base()));
    j.contracts["c-nda"].findings.c1.quote = "not in the text";
    const s = A.loadState(JSON.stringify(j));
    expect(s.contracts["c-nda"].signoff).toBeUndefined();
    expect(statusOf(s, s.contracts["c-nda"])).not.toBe("signed off");
  });
});
describe("empty saved title", () => {
  it("reads as Untitled contract", () => {
    const j = JSON.parse(JSON.stringify(base()));
    j.contracts[MSA].title = "  ";
    expect(parseState(JSON.stringify(j)).contracts[MSA].title).toBe("Untitled contract");
  });
});
