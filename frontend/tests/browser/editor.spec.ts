// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import { headerAction } from "./header-actions";
import type { Locator, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

/** Reach secondary actions through the same menu a keyboard or mouse user sees. */
async function insertAction(page: Page, name: string): Promise<void> {
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name }).click();
}

test("Insert menu supports keyboard navigation and fits a narrow workspace", async ({ page }) => {
  await page.setViewportSize({ width: 800, height: 680 });
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Insert", exact: true });
  await trigger.focus();
  await page.keyboard.press("ArrowDown");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await expect(page.getByRole("menuitem", { name: "Reduce list indentation" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Indent list item" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Insert or edit code block" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("menuitem", { name: "Insert horizontal rule" })).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("menuitem", { name: "Insert or edit code block" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Find and replace" })).toBeFocused();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect.poll(() => page.locator(".document-toolbar").evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});

/** Select the visible word exactly; double-click word boundaries vary by OS when reveal redraws syntax. */
async function selectVisibleWord(page: Page, element: Locator, word: string): Promise<void> {
  await element.evaluate((root, selectedWord) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const offset = node.textContent?.indexOf(selectedWord) ?? -1;
      if (offset < 0) { continue; }
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + selectedWord.length);
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
      return;
    }
    throw new Error(`Cannot select visible word: ${selectedWord}`);
  }, word);
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(word);
}

// Exercise the production build and real file/download boundaries, not DOM test doubles.
test("open, edit, download, and reopen preserve Markdown", async ({ page }) => {
  await page.goto("/");
  const fixture = resolve("../testdata/markdown/mixed-endings.md");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles(fixture);
  await expect(page.getByRole("status")).toHaveText("No edits");
  const downloaded = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  const path = await (await downloaded).path();
  expect(path).not.toBeNull();
  expect(await readFile(path!)).toEqual(await readFile(fixture));
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("# Café 🦊\n\nA **bold** thought.\n");
  const editedDownload = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  const editedPath = await (await editedDownload).path();
  page.once("dialog", dialog => dialog.accept());
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles(editedPath!);
  // New edits follow the opened document's first newline convention (CRLF).
  expect(await readFile(editedPath!, "utf8")).toBe("# Café 🦊\r\n\r\nA **bold** thought.\r\n");
  await expect(source).toContainText("A **bold** thought.");
  await expect(page.getByRole("status")).toHaveText("No edits");
});

// Active selections reveal their Markdown; source, undo and redo retain the real text.
test("visual formatting reveals active delimiters and combines bold with italic", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("hello");
  await source.press("ControlOrMeta+a");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Bold", exact: true }).click();
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await expect(page.locator(".cm-content")).toHaveText("***hello***");
  await expect(page.locator(".fm-strong")).toContainText("hello");
  await expect(page.locator(".fm-emphasis")).toContainText("hello");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("***hello***");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("**hello**");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("hello");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source).toHaveText("**hello**");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source).toHaveText("***hello***");
});

test("Visual shows escaped punctuation literally and source keeps its backslashes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = String.raw`A \*literal\* and \[brackets\]. End`;
  await source.fill(markdown);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".cm-content")).toHaveText("A *literal* and [brackets]. End");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(markdown.split("\n"));
});

test("Visual link command preserves a reference link and its shared definition", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = "[Guide][docs] and [docs][] and [docs]\n\n[docs]: https://example.com/read";
  await source.fill(markdown);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await selectVisibleWord(page, page.locator(".cm-content"), "Guide");
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("alert")).toContainText("Switch to Markdown to edit reference links");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await selectVisibleWord(page, source, "Guide");
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Text" })).toHaveValue("Guide");
  await expect(page.getByRole("textbox", { name: "Destination" })).toHaveValue("https://example.com/read");
  await page.getByRole("textbox", { name: "Text" }).fill("Manual");
  await page.getByRole("textbox", { name: "Destination" }).fill("https://example.com/new");
  await page.getByRole("button", { name: "Apply link" }).click();
  const edited = "[Manual][docs] and [docs][] and [docs]\n\n[docs]: https://example.com/new";
  await expect(source.locator(".cm-line")).toHaveText(edited.split("\n"));
  await selectVisibleWord(page, source, "https://example.com/new");
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("alert")).toContainText("Select a reference link to edit its text and shared destination");
  await expect(page.locator(".link-popover")).toBeHidden();
  await expect(source.locator(".cm-line")).toHaveText(edited.split("\n"));
});

// Imported syntax stays literal; no imported executable HTML reaches the document DOM.
test("unknown syntax and HTML remain inert", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const payload = "<script>document.body.dataset.untrusted='executed'</script>\n\n::: custom\nKeep this block.\n:::";
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(payload);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".cm-content")).toContainText("Keep this block.");
  await expect(page.locator(".cm-content")).toContainText("<script>");
  await expect(page.locator(".cm-content script")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveAttribute("data-untrusted");
});

test("Visual line break control and Shift Enter retain exact Markdown and undo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("First\nsecond\n\nThird  \nfourth");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const document = page.getByRole("textbox", { name: "Document", exact: true });
  await expect(page.locator(".fm-hard-break")).toHaveCount(1);
  await document.locator(".cm-line").first().click();
  await document.press("End");
  await document.press("Shift+Enter");
  await document.type("added");
  await expect(page.locator(".fm-hard-break")).toHaveCount(2);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["First  ", "added", "second", "", "Third  ", "fourth"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["First", "second", "", "Third  ", "fourth"]);
});

