// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";

test("find navigates and replace all stays one undo step across Visual and Markdown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("# Café\n\n**bold** and bold.\n\n> bold idea.");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Find and replace", exact: true }).click();
  await page.getByRole("textbox", { name: "Find text" }).fill("BOLD");
  await expect(page.locator("[data-search-status]")).toHaveText("1 of 3");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toHaveText("2 of 3");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toHaveText("1 of 3");
  await page.getByRole("textbox", { name: "Replace with" }).fill("clear");
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toContainText("Replaced 1 · 1 of 2");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["# Café", "", "**clear** and bold.", "", "> bold idea."]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Replace all", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["# Café", "", "**clear** and clear.", "", "> clear idea."]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["# Café", "", "**bold** and bold.", "", "> bold idea."]);
});

test("finding and replacing a read-only table result stays Visual", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("| Name |\n| --- |\n| Value |");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".fm-table-panel")).toBeVisible();
  await page.getByRole("button", { name: "Find and replace", exact: true }).click();
  await page.getByRole("textbox", { name: "Find text" }).fill("Value");
  await expect(page.getByRole("button", { name: "Visual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-search-status]")).toContainText("Table preview");
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Visual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(page.getByRole("button", { name: "Visual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("textbox", { name: "Replace with" }).fill("Result");
  await page.getByRole("button", { name: "Replace", exact: true }).click();
  await expect(page.getByRole("button", { name: "Visual", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("[data-search-status]")).toContainText("Replaced 1");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line").last()).toHaveText("| Result |");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line").last()).toHaveText("| Value |");
});

test("Visual search excludes hidden link URLs and Replace all keeps destinations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("[site](https://example.com) example");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Find and replace", exact: true }).click();
  await page.getByRole("textbox", { name: "Find text" }).fill("example");
  await expect(page.locator("[data-search-status]")).toContainText("1 of 1");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toContainText("of 2");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toContainText("1 of 1");
  await page.getByRole("textbox", { name: "Replace with" }).fill("sample");
  await page.getByRole("button", { name: "Replace all", exact: true }).click();
  await expect(page.locator("[data-search-status]")).toContainText("Replaced 1");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("[site](https://example.com) sample");
  await expect(page.locator("[data-search-status]")).toContainText("1 of 1");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("[site](https://example.com) example");
  await expect(page.locator("[data-search-status]")).toContainText("of 2");
});
