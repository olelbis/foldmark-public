// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import { headerAction } from "./header-actions";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

const fixture = resolve("../testdata/preservation/supported-constructs.md");

test("a supported-construct document survives mode switches, download and one local edit", async ({ page }) => {
  const original = await readFile(fixture);
  const sourceText = original.toString("utf8");
  await page.goto("/");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles(fixture);
  await expect(page.getByRole("status")).toHaveText("No edits");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const unchangedDownload = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  expect(await readFile((await (await unchangedDownload).path())!)).toEqual(original);

  await source.click();
  await source.press("ControlOrMeta+End");
  const lastLine = source.locator(".cm-line").filter({ hasText: "Isolation target." });
  await expect(lastLine).toHaveText("Isolation target.");
  await lastLine.click();
  await source.press("End");
  await source.press("Backspace");
  await source.type(" checked.");
  const edited = sourceText.replace("Isolation target.", "Isolation target checked.");
  const editedDownload = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  expect(await readFile((await (await editedDownload).path())!, "utf8")).toBe(edited);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toContainText("Isolation target.");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source).toContainText("Isolation target checked.");
});

test("front matter and unknown blocks survive edits in both modes", async ({ page }) => {
  const unknown = resolve("../testdata/markdown/unknown.md");
  const original = await readFile(unknown, "utf8");
  await page.goto("/");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles(unknown);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.locator(".cm-line").filter({ hasText: "custom: [one, two]" }).click();
  await source.press("End");
  await source.type(" # retained");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "Unrecognized syntax stays here." }).click();
  await visual.press("End");
  await visual.type(" Still literal.");

  const expected = original.replace("custom: [one, two]", "custom: [one, two] # retained")
    .replace("Unrecognized syntax stays here.", "Unrecognized syntax stays here. Still literal.");
  const download = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  expect(await readFile((await (await download).path())!, "utf8")).toBe(expected);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toContainText("Unrecognized syntax stays here.");
  await expect(source).not.toContainText("Still literal.");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  const restored = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  expect(await readFile((await (await restored).path())!, "utf8")).toBe(original);
});