test("Shift Enter continues a quote or list paragraph without another marker", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const cases: readonly (readonly [string, string])[] = [["> quoted", "> quoted  \n> continued"], ["- listed", "- listed  \n  continued"]];
  for (const [initial, expected] of cases) {
    await source.fill(initial);
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    const document = page.getByRole("textbox", { name: "Document", exact: true });
    await document.locator(".cm-line").first().click();
    await document.press("End");
    await document.press("Shift+Enter");
    await document.type("continued");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source).toHaveText(expected);
  }
});

for (const key of ["Backspace", "Delete", "x"]) {
  test(`Visual table selection refusal explains ${key} and preserves exact download`, async ({ page }, testInfo) => {
    const bytes = Buffer.from("\uFEFFBefore\r\n\r\n| A | B |\r\n| - | - |\r\n| 1 | 2 |\r\n\r\nAfter\r\n", "utf8");
    await page.goto("/");
    await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({ name: "Table-selection.md", mimeType: "text/markdown", buffer: bytes });
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.focus();
    await visual.press("ControlOrMeta+a");
    await visual.press(key);
    await expect(page.getByRole("alert")).toContainText("switch to Markdown mode");
    await expect(page.getByRole("status")).toHaveText("No edits");
    await expect(visual).toBeFocused();
    await expect(page.locator(".fm-table-panel")).toBeVisible();
    if (key === "Backspace") { await page.screenshot({ path: testInfo.outputPath("table-feedback-browser.png") }); }
    await page.getByRole("button", { name: "Dismiss message" }).click();
    await expect(page.getByRole("alert")).toBeHidden();
    const downloaded = page.waitForEvent("download");
    await headerAction(page, "File", "Download .md");
    expect(await readFile((await (await downloaded).path())!)).toEqual(bytes);
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.press("ControlOrMeta+a");
    await source.press("Backspace");
    await expect(source).toHaveText("");
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    const restored = page.waitForEvent("download");
    await headerAction(page, "File", "Download .md");
    expect(await readFile((await (await restored).path())!)).toEqual(bytes);
  });
}

test("Visual tables show GFM alignment and preserve source across mode changes", async ({ page }) => {
  await page.goto("/");
  const fixture = resolve("../testdata/visual/table-visual.md");
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles(fixture);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = await readFile(fixture, "utf8");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const table = page.locator(".fm-table-panel");
  await expect(table).toBeVisible();
  await expect(table.locator("th")).toHaveText(["Left", "Middle", "Right"]);
  await expect(table.locator("td")).toHaveText(["<script>", "bold", "42"]);
  await expect(table.locator("td strong")).toHaveText("bold");
  await expect(table.locator("th").nth(0)).toHaveCSS("text-align", "left");
  await expect(table.locator("th").nth(1)).toHaveCSS("text-align", "center");
  await expect(table.locator("th").nth(2)).toHaveCSS("text-align", "right");
  await expect(page.locator(".cm-content script")).toHaveCount(0);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(markdown.split("\n"));
  await source.fill(markdown.replace("42 |", "42 edited |"));
  await expect(source.locator(".cm-line").nth(4)).toContainText("edited");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(table.locator("td").last()).toHaveText("42 edited");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(table.locator("td").last()).toHaveText("42");
});

test("code-block control labels literal code without changing adjacent formatting", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("**Before**\n\n<script>alert('*literal*')</script>\n\n[After](https://example.com)");
  await source.press("ControlOrMeta+Home");
  await source.press("ArrowDown");
  await source.press("ArrowDown");
  await insertAction(page, "Insert or edit code block");
  await page.getByRole("textbox", { name: "Language (optional)" }).fill("html");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(source.locator(".cm-line")).toHaveText(["**Before**", "", "```html", "<script>alert('*literal*')</script>", "```", "", "[After](https://example.com)"]);
  await expect(page.getByRole("button", { name: "Bold", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Insert or edit link" })).toBeDisabled();
  await source.press("ControlOrMeta+b");
  await source.press("ControlOrMeta+i");
  await source.press("ControlOrMeta+k");
  await expect(page.locator(".link-popover")).toBeHidden();
  await expect(source.locator(".cm-line").nth(3)).toHaveText("<script>alert('*literal*')</script>");
  await source.locator(".cm-line").nth(4).click();
  await source.press("End");
  await expect(page.getByRole("button", { name: "Insert or edit link" })).toBeDisabled();
  await source.press("ControlOrMeta+k");
  await expect(page.locator(".link-popover")).toBeHidden();
  await source.locator(".cm-line").nth(3).click();
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".fm-code-language")).toHaveText("html");
  await expect(page.locator(".cm-content script")).toHaveCount(0);
  await expect(page.locator(".fm-strong")).toHaveText("Before");
  await expect(page.locator(".fm-link")).toHaveText("After");
  await expect(page.locator(".cm-line.fm-code-line")).toHaveCount(3);
  await page.locator(".cm-line.fm-code-end").click();
  await page.getByRole("textbox", { name: "Document", exact: true }).press("End");
  await expect(page.getByRole("button", { name: "Insert or edit link" })).toBeDisabled();
  await page.locator(".cm-line.fm-code-line").nth(1).click();
  await insertAction(page, "Insert or edit code block");
  await expect(page.getByRole("textbox", { name: "Language (optional)" })).toHaveValue("html");
  await page.getByRole("textbox", { name: "Language (optional)" }).fill("xml");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(page.locator(".fm-code-language")).toHaveText("xml");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line").nth(2)).toHaveText("```html");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["**Before**", "", "<script>alert('*literal*')</script>", "", "[After](https://example.com)"]);
});

test("Visual code-block control explains formatted text without changing it", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *remi*da");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("textbox", { name: "Document", exact: true }).locator(".cm-line").click();
  await insertAction(page, "Insert or edit code block");
  await page.getByRole("textbox", { name: "Language (optional)" }).fill("go");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(page.getByRole("alert")).toHaveText("This text has formatting. Remove it first, or switch to Markdown to wrap the source literally as code.");
  await expect(page.getByRole("alert")).toBeInViewport();
  await page.getByRole("button", { name: "Dismiss message" }).click();
  await expect(page.getByRole("alert")).toBeHidden();
  await expect(page.locator(".code-popover")).toBeHidden();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *remi*da"]);
  await insertAction(page, "Insert or edit code block");
  await page.getByRole("textbox", { name: "Language (optional)" }).fill("go");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "> *remi*da", "```"]);
});

