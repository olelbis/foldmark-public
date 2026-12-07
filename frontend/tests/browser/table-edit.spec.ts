// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import { headerAction } from "./header-actions";
import { readFile } from "node:fs/promises";

const original = "\ufeff# Service checklist\r\n\r\n| Service | Status |\r\n| :---- | ---: |\r\n| API | **Ready** |\r\n| Queue |  |\r\n\r\nAfter the table.\r\n";

/** Read the actual downloaded bytes, including BOM and line endings. */
async function download(page: import("@playwright/test").Page): Promise<Buffer> {
  const pending = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  const file = await pending; return readFile((await file.path())!);
}

test("Visual cell editing preserves exact source, one-step history and formatted previews", async ({ page }) => {
  await page.goto("/");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "table.md", mimeType: "text/markdown", buffer: Buffer.from(original) });
  const cell = page.getByRole("button", { name: "Edit table row 3, column 2", exact: true });
  await cell.click();
  await expect(page.getByLabel("Cell content", { exact: true })).toBeFocused();
  await page.getByLabel("Cell content", { exact: true }).fill("日本 **ready** | checked");
  await page.getByLabel("Column alignment", { exact: true }).selectOption("center");
  await page.getByRole("button", { name: "Apply cell", exact: true }).click();
  await expect(cell).toBeFocused();
  await expect(cell.locator("strong")).toHaveText("ready");
  await expect(cell).toContainText("| checked");
  await expect(page.locator(".fm-table-panel th").nth(1)).toHaveCSS("text-align", "center");
  const expected = original.replace("---: |", ":---: |").replace("| Queue |  |", "| Queue |  日本 **ready** \\| checked|");
  await cell.focus();
  await page.keyboard.press("ControlOrMeta+z");
  expect(await download(page)).toEqual(Buffer.from(original));
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await download(page)).toEqual(Buffer.from(expected));
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "Markdown source", exact: true })).toContainText("日本 **ready** \\| checked");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await download(page)).toEqual(Buffer.from(original));
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await download(page)).toEqual(Buffer.from(expected));
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`cell form is usable with keyboard at minimum window in ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 760, height: 600 }); await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "table.md", mimeType: "text/markdown", buffer: Buffer.from(original) });
    const cell = page.getByRole("button", { name: "Edit table row 2, column 2", exact: true });
    await cell.focus(); await page.keyboard.press("Enter");
    const form = page.getByRole("form", { name: "Edit table cell", exact: true });
    await expect(form).toBeInViewport(); await expect(form.getByRole("button", { name: "Apply cell" })).toBeInViewport();
    await page.getByLabel("Cell content", { exact: true }).fill("Cancel this"); await page.keyboard.press("Escape");
    await expect(form).toBeHidden(); await expect(cell).toBeFocused();
    await page.keyboard.press("Enter");
    await page.getByLabel("Cell content", { exact: true }).fill("**Updated**");
    await page.keyboard.press("Tab"); await expect(page.getByLabel("Column alignment", { exact: true })).toBeFocused();
    await page.getByLabel("Column alignment", { exact: true }).selectOption("left");
    await page.getByRole("button", { name: "Apply cell", exact: true }).click();
    await expect(cell.locator("strong")).toHaveText("Updated");
    await expect(page.getByRole("button", { name: "Visual", exact: true })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await download(page)).toEqual(Buffer.from(original));
  });
}

test("a cell form stays visible for tables far down a document and reports multiline without editing", async ({ page }) => {
  await page.goto("/");
  const source = Array.from({ length: 40 }, (_, n) => `Paragraph ${n}\n\n`).join("") + "| A | B |\n| --- | --- |\n| x | y |\n\nAfter";
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "long.md", mimeType: "text/markdown", buffer: Buffer.from(source) });
  await page.getByRole("button", { name: "Go to end of document", exact: true }).click();
  await page.getByRole("button", { name: "Edit table row 2, column 1", exact: true }).click();
  const form = page.getByRole("form", { name: "Edit table cell", exact: true }); await expect(form).toBeInViewport();
  await page.getByLabel("Cell content", { exact: true }).fill("two\nlines"); await page.getByRole("button", { name: "Apply cell", exact: true }).click();
  await expect(form.getByRole("alert")).toContainText("one line");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("No edits");
  expect(await download(page)).toEqual(Buffer.from(source));
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`formats text in an initially empty cell using controls and safe preview in ${colorScheme}`, async ({ page }) => {
    await page.setViewportSize({ width: 760, height: 600 }); await page.emulateMedia({ colorScheme });
    await page.goto("/");
    await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "table.md", mimeType: "text/markdown", buffer: Buffer.from(original) });
    const cell = page.getByRole("button", { name: "Edit table row 3, column 2", exact: true }); await cell.click();
    const field = page.getByLabel("Cell content", { exact: true });
    const preview = page.getByRole("region", { name: "Cell preview", exact: true });
    await field.fill("Ready guide"); await field.press("Home");
    for (let n = 0; n < 5; n++) { await field.press("Shift+ArrowRight"); }
    await page.getByRole("button", { name: "Bold cell text", exact: true }).click();
    await expect(preview.locator("strong")).toHaveText("Ready");
    await expect(page.getByRole("status")).toHaveText("No edits");
    await page.getByRole("button", { name: "Undo cell edit", exact: true }).click();
    await expect(preview.locator("strong")).toHaveCount(0);
    await page.getByRole("button", { name: "Redo cell edit", exact: true }).click();
    await expect(preview.locator("strong")).toHaveText("Ready");
    await field.press("End");
    for (let n = 0; n < 5; n++) { await field.press("Shift+ArrowLeft"); }
    await page.getByRole("button", { name: "Italic cell text", exact: true }).click();
    await expect(preview.locator("em")).toHaveText("guide");
    await field.fill("Ready guide"); await field.press("End");
    for (let n = 0; n < 5; n++) { await field.press("Shift+ArrowLeft"); }
    const form = page.getByRole("form", { name: "Edit table cell", exact: true });
    await form.getByRole("button", { name: "Link", exact: true }).click();
    await form.getByLabel("Destination", { exact: true }).fill("javascript:alert(1)");
    await form.getByRole("button", { name: "Apply link", exact: true }).click();
    await expect(form.getByRole("alert")).toContainText("Only http");
    await form.getByLabel("Destination", { exact: true }).fill("https://example.com");
    await form.getByRole("button", { name: "Apply link", exact: true }).click();
    await expect(preview.locator(".fm-link")).toHaveText("guide");
    await expect(preview.locator("a")).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText("No edits");
    await form.getByRole("button", { name: "Apply cell", exact: true }).click();
    await expect(cell).toContainText("Ready guide");
    expect(await download(page)).toEqual(Buffer.from(original.replace("| Queue |  |", "| Queue |  Ready [guide](https://example.com)|")));
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await download(page)).toEqual(Buffer.from(original));
  });
}
