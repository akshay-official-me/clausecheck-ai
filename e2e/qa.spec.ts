// QA findings on a7a6912, driven through the screens.
import { test, expect } from "@playwright/test";
import { KEY, open, saved, signIn } from "./helpers";

test("undoing a rating change does not leave the decision made for the other rating", async ({ page }) => {
  await signIn(page);
  await open(page, "c-msa");
  const card = page.locator("article#c2");
  await card.getByLabel("Your rating").selectOption("medium");
  await card.getByLabel(/Reviewer note/).fill("Only medium: short engagement.");
  await card.getByRole("button", { name: "Accept as is" }).click();
  // The oldest toast belongs to the rating change.
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(card.getByLabel("Your rating")).toHaveValue("high");
  await expect(card.getByRole("button", { name: "Accept as is" })).toHaveAttribute("aria-pressed", "false");
});

test("a damaged signed contract does not show or print as signed", async ({ page }) => {
  await signIn(page);
  await page.evaluate((k) => { const s = JSON.parse(localStorage.getItem(k)!); s.contracts["c-nda"].findings.c1.quote = "not in the text"; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
  await open(page, "c-nda", "signoff");
  await expect(page.getByText(/Signed off by Sam Oduya/)).toHaveCount(0);
});

test("a note section stays open while its text is deleted", async ({ page }) => {
  await signIn(page);
  await open(page, "c-msa");
  const card = page.locator("article").first();
  await card.getByText("Add a note or your own wording").click();
  const note = card.getByLabel(/Reviewer note/);
  await note.pressSequentially("ab");
  await note.press("Backspace");
  await note.press("Backspace");
  await expect(note).toBeVisible();
  await expect(note).toBeFocused();
});

test("a settings edit survives browser Back", async ({ page }) => {
  await signIn(page);
  await page.getByRole("button", { name: "More" }).click();
  await page.getByRole("link", { name: "Settings" }).first().click();
  await page.getByLabel("Your organization").fill("Back Button Ltd");
  await page.goBack();
  await expect.poll(async () => (await saved(page)).settings.party).toBe("Back Button Ltd");
});