test("formatted paste into Visual code asks before inserting literal Markdown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("```go\nvalue\n```");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "value" }).click();
  await visual.press("End");
  const paste = async (plain: string, html = "") => {
    await page.evaluate(({ plain, html }) => {
      const data = new DataTransfer();
      data.setData("text/plain", plain);
      if (html) { data.setData("text/html", html); }
      document.querySelector(".cm-content")!.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
    }, { plain, html });
  };
  await paste("**bold**");
  await expect(page.getByRole("dialog", { name: "Paste formatted text into code" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(visual).not.toContainText("bold");
  await paste("**bold**");
  await page.getByRole("button", { name: "Paste as code" }).click();
  await expect(visual).toContainText("value**bold**");
  await expect(page.locator(".fm-strong")).toHaveCount(0);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(visual).not.toContainText("bold");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "value**bold**", "```"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.locator(".cm-line").filter({ hasText: "bold" }).click();
  await visual.press("End");
  await paste("hello", "<strong>hello</strong>");
  await expect(page.getByRole("dialog", { name: "Paste formatted text into code" })).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await paste(" plain");
  await expect(page.getByRole("dialog", { name: "Paste formatted text into code" })).toBeHidden();
});

test("editing an existing code language clears a preceding formatting warning", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *remi*da\n\n```go\nprint('*literal*')\n```");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "remida" }).click();
  await insertAction(page, "Insert or edit code block");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(page.getByRole("alert")).toBeInViewport();
  await visual.locator(".cm-line").filter({ hasText: "print" }).click();
  await insertAction(page, "Insert or edit code block");
  await page.getByRole("textbox", { name: "Language (optional)" }).fill("python");
  await page.getByRole("button", { name: "Apply code block" }).click();
  await expect(page.getByRole("alert")).toBeHidden();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *remi*da", "", "```python", "print('*literal*')", "```"]);
});

test("Backspace before a task beside a quote preserves block boundaries", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("**Before**\n\n```go\n*literal*\n```\n\n> *After*\n- [ ] Task");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "Task" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["**Before**", "", "```go", "*literal*", "```", "", "> *After*", "- Task"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.locator(".cm-line").filter({ hasText: "Task" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["**Before**", "", "```go", "*literal*", "```", "", "> *After*", "", "Task"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(visual.locator(".fm-code-language")).toHaveText("go");
  await expect(visual.locator(".fm-strong")).toContainText("Before");
  await expect(visual).not.toContainText("```go");
  await expect(visual).not.toContainText("[ ]");
  await visual.locator(".cm-line").filter({ hasText: "Task" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["**Before**", "", "```go", "*literal*", "```", "", "> *After*", "", "Task"]);
});

test("Visual Enter keeps quote and italic markup on both halves of a split word", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *remida*");
  await source.press("ControlOrMeta+Home");
  for (let index = 0; index < 5; index += 1) { await source.press("ArrowRight"); }
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("Enter");
  await expect(visual.locator(".fm-emphasis")).toHaveText([/re/, /mida/]);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *re*", "> *mida*"]);
});

test("Visual Backspace deletes the preceding visible letter before joining another quote line", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *re*\n> *m*\n> ida");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "ida" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toHaveText([/re/, /m/]);
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toHaveText("re");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *re*", "> ida"]);
});

test("Backspace before plain text following bold deletes its visible letter next", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *re*\n> **mi**\n> da");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "da" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-strong")).toContainText("mi");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-strong")).toContainText("m");
  await expect(visual.locator(".fm-emphasis")).toContainText("re");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *re*", "> **m**da"]);
});

test("three Backspaces at a quoted bold run preserve adjacent italic and bold syntax", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *re*\n> **mi**\n> da");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "mi" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toContainText("re");
  await expect(visual.locator(".fm-strong")).toContainText("mi");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toContainText("r");
  await expect(visual.locator(".fm-strong")).toContainText("mi");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toHaveCount(0);
  await expect(visual.locator(".fm-strong")).toContainText("mi");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> **mi**", "> da"]);
});

for (const [name, first, second, joined, afterThird, style] of [
  ["bold then italic", "**re**", "*mi*", "> **r***mi*", "> *mi*", ".fm-strong"],
  ["bold italic then bold", "***re***", "**mi**", "> ***r*****mi**", "> **mi**", ".fm-emphasis .fm-strong"],
  ["link then bold", "[re](https://example.com)", "**mi**", "> [r](https://example.com)**mi**", "> **mi**", ".fm-link"],
] as const) {
  test(`three Backspaces preserve adjacent ${name} inside a quote`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill(`> ${first}\n> ${second}\n> da`);
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.locator(".cm-line").filter({ hasText: "mi" }).click();
    await visual.press("Home");
    await visual.press("Backspace");
    await visual.press("Backspace");
    await expect(visual.locator(style)).toContainText("r");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source.locator(".cm-line")).toHaveText([joined, "> da"]);
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    await visual.press("Backspace");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source.locator(".cm-line")).toHaveText([afterThird, "> da"]);
  });
}

test("mouse placement at quoted text start keeps earlier italic separate", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *re*\n> *m*\n> ida");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "ida" }).click();
  await visual.press("Home");
  await visual.press("Backspace");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-emphasis")).toHaveText("re");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *re*ida"]);
});

