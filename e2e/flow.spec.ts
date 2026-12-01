import { test, expect, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => { await page.goto("/"); await page.evaluate(() => localStorage.clear()); await page.reload(); });

const review = async (page: Page) => { await page.getByRole("button", { name: "Review the sample contract" }).first().click(); await expect(page.getByRole("article").first()).toBeVisible(); };
const decideAll = async (page: Page) => {
  const flagged = page.locator('article[data-r="high"], article[data-r="medium"]');
  for (const a of await flagged.all()) {
    await a.getByRole("button", { name: /^Negotiate/ }).click();
  }
};

test("onboarding: the sample reviews 13 clauses in one click, labelled as a rule-based demo", async ({ page }) => {
  await expect(page.getByRole("heading", { name: /Every risky clause/ })).toBeVisible();
  await expect(page.getByText("No review yet")).toBeVisible();
  await expect(page.getByRole("note")).toContainText("Not legal advice");
  await review(page);
  await expect(page.getByRole("article")).toHaveCount(13);
  await expect(page.locator(".eyebrow", { hasText: "Rule-based playbook matcher (demo, not an AI model)" })).toBeVisible();
  await expect(page.locator('article[data-r="high"]')).toHaveCount(5);
});

test("a flag shows the exact contract quote, why it matters and a suggested fallback", async ({ page }) => {
  await review(page);
  const a = page.getByRole("article").filter({ hasText: "Limitation of Liability" });
  await expect(a.locator("mark.q")).toHaveText(/fees paid by Customer in the three \(3\) months preceding the claim/);
  await expect(a).toContainText("Suggested fallback");
  await expect(a).toContainText("two times the annual Fees");
});

test("sign-off gate blocks export until every flagged clause is decided, then exports a safe CSV and audit log", async ({ page }) => {
  await review(page);
  await expect(page.getByRole("button", { name: /Download review CSV/ })).toBeDisabled();
  await expect(page.getByText(/9 flagged clauses still need a decision/)).toBeVisible();
  await decideAll(page);
  await expect(page.getByText(/Enter your name as the reviewer/)).toBeVisible();
  await page.getByLabel("Reviewer name").fill("=cmd|' /C calc'!A0");
  await page.getByLabel(/I have read every flagged clause/).check();
  await expect(page.getByText("Ready to export.")).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: /Download review CSV/ }).click()]);
  const csv = await (await import("node:fs/promises")).readFile((await dl.path())!, "utf8");
  expect(csv.trim().split("\r\n")).toHaveLength(14);
  expect(csv).toContain(`"'=cmd|' /C calc'!A0"`);
  expect(csv).toContain("Not legal advice");
  await expect(page.getByText("Signed off").first()).toBeVisible();
  await expect(page.getByRole("region", { name: "Audit log entries" })).toContainText("Signed off");
});

test("accepting a high-risk clause needs a reason; changing a rating needs a note", async ({ page }) => {
  await review(page);
  await decideAll(page);
  const liab = page.getByRole("article").filter({ hasText: "Limitation of Liability" });
  await liab.getByRole("button", { name: /^Accept as is/ }).click();
  await page.getByLabel("Reviewer name").fill("A. Reviewer");
  await page.getByLabel(/I have read every flagged clause/).check();
  await expect(page.getByText(/accepted without a written reason/)).toBeVisible();
  await liab.getByLabel(/Reviewer note/).fill("Cap agreed with the vendor in the Order Form.");
  await expect(page.getByText(/Tick the confirmation/)).toBeVisible();
  await page.getByLabel(/I have read every flagged clause/).check();
  await expect(page.getByText("Ready to export.")).toBeVisible();
  await liab.getByLabel("Your rating").selectOption("medium");
  await liab.getByLabel(/Reviewer note/).fill("");
  await expect(page.getByText(/changed rating/)).toBeVisible();
  await expect(page.getByRole("region", { name: "Audit log entries" })).toContainText("Rating changed");
});

