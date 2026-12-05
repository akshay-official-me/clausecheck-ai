import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { open, problems, saved, signIn } from "./helpers";

test("sample contract: review, decide, sign off, export, share", async ({ page }) => {
  const bad = problems(page);
  await signIn(page);
  await page.goto("/app/new/");
  await page.getByRole("button", { name: "Fill in the sample" }).click();
  await page.getByRole("button", { name: "Review against playbook" }).click();
  await expect(page).toHaveURL(/\/app\/contract\/\?id=c-/);
  const url = page.url();
  await expect(page.locator("mark.q:visible").first()).toBeVisible();
  // No export before sign-off.
  await page.getByRole("link", { name: /^Sign-off/ }).click();
  await expect(page.getByRole("button", { name: "Review CSV" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Sign off as/ })).toBeDisabled();
  // Decide every flagged clause.
  await page.getByRole("link", { name: /^Clauses/ }).click();
  await page.getByRole("button", { name: "Needs decision", exact: true }).click();
  const choose = page.getByRole("button", { name: "Negotiate with fallback", pressed: false });
  const onward = page.getByRole("button", { name: "Next undecided" });
  await expect(choose).toBeVisible();
  await page.getByRole("button", { name: "All", exact: true }).click();
  for (let n = 0; n < 30; n++) {
    await choose.click();
    if (!(await onward.count())) break;
    await onward.click();
  }
  await expect(page.getByText("Nothing else needs a decision.")).toBeVisible();
  await page.getByRole("link", { name: /^Sign-off/ }).click();
  await page.getByRole("checkbox", { name: /I read every flagged clause/ }).check();
  await page.getByRole("button", { name: /^Sign off as/ }).click();
  await expect(page.getByText("Signed off", { exact: true }).first()).toBeVisible();
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Review CSV" }).click()]);
  expect(readFileSync(await dl.path(), "utf8")).toContain("proposed_wording");
  expect((await saved(page)).audit.at(-1).type).toBe("exported");
  await page.getByRole("button", { name: "Share link" }).click();
  const link = (await page.getByTestId("share-link").innerText()).trim();
  await page.reload();
  await expect(page.getByRole("button", { name: "Review CSV" })).toBeVisible();
  await page.goto(link);
  await expect(page.getByRole("heading", { name: "Clauses" })).toBeVisible();
  // Changing a note afterwards withdraws the sign-off.
  await page.goto(url);
  await page.getByText("Add a note or your own wording").click();
  await page.getByRole("textbox", { name: /Reviewer note/ }).first().fill("Checked with finance.");
  await page.getByRole("link", { name: /^Sign-off/ }).click();
  await expect(page.getByRole("button", { name: "Review CSV" })).toHaveCount(0);
  expect(bad).toEqual([]);
});

test("search, filter, bulk archive with undo, and palette", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/contracts/");
  await page.getByRole("searchbox", { name: "Search" }).fill("zzzz-nothing");
  await expect(page.getByRole("heading", { name: "No contracts match" })).toBeVisible();
  await page.getByRole("button", { name: "Clear filters" }).click();
  await page.getByRole("checkbox", { name: "Select all shown" }).check();
  await page.getByRole("button", { name: "Archive", exact: true }).click();
  await expect(page.getByRole("heading", { name: "No contracts match" })).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText(/^4 of 5 contracts/)).toBeVisible();
  await page.keyboard.press("Control+k");
  await expect(page.getByRole("dialog")).toBeVisible();
});

test("a viewer cannot decide, edit or sign", async ({ page }) => {
  await signIn(page, "Chris Vale");
  await open(page, "c-msa");
  await expect(page.getByRole("button", { name: "Accept as is" }).first()).toBeDisabled();
  await page.goto("/app/new/");
  await expect(page.getByRole("textbox", { name: /Contract text/ })).toBeDisabled();
});

test("clause decisions persist across reload", async ({ page }) => {
  await signIn(page);
  await open(page, "c-msa");
  const first = page.getByRole("button", { name: "Escalate to counsel", pressed: false }).first();
  await first.click();
  const before = (await saved(page)).contracts["c-msa"].reviews;
  await page.reload();
  await expect(page.locator("h1:visible")).toBeVisible();
  expect((await saved(page)).contracts["c-msa"].reviews).toEqual(before);
});