test("Italic on text touching a quoted italic run extends that run", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> *rem*ida");
  await source.press("ControlOrMeta+End");
  for (let index = 0; index < 3; index += 1) { await source.press("Shift+ArrowLeft"); }
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Italic", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> *remida*"]);
});

for (const [name, first, second] of [
  ["bold then italic", "**re**", "*m*"],
  ["bold italic then bold", "***re***", "**m**"],
] as const) {
  test(`two Visual Backspaces delete the preceding ${name} letter before joining lines`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill(`> ${first}\n> ${second}\n> ida`);
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.locator(".cm-line").filter({ hasText: "ida" }).click();
    await visual.press("Home");
    await visual.press("Backspace");
    await visual.press("Backspace");
    await expect(visual).not.toContainText(`${first}${second}`);
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source.locator(".cm-line")).toHaveText([`> ${first}`, "> ida"]);
  });
}

test("a plain quote and an explicitly italic quote look different in Visual", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill("> remida\n> *remida*");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const lines = page.getByRole("textbox", { name: "Document", exact: true }).locator(".cm-line");
  await expect(lines.nth(0).locator(".fm-quote")).toHaveCSS("font-style", "normal");
  await expect(lines.nth(1).locator(".fm-emphasis")).toHaveCSS("font-style", "italic");
});

test("Visual Enter before quote or checked task text leaves a plain empty line", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  for (const [markdown, word] of [["> *After*", "After"], ["- [x] Task", "Task"]] as const) {
    await source.fill(markdown);
    await source.press("ControlOrMeta+Home");
    for (let index = 0; index < markdown.indexOf(word); index += 1) { await source.press("ArrowRight"); }
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.press("Enter");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source.locator(".cm-line")).toHaveText(["", markdown]);
  }
});

test("Visual Backspace unwraps a link instead of exposing Markdown punctuation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("[guide](https://example.com) after");
  await source.press("ControlOrMeta+Home");
  await source.press("ArrowRight");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("Backspace");
  await expect(visual).toContainText("guide after");
  await expect(visual).not.toContainText("](https://example.com)");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("guide after");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("[guide](https://example.com) after");
  await source.fill("Before [guide](https://example.com) after");
  await source.press("ControlOrMeta+Home");
  for (let index = 0; index < 8; index += 1) { await source.press("ArrowRight"); }
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("Before guide after");
});

test("Visual Backspace does not join neighboring fenced code blocks", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = "```go\nfirst()\n\n\n```\n```js\nsecond()\n```";
  await source.fill(markdown);
  await source.locator(".cm-line").nth(4).click();
  await source.press("Home");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("Backspace");
  await expect(visual.locator(".fm-code-language")).toHaveText(["go", "js"]);
  await visual.locator(".cm-line.fm-code-end").first().click();
  await visual.press("End");
  await visual.press("Backspace");
  await expect(visual.locator(".fm-code-language")).toHaveText(["go", "js"]);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "first()", "```", "```js", "second()", "```"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.locator(".cm-line.fm-code-end").first().click();
  await visual.press("End");
  await visual.press("Enter");
  await expect(visual.locator(".fm-code-language")).toHaveText(["go", "js"]);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "first()", "```", "```js", "second()", "```"]);
});

test("Visual spacer between fenced blocks rejects typing, deletion, Enter, and paste", async ({ page }) => {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = "```go\nfirst()\n```\n\n```python\nsecond()\n```";
  await source.fill(markdown);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").nth(3).click();
  await visual.press("Home");
  await visual.press("x");
  await visual.press("Backspace");
  await visual.press("Delete");
  await visual.press("Enter");
  await page.evaluate(() => navigator.clipboard.writeText("paste"));
  await visual.press("ControlOrMeta+v");
  await expect(visual.locator(".fm-code-language")).toHaveText(["go", "python"]);
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "first()", "```", "", "```python", "second()", "```"]);
});

test("Visual typing below code cannot append text to its closing fence", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("```go\nfirst()\n```");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line.fm-code-end").click();
  await visual.press("End");
  await visual.press("j");
  await visual.press("j");
  await expect(visual.locator(".fm-code-language")).toHaveText("go");
  await visual.press("Home");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["```go", "first()", "```", "jj"]);
});

// A thematic break is a source-backed block in both editor modes.
test("horizontal rule control inserts a safe visual separator with source and undo intact", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Before **bold**\n\nAfter");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.locator(".fm-strong").click();
  await insertAction(page, "Insert horizontal rule");
  await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible();
  await expect(page.locator(".cm-content")).not.toContainText("---");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["Before **bold**", "", "---", "", "After"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["Before **bold**", "", "After"]);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.locator(".cm-content").getByText("After").click();
  await page.locator(".cm-content").press("Home");
  await page.locator(".cm-content").press("Backspace");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["Before **bold**", "", "After"]);
});

// GFM task and strikethrough syntax project in Visual while source stays exact.
test("GFM tasks, strikethrough and tables project in Visual", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const markdown = "~~strike~~\n\n- [x] task\n\n| A | B |\n| - | - |\n| 1 | 2 |";
  await source.fill(markdown);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const content = page.locator(".cm-content");
  await expect(content.locator(".fm-strikethrough")).toHaveText("strike");
  await expect(content).not.toContainText("~~strike~~");
  await expect(page.getByRole("checkbox", { name: "Task complete" })).toBeChecked();
  await expect(content).not.toContainText("[x]");
  await expect(content.locator(".fm-table-panel th")).toHaveText(["A", "B"]);
  await page.getByRole("checkbox", { name: "Task complete" }).uncheck();
  await expect(page.getByRole("checkbox", { name: "Task complete" })).not.toBeChecked();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toContainText("- [ ] task");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toContainText("- [x] task");
  const downloaded = page.waitForEvent("download");
  await headerAction(page, "File", "Download .md");
  const path = await (await downloaded).path();
  expect(path).not.toBeNull();
  expect(await readFile(path!, "utf8")).toBe(markdown);
});

