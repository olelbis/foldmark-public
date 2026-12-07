// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";

/** Exercise source-safe mixed-style deletion in the production browser build. */
test("reveal mode preserves quote and mixed styles across Backspace", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *re*\n> **mi**\n> da");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "da" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *re*", "> **m**da"]);
});
/** Confirm the active word reveals its syntax while another word stays clean. */
test("reveal mode shows delimiters only around the active construct", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill("Plain **bold** ending");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".fm-strong").click();
  await expect(visual).toContainText("**bold**");
  await visual.locator(".cm-line").click({ position: { x: 2, y: 8 } });
  await expect(visual).not.toContainText("**bold**");
});

test("sidebar jumps collapse the caret before the next styled-text click", async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 520 });
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill(Array.from({ length: 80 }, (_, index) => `Line ${index} with **bold** text`).join("\n"));
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".fm-strong").first().click();
  await page.getByRole("button", { name: "Go to end of document" }).click();
  await expect(visual).toBeFocused();
  await expect(visual.locator(".cm-line").last()).toBeInViewport();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  await visual.locator(".fm-strong").last().click();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
  await page.getByRole("button", { name: "Go to start of document" }).click();
  await expect(visual.locator(".cm-line").first()).toBeInViewport();
  expect(await page.evaluate(() => window.getSelection()?.toString())).toBe("");
});
