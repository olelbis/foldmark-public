// SPDX-License-Identifier: GPL-3.0-only
// Proposed regression test (review reproduction; not yet part of the repository).
// Pointer geometry below a Visual-mode horizontal rule must resolve to the text under the pointer.
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const inline = "plain **bold** *italic* [link](https://example.com) tail";
const source = `Above ${inline}\n\n---\n\nBelow ${inline}\n\nSecond below paragraph\n\nDrop here:`;
const belowLine = `Below ${inline}`;
const cases = [
  { name: "plain text", visible: "plain", markdown: "plain" },
  { name: "bold", visible: "bold", markdown: "**bold**" },
  { name: "italic", visible: "italic", markdown: "*italic*" },
  { name: "link", visible: "link", markdown: "[link](https://example.com)" },
];

/** Load the fixture through the Markdown editor, then return to Visual mode. */
async function open(page: Page): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(source);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible();
}

/** Screen rectangle of the nth visible occurrence of a word (0 = above the rule, 1 = below). */
async function wordBox(page: Page, word: string, nth: number): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await page.evaluate(([text, index]) => {
    const walker = document.createTreeWalker(document.querySelector(".cm-content")!, NodeFilter.SHOW_TEXT);
    let seen = 0;
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const offset = node.textContent?.indexOf(text as string) ?? -1;
      if (offset < 0 || seen++ < (index as number)) { continue; }
      const range = document.createRange();
      range.setStart(node, offset);
      range.setEnd(node, offset + (text as string).length);
      const rect = range.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }
    return null;
  }, [word, nth] as const);
  if (!box) { throw new Error(`Missing visible word: ${word}`); }
  return box;
}

/** Read the real editor selection as source offsets and text; DOM text alone cannot show a wrong line. */
async function selection(page: Page): Promise<{ from: number; to: number; text: string; line: string }> {
  return page.evaluate(() => {
    const view = (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const { from, to } = view.state.selection.main;
    return { from, to, text: view.state.sliceDoc(from, to), line: view.state.doc.lineAt(view.state.selection.main.head).text };
  });
}

async function markdown(page: Page): Promise<string> {
  return page.evaluate(() => (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view.state.doc.toString());
}

test("a horizontal rule keeps its spacing inside CodeMirror's measured widget", async ({ page }) => {
  await open(page);
  const geometry = await page.evaluate(() => {
    const rule = document.querySelector(".fm-horizontal-rule");
    if (!rule) { throw new Error("Missing horizontal rule widget"); }
    const style = getComputedStyle(rule);
    return {
      height: rule.getBoundingClientRect().height,
      marginTop: Number.parseFloat(style.marginTop),
      marginBottom: Number.parseFloat(style.marginBottom),
    };
  });
  expect(geometry.marginTop).toBe(0);
  expect(geometry.marginBottom).toBe(0);
  expect(geometry.height).toBeGreaterThanOrEqual(37);
});

test("inserting a rule keeps the following styled paragraph under the mouse", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true })
    .fill(source.replace("\n\n---\n\n", "\n\n"));
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  const visual = page.getByRole("textbox", { name: "Document", exact: true });
  await visual.locator(".cm-line").filter({ hasText: "Above plain" }).click();
  await page.getByRole("button", { name: "Insert", exact: true }).click();
  await page.getByRole("menuitem", { name: "Insert horizontal rule" }).click();
  await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible();
  for (const item of cases) {
    const box = await wordBox(page, item.visible, 1);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    expect((await selection(page)).line).toBe(belowLine);
  }
});

