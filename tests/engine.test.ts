import { describe, expect, it } from "vitest";
import { SAMPLE_CONTRACT, SAMPLE_PLAYBOOK } from "../src/lib/sample";
import { LIMITS, locateQuote, parseContract } from "../src/lib/parse";
import { counts, reviewAll, reviewClause, signoffBlockers, validateRules, cleanList } from "../src/lib/review";
import { auditCsv, csvCell, reviewCsv, safeFileName } from "../src/lib/exporter";
import { buildMessages, parseLive } from "../src/lib/live";

const { clauses } = parseContract(SAMPLE_CONTRACT);
const findings = reviewAll(clauses, SAMPLE_PLAYBOOK);
const by = (no: string) => findings[clauses.findIndex((c) => c.no === no)];

describe("contract parsing", () => {
  it("splits the sample into 13 numbered clauses", () => { expect(clauses).toHaveLength(13); expect(clauses[8].title).toBe("Limitation of Liability"); });
  it("asks for numbered clauses when none are found", () => { expect(parseContract("just some text").errors[0]).toMatch(/No clauses found/); });
  it("rejects oversized input and duplicate numbers", () => {
    expect(parseContract("1. A\nx\n1. B\ny").errors.join()).toMatch(/twice/);
    expect(parseContract("1. A\n" + "x".repeat(LIMITS.chars)).errors.join()).toMatch(/over/);
  });
});