test("strikethrough toolbar toggles selected text and preserves exact Markdown", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("**Before** word [after](https://example.com)");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await selectVisibleWord(page, page.locator(".cm-content"), "word");
  await page.getByRole("button", { name: "Strikethrough", exact: true }).click();
  // The selected run intentionally reveals its source delimiters at the cursor.
  await expect(page.locator(".fm-strikethrough")).toContainText("word");
  await expect(page.locator(".fm-strong")).toHaveText("Before");
  await expect(page.locator(".fm-link")).toHaveText("after");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("**Before** ~~word~~ [after](https://example.com)");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("**Before** word [after](https://example.com)");
});

test("strikethrough removes only a selected edge word and keeps the rest valid", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("~~remove the stale claim~~");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await selectVisibleWord(page, page.locator(".fm-strikethrough"), "remove");
  await page.getByRole("button", { name: "Strikethrough", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("remove ~~the stale claim~~");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("~~remove the stale claim~~");
});

test("task toolbar formats selected nested lines and leaves adjacent lines alone", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("- parent\n  - child\nNeighbor");
  await source.press("ControlOrMeta+Home");
  await source.press("Shift+ArrowDown");
  await source.press("Shift+ArrowDown");
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- [ ] parent", "  - [ ] child", "Neighbor"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- parent", "  - child", "Neighbor"]);
});

test("deleting only the x in Markdown keeps an unchecked Visual task", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("- [x] Plan");
  await source.press("ControlOrMeta+Home");
  for (let index = 0; index < 4; index += 1) { await source.press("ArrowRight"); }
  await source.press("Backspace");
  await expect(source).toHaveText("- [ ] Plan");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Task complete" })).not.toBeChecked();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "Task complete" })).toBeChecked();
});

test("Visual bullet Enter continues immediately and an empty item exits once", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("First");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Bullet list", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("ControlOrMeta+End");
  await visual.press("Enter");
  await visual.press("Enter");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- First", ""]);
});

test("Visual task Enter continues unchecked without an extra line", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("First");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("ControlOrMeta+End");
  await visual.press("Enter");
  await visual.press("Enter");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- [ ] First", ""]);
});

test("Visual list continuation never inserts a blank line before the next item", async ({ page }) => {
  for (const type of ["Bullet list", "Task list"]) {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill("First");
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    await page.getByRole("button", { name: type, exact: true }).click();
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.press("ControlOrMeta+End");
    await visual.press("Enter");
    await visual.type("Second");
    await visual.press("Enter");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const prefix = type === "Task list" ? "- [ ] " : "- ";
    await expect(source.locator(".cm-line")).toHaveText([`${prefix}First`, `${prefix}Second`, prefix]);
  }
});

test("Markdown mode exits an empty bullet or task with one Enter and one undo", async ({ page }) => {
  for (const prefix of ["- ", "- [ ] "]) {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill(`${prefix}First`);
    await source.press("ControlOrMeta+End");
    await source.press("Enter");
    await expect(source.locator(".cm-line")).toHaveText([`${prefix}First`, prefix]);
    await source.press("Enter");
    await expect(source.locator(".cm-line")).toHaveText([`${prefix}First`, ""]);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(source.locator(".cm-line")).toHaveText([`${prefix}First`, prefix]);
  }
});

test("an empty nested bullet or task exits the list without a third Enter", async ({ page }) => {
  for (const mode of ["Markdown", "Visual"]) {
    for (const marker of ["- ", "- [ ] "]) {
      await page.goto("/");
      await page.getByRole("button", { name: "Markdown", exact: true }).click();
      const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
      await source.fill(`- Parent\n  ${marker}Child`);
      if (mode === "Visual") { await page.getByRole("button", { name: "Visual", exact: true }).click(); }
      const editor = page.getByRole("textbox", { name: mode === "Visual" ? "Document" : "Markdown source", exact: true });
      await editor.locator(".cm-line").nth(1).click();
      await editor.press("End");
      await editor.press("Enter");
      await editor.press("Enter");
      if (mode === "Visual") { await page.getByRole("button", { name: "Markdown", exact: true }).click(); }
      await expect(source.locator(".cm-line")).toHaveText(["- Parent", `  ${marker}Child`, ""]);
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      await expect(source.locator(".cm-line")).toHaveText(["- Parent", `  ${marker}Child`, `  ${marker}`]);
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      await expect(source.locator(".cm-line")).toHaveText(["- Parent", `  ${marker}Child`, ""]);
    }
  }
});

test("continuing a nested bullet before a sibling adds no separator line", async ({ page }) => {
  for (const mode of ["Markdown", "Visual"]) {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill("- Parent\n  - Child\n- Sibling");
    if (mode === "Visual") { await page.getByRole("button", { name: "Visual", exact: true }).click(); }
    const editor = page.getByRole("textbox", { name: mode === "Visual" ? "Document" : "Markdown source", exact: true });
    await editor.locator(".cm-line").nth(1).click();
    await editor.press("End");
    await editor.press("Enter");
    if (mode === "Visual") { await page.getByRole("button", { name: "Markdown", exact: true }).click(); }
    await expect(source.locator(".cm-line")).toHaveText(["- Parent", "  - Child", "  - ", "- Sibling"]);
  }
});