for (const item of cases) {
  test(`clicking ${item.name} below a horizontal rule places the caret in that text`, async ({ page }) => {
    await open(page);
    const box = await wordBox(page, item.visible, 1);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const caret = await selection(page);
    const start = source.indexOf(item.visible, source.indexOf("Below"));
    expect(caret.line).toBe(belowLine);
    expect(caret.from).toBeGreaterThanOrEqual(start);
    expect(caret.from).toBeLessThanOrEqual(start + item.visible.length);
  });

  test(`mouse-selecting ${item.name} below a horizontal rule stays on its line`, async ({ page }) => {
    await open(page);
    const box = await wordBox(page, item.visible, 1);
    const y = box.y + box.height / 2;
    await page.mouse.move(box.x + 1, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, y, { steps: 4 });
    await page.mouse.move(box.x + box.width - 1, y, { steps: 4 });
    await page.mouse.up();
    const selected = await selection(page);
    const lineStart = source.indexOf(belowLine);
    expect(selected.to).toBeGreaterThan(selected.from);
    expect(selected.from).toBeGreaterThanOrEqual(lineStart);
    expect(selected.to).toBeLessThanOrEqual(lineStart + belowLine.length);
    // Syntax reveal may shift glyphs under a moving pointer, so require only text from the intended word.
    expect(item.markdown).toContain(selected.text.replace(/^\*+|\*+$/g, ""));
  });

  test(`dragging ${item.name} below a horizontal rule drops at the pointer with its Markdown`, async ({ page }) => {
    await open(page);
    // Select through the DOM so this test isolates drag-and-drop geometry from click geometry.
    await page.evaluate(([text]) => {
      const walker = document.createTreeWalker(document.querySelector(".cm-content")!, NodeFilter.SHOW_TEXT);
      let seen = 0;
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        const offset = node.textContent?.indexOf(text as string) ?? -1;
        if (offset < 0 || seen++ < 1) { continue; }
        const range = document.createRange();
        range.setStart(node, offset);
        range.setEnd(node, offset + (text as string).length);
        const active = window.getSelection()!;
        active.removeAllRanges();
        active.addRange(range);
        document.dispatchEvent(new Event("selectionchange"));
        return;
      }
    }, [item.visible] as const);
    await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe(item.visible);
    const from = await wordBox(page, item.visible, 1);
    const to = await wordBox(page, "Drop here:", 0);
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(150);
    await page.mouse.move(from.x + from.width / 2 + 8, from.y + from.height / 2, { steps: 4 });
    await page.mouse.move(to.x + 1, to.y + to.height / 2, { steps: 12 });
    await page.mouse.up();
    const result = await markdown(page);
    const lines = result.split("\n");
    expect(lines.at(-1)).toBe(`${item.markdown}Drop here:`);
    expect(lines.find((line) => line.startsWith("Below"))).toBe(belowLine.replace(item.markdown, ""));
    expect(lines.find((line) => line.startsWith("Above"))).toBe(`Above ${inline}`);
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    expect(await markdown(page)).toBe(source);
  });
}

test("pasting formatted text into the gap above a rule keeps the rule and one-step Undo", async ({ page }) => {
  const original = "Plain text before.\n\n---\n\nPlain text after.";
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(original);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.evaluate(() => {
    const content = document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } };
    const view = content.cmTile.view;
    view.dispatch({ selection: { anchor: view.state.doc.line(2).from } });
    const data = new DataTransfer();
    data.setData("text/plain", "**bold word**");
    data.setData("application/x-foldmark-markdown", "**bold word**");
    (content as unknown as HTMLElement).dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  });
  await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible();
  expect(await markdown(page)).toBe("Plain text before.\n**bold word**\n\n---\n\nPlain text after.");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(original);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await markdown(page)).toContain("**bold word**\n\n---");
});

test("dragging formatted text into the gap above a rule keeps a standalone separator", async ({ page }) => {
  const original = "Plain text before.\n\n---\n\nPlain text after.\n\n**bold word**";
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(original);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.evaluate(() => {
    const content = document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } };
    const walker = document.createTreeWalker(content as unknown as Node, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent?.indexOf("bold word") ?? -1;
      if (start < 0) { continue; }
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + "bold word".length);
      window.getSelection()?.removeAllRanges();
      window.getSelection()?.addRange(range);
      document.dispatchEvent(new Event("selectionchange"));
      break;
    }
  });
  await expect.poll(() => page.evaluate(() => window.getSelection()?.toString())).toBe("bold word");
  const from = await wordBox(page, "bold word", 0);
  const target = await page.evaluate(() => {
    const content = document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } };
    const view = content.cmTile.view;
    return view.coordsAtPos(view.state.doc.line(2).from);
  });
  if (!target) { throw new Error("Missing rule gap coordinates"); }
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.move(from.x + from.width / 2 + 8, from.y + from.height / 2, { steps: 4 });
  await page.mouse.move(target.left + 2, (target.top + target.bottom) / 2, { steps: 12 });
  await page.mouse.up();
  expect(await markdown(page)).toContain("Plain text before.\n**bold word**\n\n---");
  await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible();
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(original);
});
