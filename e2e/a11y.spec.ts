import { test, expect, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { open, signIn } from "./helpers";

const axeSrc = readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");

async function audit(page: Page, label: string) {
  await page.waitForTimeout(1500); // entrance animations (opacity) must finish, or axe reads mid-fade colours
  await page.evaluate(axeSrc);
  const res = await page.evaluate(async () => {
    // @ts-expect-error axe injected
    const r = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"] });
    return r.violations.map((v: { id: string; nodes: { target: unknown[] }[] }) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);
  });
  expect.soft(res, `axe ${label}`).toEqual([]);
  const small = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("button,select,input:not([type=hidden]):not([type=checkbox]):not([type=radio]),a[href],summary,textarea")]
    .filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && getComputedStyle(e).visibility !== "hidden" && !e.closest(".sr-only") && !e.classList.contains("sr-only") && (r.height < 43.5 || r.width < 43.5); })
    .map((e) => `${e.tagName} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 30)}" ${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)}`));
  expect.soft(small, `touch targets ${label}`).toEqual([]);
  expect.soft(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), `no sideways scroll ${label}`).toBe(true);
}

const PAGES = ["/", "/signin/", "/app/", "/app/contracts/", "/app/new/", "/app/contract/?id=c-msa", "/app/contract/?id=c-msa&tab=text", "/app/contract/?id=c-msa&tab=signoff",
  "/app/contract/?id=c-nda&tab=signoff", "/app/contract/?id=c-nda&tab=history", "/app/contract/?id=c-consult", "/app/queue/", "/app/playbook/", "/app/analytics/", "/app/activity/", "/app/team/", "/app/integrations/", "/app/billing/", "/app/settings/", "/share/"];

for (const scheme of ["light", "dark"] as const)
  for (const width of [360, 1280]) {
    test(`axe, 44px targets, no sideways scroll: ${scheme} ${width}px`, async ({ page, browserName }) => {
      test.setTimeout(280_000);
      test.skip(browserName !== "chromium", "axe-core crashes the Firefox page on this host; audited in Chromium");
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await signIn(page);
      for (const url of PAGES) {
        await page.goto(url);
        await expect(page.locator("h1:visible, h2:visible").first()).toBeVisible();
        await audit(page, url);
      }
      await page.goto("/app/playbook/");
      await page.getByRole("button", { name: "Add rule" }).click();
      await audit(page, "rule form");
      await page.keyboard.press("Control+k");
      await expect(page.getByRole("dialog")).toBeVisible();
      await audit(page, "palette");
      await page.keyboard.press("Escape");
      await open(page, "c-nda", "signoff");
      await page.getByRole("button", { name: "Share link" }).click();
      await page.goto((await page.getByTestId("share-link").innerText()).trim());
      await expect(page.getByRole("heading", { name: "Clauses" })).toBeVisible();
      await audit(page, "shared page");
    });
  }
