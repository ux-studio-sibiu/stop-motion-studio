import { expect, test } from "@playwright/test";

// The design system page (Part 8b): a utility page, so one check only (the user's call): it renders
// every section without errors. What the specimens look like is checked by eye.

test("the design system page shows every section, with no errors @smoke", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto("/design");
  for (const name of ["Tokens", "Cardboard", "Controls", "Side panel", "Objects", "Stage", "Timeline", "Bars and menus", "Projects", "Cardboard letters"]) {
    await expect(page.getByRole("region", { name, exact: true })).toBeVisible();
  }
  const sections = page.getByRole("navigation", { name: "Sections" });
  await sections.getByRole("link", { name: "Stage" }).click();
  await expect(page.getByRole("region")).toHaveCount(1);
  await sections.getByRole("button", { name: "Clear" }).click();
  await expect(page.getByRole("region", { name: "Tokens", exact: true })).toBeVisible();
  await expect(page.getByRole("tab", { name: "Picture" })).toHaveAttribute("aria-selected", "true");   // the real side panel
  expect(errors).toEqual([]);
});
