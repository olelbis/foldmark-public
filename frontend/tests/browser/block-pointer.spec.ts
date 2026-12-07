// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const inline = "plain **bold** *italic* [link](https://example.com) tail";
const belowLine = `Below ${inline}`;
const cases = [
  { name: "plain text", visible: "plain", markdown: "plain" },
  { name: "bold", visible: "bold", markdown: "**bold**" },
  { name: "italic", visible: "italic", markdown: "*italic*" },
  { name: "link", visible: "link", markdown: "[link](https://example.com)" },
];
const blocks = [
  { name: "a read-only table", source: "| Column | Value |\n| --- | --- |\n| Table row | safe text |" },
  { name: "neighboring fenced code blocks", source: "```sh\nprintf first\n```\n```js\nconst second = 2;\n```" },
];

/** Load disposable source through Markdown and use the production Visual renderer. */
async function open(page: Page, source: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 1000 });
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(source);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
}

/** Screen rectangle of the nth visible occurrence of a word (0 = above the block, 1 = below). */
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

/** Read exact normalized Markdown after pointer edits and history commands. */
async function markdown(page: Page): Promise<string> {
  return page.evaluate(() => (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view.state.doc.toString());
}

for (const block of blocks) {
  const source = `Above ${inline}\n\n${block.source}\n\n${belowLine}\n\nSecond below paragraph\n\nDrop here:`;
for (const item of cases) {
  test(`clicking ${item.name} after ${block.name} places the caret in that text`, async ({ page }) => {
    await open(page, source);
    const box = await wordBox(page, item.visible, 1);
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    const caret = await selection(page);
    const start = source.indexOf(item.visible, source.indexOf("Below"));
    expect(caret.line).toBe(belowLine);
    expect(caret.from).toBeGreaterThanOrEqual(start);
    expect(caret.from).toBeLessThanOrEqual(start + item.visible.length);
  });

  test(`mouse-selecting ${item.name} after ${block.name} stays on its line`, async ({ page }) => {
    await open(page, source);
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

  test(`dragging ${item.name} after ${block.name} drops at the pointer with its Markdown`, async ({ page }) => {
    await open(page, source);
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

}


test("table and code spacing stay accurate when several blocks precede the pointer", async ({ page }) => {
  const table = blocks[0]!.source;
  const code = blocks[1]!.source;
  const source = `Above ${inline}\n\n${table}\n\n${code}\n\n${table}\n\n${belowLine}\n\nSecond below paragraph`;
  await open(page, source);
  await page.getByRole("textbox", { name: "Document", exact: true }).locator(".cm-line").filter({ hasText: "Below plain" }).scrollIntoViewIfNeeded();
  const box = await wordBox(page, "plain", 1);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  const caret = await selection(page);
  expect(caret.line).toBe(belowLine);
  await page.keyboard.insertText("Z");
  expect(await markdown(page)).toBe(source.slice(0, caret.from) + "Z" + source.slice(caret.from));
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(source);
});
