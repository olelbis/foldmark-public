// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";

// Use real keyboard events against production assets, including WebView-style mode changes.
test("heading shortcuts work in both modes and preserve undo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Alpha");
  await source.press("ControlOrMeta+2");
  await expect(source).toHaveText("## Alpha");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("ControlOrMeta+3");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("### Alpha");
  await source.press("ControlOrMeta+0");
  await expect(source).toHaveText("Alpha");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("### Alpha");
});

test("quote and list shortcuts use the same conversion as toolbar controls", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Alpha\nNeighbor");
  await source.press("ControlOrMeta+Home");
  await source.press("ControlOrMeta+Shift+U");
  await expect(source.locator(".cm-line")).toHaveText(["- Alpha", "Neighbor"]);
  await source.press("ControlOrMeta+Shift+O");
  await expect(source.locator(".cm-line")).toHaveText(["1. Alpha", "Neighbor"]);
  await source.press("ControlOrMeta+Shift+T");
  await expect(source.locator(".cm-line")).toHaveText(["1. [ ] Alpha", "Neighbor"]);
  await source.press("ControlOrMeta+Shift+B");
  await expect(source.locator(".cm-line")).toHaveText(["> 1. [ ] Alpha", "", "Neighbor"]);
});
