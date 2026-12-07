// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import { headerAction } from "./header-actions";
import { readFile } from "node:fs/promises";

const sections = Array.from({ length: 80 }, (_, n) => `## Step **${String(n + 1).padStart(2, "0")}**\r\n\r\nWrite the procedure here.\r\n`);
const original = "\ufeff# Project\r\n\r\n" + sections.join("\r\n") + "\r\n## Duplicate\r\n\r\nFirst duplicate.\r\n\r\n## Duplicate\r\n\r\nSecond duplicate.\r\n\r\n```md\r\n# Not a heading\r\n```\r\n";

test("outline navigates a long document in both modes, updates after editing and preserves raw downloads/history", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "outline.md", mimeType: "text/markdown", buffer: Buffer.from(original) });
  await page.getByRole("button", { name: "Outline", exact: true }).click();
  const outline = page.getByRole("navigation", { name: "Document outline" });
  await expect(outline.getByRole("button")).toHaveCount(83);
  await expect(outline.getByRole("button", { name: "Not a heading", exact: true })).toHaveCount(0);
  for (const mode of ["Visual", "Markdown"]) {
    await page.getByRole("button", { name: mode, exact: true }).click();
    await outline.getByRole("button", { name: "Step 80", exact: true }).click();
    await expect(page.getByRole("textbox", { name: mode === "Visual" ? "Document" : "Markdown source", exact: true })).toBeFocused();
    await expect(page.locator('.cm-line').filter({ hasText: "Step" }).filter({ hasText: "80" })).toBeInViewport();
    await expect(outline.locator('[aria-current="location"]')).toHaveText("Step 80");
    await outline.getByRole("button", { name: "Duplicate", exact: true }).last().click();
    await expect(page.getByText("Second duplicate.", { exact: true })).toBeInViewport();
    await expect(page.getByRole("status")).toHaveText("No edits");
  }
  await outline.getByRole("button", { name: "Step 80", exact: true }).click();
  await page.keyboard.insertText("Reviewed ");
  await expect(outline.getByRole("button", { name: "Reviewed Step 80", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(outline.getByRole("button", { name: "Step 80", exact: true })).toBeVisible();
  const waiting = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  const download = await waiting;
  expect(await readFile((await download.path())!)).toEqual(Buffer.from(original));
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(outline.getByRole("button", { name: "Reviewed Step 80", exact: true })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`sidebar presentation persists and fits the minimum window in ${colorScheme} appearance`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 760, height: 568 });
    await page.goto("/");
    await page.getByRole("button", { name: "Outline", exact: true }).click();
    const outline = page.getByRole("navigation", { name: "Document outline" });
    for (const button of await page.locator(".sidebar-switch button").all()) {
      await expect(button).toBeInViewport({ ratio: 1 });
    }
    const sidebar = (await page.getByRole("complementary", { name: "Workspace" }).boundingBox())!;
    const panel = (await page.locator("#sidebar-content").boundingBox())!;
    expect(panel.x).toBeGreaterThanOrEqual(sidebar.x);
    expect(panel.x + panel.width).toBeLessThanOrEqual(sidebar.x + sidebar.width);
    await page.keyboard.press("ControlOrMeta+Alt+o");
    await expect(outline).toBeHidden();
    await page.reload();
    await expect(page.getByRole("button", { name: "Show sidebar panel" })).toHaveAttribute("aria-expanded", "false");
    await page.keyboard.press("ControlOrMeta+Alt+o");
    const first = outline.getByRole("button").first();
    await expect(first).toBeFocused();
    await page.keyboard.press("ArrowDown");
    const second = outline.getByRole("button").nth(1);
    await expect(second).toBeFocused();
    await expect(second).toHaveCSS("outline-width", "2px");
    await page.keyboard.press("Enter");
    await expect(page.getByRole("textbox", { name: "Document", exact: true })).toBeFocused();
    await page.getByRole("button", { name: "Recent", exact: true }).click();
    await expect(outline).toBeHidden();
    await expect(page.getByRole("region", { name: "Recent files", exact: true })).toBeVisible();
    await expect(page.getByRole("status")).toHaveText("No edits");
  });
}
