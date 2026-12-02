import { test, expect, type Page } from "@playwright/test";
import { saved, signIn } from "./helpers";

// The provider is mocked: no real key and no real model is involved.
const TEXT = "1. Fees\nFees are payable within thirty days of invoice.\n\n2. Liability\nThe Supplier excludes all liability for loss of data.";
const REPLY = JSON.stringify({ items: [
  { clauseId: "c1", ruleId: "liab", rating: "medium", quote: "Fees are payable within thirty days of invoice.", why: "Check the payment window." },
  { clauseId: "c2", ruleId: "liab", rating: "high", quote: "The Supplier may delete data whenever it likes.", why: "Invented quote." },
] });
const sse = (s: string) => [s.slice(0, 60), s.slice(60)].map((p) => `data: ${JSON.stringify({ choices: [{ delta: { content: p } }] })}\n\n`).join("") + "data: [DONE]\n\n";

async function compose(page: Page) {
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByRole("radio", { name: "Use my own key" }).click();
  await page.getByLabel("API key", { exact: true }).fill("sk-test-NOT-REAL");
  await page.getByRole("textbox", { name: /Contract title/ }).fill("Mocked model review");
  await page.getByRole("textbox", { name: /Contract text/ }).fill(TEXT);
}

test("own key: streamed answer is used, an invented quote is discarded", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ status: 200, contentType: "text/event-stream", headers: { "access-control-allow-origin": "*" }, body: sse(REPLY) }));
  await compose(page);
  await page.getByRole("button", { name: "Review against playbook" }).click();
  await expect(page).toHaveURL(/\/app\/contract\/\?id=c-/);
  await expect(page.locator("mark.q:visible")).toHaveText(/Fees are payable within thirty days/);
  await expect(page.getByText("Unverified", { exact: true }).first()).toBeVisible();
  await expect(page.getByText("may delete data whenever")).toHaveCount(0);
  expect(JSON.stringify(await saved(page))).not.toContain("NOT-REAL");
});

test("own key: a refused call keeps the text and offers retry or the rule matcher", async ({ page }) => {
  await page.route("https://api.openai.com/**", (r) => r.fulfill({ status: 401, headers: { "access-control-allow-origin": "*" }, body: "{}" }));
  await compose(page);
  await page.getByRole("button", { name: "Review against playbook" }).click();
  await expect(page.getByText("The review did not run")).toBeVisible();
  await expect(page.getByRole("textbox", { name: /Contract text/ })).toHaveValue(TEXT);
  await page.getByRole("button", { name: "Use the rule matcher instead" }).click();
  await expect(page).toHaveURL(/\/app\/contract\/\?id=c-/);
});

test("edit and re-run asks before dropping decisions", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/contract/?id=c-dpa&tab=text");
  const before = (await saved(page)).contracts["c-dpa"].reviews;
  await page.getByRole("textbox", { name: /Contract text/ }).fill("1. Other\nA completely different clause about parking spaces.");
  await page.getByRole("button", { name: "Run the review again" }).last().click();
  await expect(page.getByRole("dialog")).toContainText("Replace the review?");
  await page.getByRole("button", { name: "Keep my current review" }).click();
  expect((await saved(page)).contracts["c-dpa"].reviews).toEqual(before);
});