test("Enter on a parent bullet keeps its nested tasks and adds the next bullet after them", async ({ page }) => {
  const before = ["- Draft the outline", "  - [ ] Check references", "    - [ ] hhhh", "      - [ ] iiii", "- Review the text"];
  for (const mode of ["Markdown", "Visual"]) {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill(before.join("\n"));
    if (mode === "Visual") { await page.getByRole("button", { name: "Visual", exact: true }).click(); }
    const editor = page.getByRole("textbox", { name: mode === "Visual" ? "Document" : "Markdown source", exact: true });
    await editor.locator(".cm-line").first().click();
    await editor.press("End");
    await editor.press("Enter");
    if (mode === "Visual") { await page.getByRole("button", { name: "Markdown", exact: true }).click(); }
    await expect(source.locator(".cm-line")).toHaveText([...before.slice(0, 4), "- ", before[4]!]);
  }
});

test("Enter keeps list-looking text literal inside fenced code", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("```md\n  - \n```");
  await source.locator(".cm-line").nth(1).click();
  await source.press("End");
  await source.press("Enter");
  await expect(source.locator(".cm-line")).toHaveText(["```md", "  - ", "", "```"]);
});

test("the toolbar converts a task and adjacent bullet in both directions", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("- [ ] Task\n- Bullet");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByText("Task", { exact: true }).click();
  await page.getByRole("button", { name: "Bullet list", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- Task", "- Bullet"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByRole("textbox", { name: "Document", exact: true }).locator(".cm-line").nth(1).click();
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- Task", "- [ ] Bullet"]);
});

test("Tab and Shift-Tab nest a task in both modes while prose keeps normal focus navigation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("- Parent\n- [ ] Child\n- Neighbor");
  await source.locator(".cm-line").nth(1).click();
  await source.press("Tab");
  await expect(source.locator(".cm-line")).toHaveText(["- Parent", "  - [ ] Child", "- Neighbor"]);
  await source.press("Shift+Tab");
  await expect(source.locator(".cm-line")).toHaveText(["- Parent", "- [ ] Child", "- Neighbor"]);

  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.getByText("Child", { exact: true }).click();
  await visual.press("Tab");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- Parent", "  - [ ] Child", "- Neighbor"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await insertAction(page, "Reduce list indentation");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- Parent", "- [ ] Child", "- Neighbor"]);

  await source.fill("Plain paragraph");
  await source.press("Tab");
  await expect(source).toHaveText("Plain paragraph");
  await expect(source).not.toBeFocused();
});

test("Tab nests a linked list item and its child inside a quote", async ({ page }) => {
  await page.goto("/");
  const original = ["> - [Parent](https://example.com/parent)", "> - [Child](https://example.com/child)",
    ">   - [Grandchild](https://example.com/grandchild)", "> End"];
  const nested = [original[0]!, ">   - [Child](https://example.com/child)",
    ">     - [Grandchild](https://example.com/grandchild)", original[3]!];
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({
    name: "nested-links.md", mimeType: "text/markdown", buffer: Buffer.from(original.join("\n")),
  });
  await expect(page.getByRole("status")).toHaveText("No edits");
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.getByText("Child", { exact: true }).click();
  await visual.press("Tab");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(original);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(nested);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.getByText("Child", { exact: true }).click();
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Destination" })).toHaveValue("https://example.com/child");
  await page.getByRole("textbox", { name: "Destination" }).press("Escape");
  await visual.getByText("Child", { exact: true }).click();
  await visual.press("Shift+Tab");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(original);
});

test("Tab nests an ordered linked item across equivalent nested quote prefixes", async ({ page }) => {
  await page.goto("/");
  const original = ["> > 10. [Parent](https://example.com/parent)", ">> 11. [Child](https://example.com/child)",
    ">>     1. [Grandchild](https://example.com/grandchild)", "> Tail"];
  const nested = [original[0]!, ">>     11. [Child](https://example.com/child)",
    ">>         1. [Grandchild](https://example.com/grandchild)", original[3]!];
  await page.getByLabel("Open Markdown file", { exact: true }).setInputFiles({
    name: "nested-ordered-links.md", mimeType: "text/markdown", buffer: Buffer.from(original.join("\n")),
  });
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.getByText("Child", { exact: true }).click();
  await visual.press("Tab");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(nested);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(original);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(nested);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.getByText("Child", { exact: true }).click();
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Destination" })).toHaveValue("https://example.com/child");
  await page.getByRole("textbox", { name: "Destination" }).press("Escape");
  await visual.getByText("Child", { exact: true }).click();
  await visual.press("Shift+Tab");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(original);
});

test("recreating an empty indented task does not add an extra nesting level", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("- Draft the outline\n  - [ ] Check references\n  - [ ] hhjhjh\n    - [ ] hjjhjh\n- ooo\n- Review the text");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.getByText("hjjhjh", { exact: true }).click();
  await visual.press("End");
  await visual.press("Enter");
  await visual.press("Tab");
  await visual.press("Backspace");
  await expect(visual.locator(".cm-line").nth(4)).toHaveText("");
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText([
    "- Draft the outline", "  - [ ] Check references", "  - [ ] hhjhjh",
    "    - [ ] hjjhjh", "- [ ] ", "- ooo", "- Review the text",
  ]);

  // The reported ten-space task is still a GFM task. Clearing it must remove
  // the whole marker and indentation before the next toolbar insertion.
  await source.fill("- Draft the outline\n  - [ ] Check references\n  - [ ] hhjhjh\n    - [ ] hjjhjh\n          - [ ] \n- ooo\n- Review the text");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await visual.locator(".cm-line").nth(4).click();
  await visual.press("End");
  await visual.press("Backspace");
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line").nth(4)).toHaveText("- [ ] ");

  await source.fill("- [ ]");
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- "]);
  await page.getByRole("button", { name: "Task list", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["- [ ] "]);
});