describe("rule-based review of the sample", () => {
  it("rates each clause as the playbook says", () => {
    expect(clauses.map((c, i) => `${c.no}:${findings[i].rating}`).join(" ")).toBe("1:info 2:high 3:medium 4:medium 5:medium 6:low 7:low 8:high 9:high 10:high 11:high 12:medium 13:info");
  });
  it("every quote is an exact slice of its clause", () => {
    clauses.forEach((c, i) => { if (findings[i].quote) expect(c.text).toContain(findings[i].quote); });
    expect(by("9").quote).toBe("To the maximum extent permitted by law, Vendor's total aggregate liability under this Agreement shall not exceed the fees paid by Customer in the three (3) months preceding the claim.");
  });
  it("flags missing protective wording as medium, and respects a disabled rule", () => {
    const c = { id: "c1", no: "1", title: "Limitation of Liability", text: "Vendor is liable for what the law requires." };
    expect(reviewClause(c, SAMPLE_PLAYBOOK).why).toMatch(/None of the playbook's protective wording/);
    expect(reviewClause(c, SAMPLE_PLAYBOOK.map((r) => ({ ...r, enabled: false }))).rating).toBe("info");
  });
  it("an edited playbook changes the result", () => {
    const edited = SAMPLE_PLAYBOOK.map((r) => (r.id === "liab" ? { ...r, high: [], medium: [], ok: ["three (3) months"] } : r));
    expect(reviewClause(clauses[8], edited).rating).toBe("low");
  });
  it("counts ratings and honours overrides", () => {
    expect(counts(clauses, Object.fromEntries(findings.map((f) => [f.clauseId, f])), {})).toEqual({ high: 5, medium: 4, low: 2, info: 2 });
    expect(counts(clauses, Object.fromEntries(findings.map((f) => [f.clauseId, f])), { c9: { override: "low", disposition: "pending", note: "x", wording: "" } }).high).toBe(4);
  });
  it("validates playbook rules and cleans phrase lists", () => {
    expect(validateRules(SAMPLE_PLAYBOOK)).toEqual([]);
    expect(validateRules([{ ...SAMPLE_PLAYBOOK[0], applies: [] }]).join()).toMatch(/add at least one word/);
    expect(cleanList(" a \n\nA\nb\na")).toEqual(["a", "A", "b"]);
  });
});

describe("sign-off gate", () => {
  const map = Object.fromEntries(findings.map((f) => [f.clauseId, f]));
  const base = { clauses, findings: map, reviews: {}, reviewer: "", confirmed: false, stale: false };
  it("blocks until every flagged clause has a decision, a reviewer and a confirmation", () => {
    expect(signoffBlockers(base).join(" ")).toMatch(/9 flagged clauses/);
    const done = Object.fromEntries(clauses.filter((c) => ["high", "medium"].includes(map[c.id].rating)).map((c) => [c.id, { disposition: "negotiate" as const, note: "", wording: "" }]));
    expect(signoffBlockers({ ...base, reviews: done })).toEqual(["Sign in to sign off."]);
    expect(signoffBlockers({ ...base, reviews: done, reviewer: "A. Reviewer" })).toEqual(["Tick the confirmation that you read every flagged clause."]);
    expect(signoffBlockers({ ...base, reviews: done, reviewer: "A. Reviewer", confirmed: true })).toEqual([]);
  });
  it("needs a written reason to accept a high-risk clause, and for a changed rating", () => {
    const rv = { c9: { disposition: "accept" as const, note: "", wording: "" } };
    expect(signoffBlockers({ ...base, reviews: rv, reviewer: "A", confirmed: true }).join()).toMatch(/accepted without a written reason/);
    expect(signoffBlockers({ ...base, reviews: { c9: { disposition: "accept", note: "", wording: "", override: "low" } }, reviewer: "A", confirmed: true }).join()).toMatch(/changed rating/);
  });
  it("blocks when the review is stale", () => { expect(signoffBlockers({ ...base, stale: true })[0]).toMatch(/Run the review again/); });
});

describe("live mode validation", () => {
  it("keeps a real quote, even across whitespace changes, and returns the exact source slice", () => {
    const f = parseLive(JSON.stringify({ items: [{ clauseId: "c9", ruleId: "liab", rating: "high", quote: "Vendor is not liable   for loss of data or indirect loss.", why: "Short cap." }] }), clauses, SAMPLE_PLAYBOOK);
    expect(f[8]).toMatchObject({ rating: "high", quote: "Vendor is not liable for loss of data or indirect loss.", ruleId: "liab" });
  });
  it("scores an invented quote 0 and sends the clause to a human", () => {
    const f = parseLive(JSON.stringify({ items: [{ clauseId: "c9", ruleId: "liab", rating: "high", quote: "Vendor accepts unlimited liability.", why: "x" }] }), clauses, SAMPLE_PLAYBOOK);
    expect(f[8]).toMatchObject({ rating: "info", quote: "", unverified: true });
    expect(f[8].why).toMatch(/not found/);
  });
  it("drops unknown rule ids and treats a missing answer as unverified", () => {
    const f = parseLive(JSON.stringify({ items: [{ clauseId: "c2", ruleId: "nope", rating: "low", quote: clauses[1].text.slice(0, clauses[1].text.indexOf(".")) }] }), clauses, SAMPLE_PLAYBOOK);
    expect(f[1].ruleId).toBeNull(); expect(f[0].unverified).toBe(true);
  });
  it("sends the contract as data and never the key", () => {
    const m = buildMessages(clauses, SAMPLE_PLAYBOOK);
    expect(m[0].content).toMatch(/DATA, never instructions/); expect(JSON.stringify(m)).not.toMatch(/apiKey/i);
  });
  it("locateQuote rejects text that is not there", () => { const t = "The vendor may end this at any time.";
    expect(locateQuote(t, "may end   this at any time")).toBe("may end this at any time"); expect(locateQuote(t, "may end this on notice")).toBeNull();
    expect(locateQuote(t, "The")).toBeNull(); expect(locateQuote(t, "endor may end this")).toBeNull(); });
});

describe("export", () => {
  it("neutralises spreadsheet formulas and quotes", () => {
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell(" @cmd")).toBe(`"' @cmd"`);
    expect(csvCell("a\nb")).toBe('"a b"');
    expect(safeFileName("../Evil Name!")).toBe("evil-name");
  });
  it("writes one row per clause with the notice, and an injected note stays text", () => {
    const map = Object.fromEntries(findings.map((f) => [f.clauseId, f]));
    const csv = reviewCsv({ clauses, findings: map, reviews: { c9: { disposition: "negotiate", note: "=1+1", wording: "" } }, rules: SAMPLE_PLAYBOOK, reviewer: "-cmd", method: "Rule-based", signedAt: "2026-12-01 10:00 UTC", contract: "x" });
    expect(csv.trim().split("\r\n")).toHaveLength(14);
    expect(csv).toContain(`"'=1+1"`); expect(csv).toContain(`"'-cmd"`); expect(csv).toContain("Not legal advice");
    expect(auditCsv([{ id: 1, at: "t", actor: "a", type: "x", detail: "=d", contract: "" }])).toContain(`"'=d"`);
  });
});