test("editing the playbook marks the review stale and re-running applies it", async ({ page }) => {
  await review(page);
  await page.locator("summary", { hasText: "Limitation of liability" }).click();
  await page.locator("#phigh-liab").fill("");
  await page.locator("#pmedium-liab").fill("");
  await page.locator("#pok-liab").fill("three (3) months");
  await expect(page.getByText(/changed after this review/)).toBeVisible();
  await expect(page.getByText(/The contract or playbook changed since the last review/)).toBeVisible();
  await page.getByRole("button", { name: "Run the review again" }).first().click();
  await expect(page.getByRole("article").filter({ hasText: "Limitation of Liability" })).toHaveAttribute("data-r", "low");
});

test("invalid contract text shows a clear error and keeps the text", async ({ page }) => {
  await page.locator("#contract").fill("no numbers here");
  await page.getByRole("button", { name: "Review the sample contract" }).first().click();
  await expect(page.locator("[role=alert]", { hasText: /./ })).toContainText("No clauses found");
  await expect(page.locator("#contract")).toHaveValue("no numbers here");
});

test("pasted markup is shown as text, never run", async ({ page }) => {
  await page.locator("#contract").fill('1. Term and Renewal\nThis will automatically renew <img src=x onerror="window.__x=1"> unless notice is given at least ninety (90) days before.');
  await page.getByRole("button", { name: "Review the sample contract" }).first().click();
  await expect(page.getByRole("article")).toHaveCount(1);
  expect(await page.evaluate(() => (window as unknown as { __x?: number }).__x)).toBeUndefined();
  await expect(page.getByRole("article")).toContainText("<img src=x");
});

test("BYOK needs a key before running and the key is never stored", async ({ page }) => {
  await page.getByRole("radio", { name: /own key/i }).click();
  await page.getByRole("button", { name: "Review the sample contract" }).first().click();
  await expect(page.locator("[role=alert]", { hasText: /./ })).toContainText("Paste your API key");
  await page.locator("#key").fill("sk-test-not-real-123");
  const stored = await page.evaluate(() => JSON.stringify({ l: { ...localStorage }, s: { ...sessionStorage }, c: document.cookie }));
  expect(stored).not.toContain("sk-test-not-real-123");
});

test("live mode: an invented quote scores 0 and goes to the reviewer (mocked provider)", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ json: { choices: [{ message: { content: JSON.stringify({ items: [{ clauseId: "c9", ruleId: "liab", rating: "high", quote: "Vendor has unlimited liability for everything.", why: "x" }, { clauseId: "c10", ruleId: "termination", rating: "high", quote: "Vendor may also terminate for convenience on thirty (30) days' notice.", why: "Vendor-only exit." }] }) } }] } }));
  await page.getByRole("radio", { name: /own key/i }).click();
  await page.locator("#key").fill("sk-test-not-real-123");
  await page.getByRole("button", { name: "Review the sample contract" }).first().click();
  await expect(page.getByRole("article").first()).toBeVisible();
  await expect(page.getByRole("article").filter({ hasText: "Limitation of Liability" })).toContainText("Quote not verified");
  await expect(page.getByRole("article").filter({ hasText: "Limitation of Liability" }).locator("mark.q")).toHaveCount(0);
  await expect(page.getByRole("article").filter({ hasText: "10. " }).or(page.getByRole("article").filter({ hasText: "Termination" })).first().locator("mark.q")).toContainText("Vendor may also terminate for convenience");
});

test.describe("theme survives hydration", () => {
  test("saved dark choice persists after reload, no hydration error", async ({ page }) => {
    const errs: string[] = []; page.on("pageerror", (e) => errs.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });
    await page.evaluate(() => localStorage.setItem("theme", "dark"));
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
    expect(errs.filter((e) => /418|hydrat/i.test(e))).toEqual([]);
  });
  test("OS dark preference applies on load", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await expect(page.locator("html")).toHaveClass(/dark/);
  });
});