// Toolbar links reveal source punctuation only while active; quotes remain one undo step.
test("link and quote controls preserve source, visual text and history", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Read guide");
  for (let index = 0; index < 5; index += 1) { await source.press("Shift+ArrowLeft"); }
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Text" })).toHaveValue("guide");
  await page.getByRole("textbox", { name: "Destination" }).fill("https://example.com/guide");
  await page.getByRole("button", { name: "Apply link" }).click();
  await expect(source).toHaveText("Read [guide](https://example.com/guide)");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".cm-content")).toHaveText("Read [guide](https://example.com/guide)");
  await expect(page.locator(".fm-link")).toContainText("guide");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator(".cm-content")).toHaveText("Read guide");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(page.locator(".fm-link")).toContainText("guide");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await source.fill("one\ntwo");
  await source.press("ControlOrMeta+A");
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> one", "> two"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["one", "two"]);
});

test("autolinks edit from Visual while preserving source form and undo history", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("See <https://example.com/old> and www.example.com");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const links = page.locator(".fm-link");
  await expect(links).toHaveCount(2);
  await links.first().click();
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Destination" })).toHaveValue("https://example.com/old");
  await page.getByRole("textbox", { name: "Destination" }).fill("https://example.com/new");
  await page.getByRole("button", { name: "Apply link" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("See <https://example.com/new> and www.example.com");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toHaveText("See <https://example.com/old> and www.example.com");
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source).toHaveText("See <https://example.com/new> and www.example.com");
});

test("quoting one line does not absorb the adjacent line", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Keep\nFormat");
  await source.press("ControlOrMeta+Home");
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "", "Format"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".fm-quote")).toHaveText("Keep");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await source.fill("> Keep\n> Format");
  await source.press("ControlOrMeta+End");
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "", "Format"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.locator(".fm-quote")).toHaveText("Keep");
});

test("nested quoted link keeps its parent quote when one level is removed", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  const original = "> Parent\n> > [Guide](https://example.com/old)\n> After";
  await source.fill(original);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByText("Guide", { exact: true }).click();
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Parent", "> [Guide](https://example.com/old)", "> After"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Parent", "> > [Guide](https://example.com/old)", "> After"]);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Parent", "> [Guide](https://example.com/old)", "> After"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByText("Guide", { exact: true }).click();
  await page.getByRole("button", { name: "Insert or edit link" }).click();
  await expect(page.getByRole("textbox", { name: "Destination" })).toHaveValue("https://example.com/old");
  await page.getByRole("textbox", { name: "Destination" }).fill("https://example.com/new");
  await page.getByRole("button", { name: "Apply link" }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Parent", "> [Guide](https://example.com/new)", "> After"]);
});

test("quote can be toggled again in one click after undo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> Keep\n> Format");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByText("Format", { exact: true }).click();
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "", "Format"]);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "> Format"]);
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "", "Format"]);
});

test("one click removes a lazy quote after Backspace deletes the separator", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> Keep\n\nFormat");
  await source.press("ControlOrMeta+End");
  await source.press("Home");
  await source.press("Backspace");
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "Format"]);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.getByText("Format", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Quote", exact: true })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Quote", exact: true }).click();
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source.locator(".cm-line")).toHaveText(["> Keep", "", "Format"]);
});

// A link's destination must stay attached when users type at its visual edges.
for (const edge of ["before", "after"] as const) {
  for (const key of ["Space", "Enter"] as const) {
    test(`${key} ${edge} a visual link keeps its destination intact`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "Markdown", exact: true }).click();
      const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
      const wrapped = "[word](https://example.com)";
      await source.fill(wrapped);
      await source.press("Home");
      for (let index = 0; index < (edge === "before" ? 1 : 5); index += 1) { await source.press("ArrowRight"); }
      await page.getByRole("button", { name: "Visual", exact: true }).click();
      const visual = page.getByRole("textbox", { name: "Document", exact: true });
      await visual.press(key);
      await expect(page.locator(".fm-link")).toHaveText("word");
      if (edge === "before") {
        await expect(visual).toContainText("https://example.com");
      } else {
        await expect(visual).not.toContainText("https://example.com");
      }
      await page.getByRole("button", { name: "Markdown", exact: true }).click();
      const downloaded = page.waitForEvent("download");
      await headerAction(page, "File", "Download .md");
      const whitespace = key === "Space" ? " " : "\n";
      expect(await readFile((await (await downloaded).path())!, "utf8")).toBe(edge === "before" ? whitespace + wrapped : wrapped + whitespace);
    });
  }
}

// Check paired popup colors in both appearances, including the reported dark-mode regression.
for (const theme of ["light", "dark"] as const) {
  test(`paragraph menu has matching readable colors in ${theme} mode`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: theme });
    await page.goto("/");
    const menu = page.getByRole("combobox", { name: "Paragraph style", exact: true });
    const expected = theme === "dark" ? { color: "rgb(238, 234, 222)", background: "rgb(19, 30, 37)" } : { color: "rgb(32, 52, 60)", background: "rgb(255, 253, 248)" };
    await expect(menu).toHaveCSS("color", expected.color);
    await expect(menu).toHaveCSS("background-color", expected.background);
    await expect(menu.locator("option").first()).toHaveCSS("color", expected.color);
    await expect(menu.locator("option").first()).toHaveCSS("background-color", expected.background);
    await menu.selectOption("2");
    await expect(menu).toHaveValue("2");
    await expect(page.locator(".fm-h2").first()).toContainText("A quiet place");
  });
}


