import { test, expect } from "@playwright/test";
import { KEY, open, problems, saved, signIn } from "./helpers";

test("many fresh loads of the landing page: no hydration error", async ({ browser, baseURL }) => {
  test.setTimeout(180_000);
  for (let i = 0; i < 20; i++) {
    const ctx = await browser.newContext({ baseURL, colorScheme: i % 2 ? "dark" : "light" });
    const page = await ctx.newPage();
    const bad = problems(page);
    await page.goto("/", { waitUntil: "load" });
    await page.waitForTimeout(250);
    expect(bad, `load ${i}`).toEqual([]);
    await ctx.close();
  }
});

const PAGES = ["/app/", "/app/contracts/", "/app/contract/?id=c-msa", "/app/contract/?id=c-nda&tab=signoff", "/app/queue/", "/app/playbook/", "/app/analytics/", "/app/activity/", "/app/team/", "/app/settings/", "/app/billing/", "/app/new/"];
const JUNK: [string, unknown][] = [["number", 7e99], ["text", "x"], ["null", null], ["object", {}], ["list", [1, null]]];

for (const [name, junk] of JUNK)
  test(`damaged saved data (every field set to ${name}) never shows an error screen`, async ({ page }) => {
    test.setTimeout(180_000);
    await signIn(page);
    const bad = problems(page);
    const good = await saved(page);
    // Replace every leaf, then every list and record one level down.
    const wreck = (v: unknown, depth: number): unknown => depth > 4 ? junk : Array.isArray(v) ? v.map((x) => wreck(x, depth + 1))
      : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "v" || k === "me" || k === "id" ? x : wreck(x, depth + 1)])) : junk;
    const variants = [wreck(good, 0), { ...good, contracts: junk }, { ...good, order: junk, audit: junk, notices: junk }, { ...good, rules: junk, members: junk, settings: junk },
      { ...good, contracts: { ...good.contracts, "c-msa": { ...good.contracts["c-msa"], date: junk, findings: junk, reviews: junk, ranAt: junk, ran: junk } } }];
    for (const [i, state] of variants.entries()) {
      await page.evaluate(([k, v]) => localStorage.setItem(k, v), [KEY, JSON.stringify(state)]);
      for (const url of i ? PAGES.slice(0, 4) : PAGES) {
        await page.goto(url);
        await expect(page.locator("h1:visible, h2:visible").first(), `variant ${i} ${url}`).toBeVisible();
        await expect(page.getByText(/could not be shown|Something went wrong/i), `variant ${i} ${url}`).toHaveCount(0);
      }
    }
    expect(bad).toEqual([]);
  });

test("hand-written text is kept across pages and reloads, and over-long text is refused whole", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/new/");
  const box = page.getByRole("textbox", { name: /Contract text/ });
  await box.fill("1. Term\nMy own words that must not be lost.");
  await page.getByRole("button", { name: "Fill in the sample" }).click();
  await expect(page.getByRole("dialog")).toContainText("Replace what you typed?");
  await page.getByRole("button", { name: "Cancel" }).click();
  await page.goto("/app/queue/");
  await page.goto("/app/new/");
  await expect(box).toHaveValue(/My own words/);
  await box.fill("x".repeat(40_001));
  await expect(page.getByRole("alert").filter({ hasText: /40,000/ })).toBeVisible();
  await expect(box).toHaveValue(/My own words/);
  await page.goto("/app/playbook/");
  await page.getByRole("button", { name: "Add rule" }).click();
  await page.getByRole("textbox", { name: "Topic" }).fill("Half written rule");
  await page.getByRole("link", { name: "Overview" }).first().click();
  await page.getByRole("link", { name: "Playbook" }).first().click();
  await expect(page.getByRole("textbox", { name: "Topic" })).toHaveValue("Half written rule");
});

test("reset asks first", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/settings/");
  await page.getByRole("button", { name: "Reset demo data" }).click();
  await expect(page.getByRole("dialog")).toContainText("cannot be undone");
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect((await saved(page)).me).toBeTruthy();
});

test("AI key is forgotten on provider switch and sign-out, and never saved", async ({ page }) => {
  await signIn(page);
  await page.goto("/app/settings/");
  await page.getByRole("radio", { name: "Use my own key" }).click();
  const key = page.getByLabel("API key", { exact: true });
  await key.fill("sk-test-NOT-REAL-123");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toContain("NOT-REAL");
  await page.getByLabel("Provider").selectOption("anthropic");
  await expect(key).toHaveValue("");
  await key.fill("sk-test-NOT-REAL-456");
  await page.getByRole("button", { name: /Account|Helen/ }).first().click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await page.getByRole("button", { name: "Open the one-click demo account" }).click();
  await page.getByRole("link", { name: "Settings" }).first().click();
  await expect(page.getByRole("radiogroup", { name: "AI mode" })).toBeVisible();
  if (await key.count()) await expect(key).toHaveValue("");
});

test("print from dark theme: whole report, dark ink on white, nothing clipped", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await signIn(page);
  await open(page, "c-nda", "signoff");
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  const report = page.getByTestId("print-report");
  await expect(report).toBeVisible();
  await expect(report).toContainText("Signed off by");
  const look = await report.evaluate((el) => {
    const lum = (c: string) => { const m = c.match(/[\d.]+/g)!.map(Number); return (m[0] + m[1] + m[2]) / 3; };
    const clipped = [el, ...el.querySelectorAll<HTMLElement>("*")].some((x) => { const s = getComputedStyle(x as HTMLElement); return s.overflow !== "visible" && (x as HTMLElement).scrollHeight > (x as HTMLElement).clientHeight + 1; });
    return { ink: lum(getComputedStyle(el.querySelector("h1")!).color), paper: getComputedStyle(document.body).backgroundColor, clipped, buttons: [...document.querySelectorAll("button")].filter((b) => b.getBoundingClientRect().height > 0).length };
  });
  expect(look.ink).toBeLessThan(90);
  expect(look.paper).toMatch(/255, 255, 255|rgba\(0, 0, 0, 0\)/);
  expect(look.clipped).toBe(false);
  expect(look.buttons).toBe(0);
  await open(page, "c-msa", "signoff");
  await expect(page.getByTestId("print-report")).toContainText("not signed off");
});

test("a hidden dialog is never left in the way", async ({ page }) => {
  await signIn(page);
  await open(page, "c-msa");
  await expect(page.locator("dialog[open]")).toHaveCount(0);
  const shown = await page.locator("dialog").evaluateAll((ds) => ds.filter((d) => d.getBoundingClientRect().height > 0).length);
  expect(shown).toBe(0);
});