// A real pointer drag must transfer hidden Markdown, not only the selected DOM letters.
test("dragging a whole formatted word preserves markup and supports undo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Before **bold** after\n\nDrop here:");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const word = page.locator(".fm-strong");
  await selectVisibleWord(page, word, "bold");
  const bounds = await word.boundingBox();
  const target = await page.locator(".cm-line").last().boundingBox();
  if (!bounds || !target) { throw new Error("Missing drag geometry"); }
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  // macOS Chromium needs a short press before it starts dragging selected text.
  await page.waitForTimeout(150);
  await page.mouse.move(bounds.x + bounds.width / 2 + 8, bounds.y + bounds.height / 2, { steps: 4 });
  await page.mouse.move(target.x + 100, target.y + target.height / 2, { steps: 12 });
  await page.mouse.up();
  await expect(page.locator(".cm-line").first()).toHaveText("Before  after");
  await expect(page.locator(".cm-line").last().locator(".fm-strong")).toContainText("bold");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toContainText("Drop here:**bold**");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(source).toContainText("Before **bold** after");
});


// Clicking imported text reports its format without changing or dirtying the source.
test("clicking formatted text updates active controls and context", async ({ page }) => {
  await page.goto("/");
  await page.getByText("bold", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Bold", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("button", { name: "Italic", exact: true })).toHaveAttribute("aria-pressed", "false");
  await expect(page.getByLabel("Current formatting", { exact: true })).toHaveText("Paragraph · Bold");
  await page.getByText("emphasis", { exact: true }).click();
  await expect(page.getByRole("button", { name: "Italic", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Current formatting", { exact: true })).toHaveText("Paragraph · Italic");
  await page.getByText("Let the words lead", { exact: true }).click();
  await expect(page.getByRole("combobox", { name: "Paragraph style", exact: true })).toHaveValue("2");
  await expect(page.getByRole("status")).toHaveText("No edits");
});


// Exercise actual keyboard input at the formerly invisible whitespace-sensitive boundaries.
for (const marker of ["*", "**", "***"]) {
  for (const edge of ["before", "after"] as const) {
    for (const key of ["Space", "Enter"]) {
      test(`${key} ${edge} emphasis level ${marker.length} preserves its delimiters`, async ({ page }) => {
        await page.goto("/");
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
        const wrapped = `${marker}word${marker}`;
        await source.fill(wrapped);
        await source.press("Home");
        for (let index = 0; index < marker.length + (edge === "after" ? 4 : 0); index++) { await source.press("ArrowRight"); }
        await page.getByRole("button", { name: "Visual", exact: true }).click();
        const visual = page.getByRole("textbox", { name: "Document", exact: true });
        await expect(visual).toBeFocused();
        // Check the visible DOM caret before input so focus loss cannot masquerade as
        // an emphasis rewrite error. This reads DOM selection, not private editor state.
        await expect.poll(() => page.evaluate(() => {
          const selection = window.getSelection();
          const content = document.querySelector(".cm-content");
          if (!selection?.focusNode || !content?.contains(selection.focusNode)) { return -1; }
          const before = document.createRange();
          before.selectNodeContents(content);
          before.setEnd(selection.focusNode, selection.focusOffset);
          return before.toString().length;
        })).toBe(marker.length + (edge === "before" ? 0 : 4));
        await visual.press(key);
        const style = marker.length === 1 ? ".fm-emphasis" : ".fm-strong";
        await expect(page.locator(style)).toContainText("word");
        await page.getByRole("button", { name: "Markdown", exact: true }).click();
        const downloaded = page.waitForEvent("download");
        await headerAction(page, "File", "Download .md");
        const whitespace = key === "Enter" ? "\n" : " ";
        expect(await readFile((await (await downloaded).path())!, "utf8")).toBe(edge === "before" ? whitespace + wrapped : wrapped + whitespace);
      });
    }
  }
}

// Joining complete adjacent runs must not make four stars visible in Visual.
for (const key of ["Backspace", "Delete"] as const) {
  test(`${key} joins matching bold runs across a plain line`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
    await source.fill("a **bo**\n**l** b");
    await source.press("Home");
    if (key === "Delete") { await source.press("ArrowUp"); await source.press("End"); }
    await page.getByRole("button", { name: "Visual", exact: true }).click();
    const visual = page.getByRole("textbox", { name: "Document", exact: true });
    await visual.press(key);
    await expect(page.locator(".fm-strong")).toContainText("bol");
    await page.getByRole("button", { name: "Markdown", exact: true }).click();
    await expect(source).toHaveText("a **bol** b");
  });
}

// Cut and paste must export/remove the same source range, including its hidden formatting.
test("native cut/paste preserves a whole combined format without leaving punctuation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("Prima ***parola*** dopo");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await selectVisibleWord(page, page.locator(".fm-emphasis"), "parola");
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.press("ControlOrMeta+x");
  await expect(visual).toHaveText("Prima  dopo");
  await visual.press("ControlOrMeta+v");
  await expect(page.locator(".fm-strong")).toContainText("parola");
  await expect(page.locator(".fm-emphasis")).toContainText("parola");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toHaveText("Prima ***parola*** dopo");
});

test("cutting a complete visual quote preserves its marker when pasted outside", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  const source = page.getByRole("textbox", { name: "Markdown source", exact: true });
  await source.fill("> Before *italic* and **bold** after.\n\nPaste target:");
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").first().click();
  await visual.press("Home");
  await visual.press("Shift+End");
  await visual.press("ControlOrMeta+x");
  await visual.locator(".cm-line").filter({ hasText: "Paste target:" }).click();
  await visual.press("End");
  await visual.press("Enter");
  await visual.press("ControlOrMeta+v");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await expect(source).toContainText("> Before *italic* and **bold** after.");
  await expect(source.locator(".cm-line").last()).toHaveText("> Before *italic* and **bold** after.");
});
