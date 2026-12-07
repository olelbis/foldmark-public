// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

const table = "| Column | Value |\n| --- | --- |\n| Table row | safe text |";
const bold = "**bold word**";

/** Load disposable Markdown and activate the real Visual input extensions. */
async function open(page: Page, source: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 1100 });
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(source);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
}

/** Read the document source rather than rendered table cells or language labels. */
async function markdown(page: Page): Promise<string> {
  return page.evaluate(() => (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view.state.doc.toString());
}

/** Copy a visible formatted run through the production clipboard handler, then paste at a source position. */
async function copyPaste(page: Page, position: number, internal = true): Promise<void> {
  await page.evaluate(([position, internal]) => {
    const content = document.querySelector(".cm-content")!;
    const view = (content as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const word = view.state.doc.toString().indexOf("bold word");
    view.focus();
    view.dispatch({ selection: { anchor: word, head: word + "bold word".length } });
    const data = new DataTransfer();
    content.dispatchEvent(new ClipboardEvent("copy", { bubbles: true, cancelable: true, clipboardData: data }));
    if (!internal) { data.clearData("application/x-foldmark-markdown"); }
    view.dispatch({ selection: { anchor: position } });
    content.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData: data }));
  }, [position, internal] as const);
}

/** Move the selected formatted run with native browser dragging to a supplied screen point. */
async function dropWord(page: Page, target: { x: number; y: number }): Promise<void> {
  const from = await page.evaluate(() => {
    const content = document.querySelector(".cm-content")!;
    const view = (content as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const word = view.state.doc.toString().indexOf("bold word");
    view.focus();
    view.dispatch({ selection: { anchor: word, head: word + "bold word".length } });
    const strong = content.querySelector(".fm-strong")!;
    const rect = strong.getBoundingClientRect();
    return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
  });
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.move(from.x + 8, from.y, { steps: 4 });
  await page.mouse.move(target.x, target.y, { steps: 12 });
  await page.mouse.up();
}

test("copy/paste directly after a table keeps the copied paragraph outside its rows", async ({ page }) => {
  const source = `${table}\n\nAfter\n\n${bold}`;
  await open(page, source);
  await copyPaste(page, table.length + 1);
  const expected = `${table}\n\n${bold}\nAfter\n\n${bold}`;
  expect(await markdown(page)).toBe(expected);
  await expect(page.locator(".fm-table-panel tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(source);
  await page.getByRole("button", { name: "Redo", exact: true }).click();
  expect(await markdown(page)).toBe(expected);
});

test("a real drop immediately after a table preserves the separator and one-step Undo", async ({ page }) => {
  const source = `${table}\n\nAfter\n\n${bold}`;
  await open(page, source);
  const target = await page.evaluate(position => {
    const view = (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const rect = view.coordsAtPos(position)!;
    return { x: rect.left + 2, y: (rect.top + rect.bottom) / 2 };
  }, table.length + 1);
  await dropWord(page, target);
  expect(await markdown(page)).toBe(`${table}\n\n${bold}\nAfter\n\n`);
  await expect(page.locator(".fm-table-panel tbody tr")).toHaveCount(1);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(source);
});

for (const language of ["js", ""]) {
  for (const gap of ["", "\n"]) {
    for (const target of ["language", "closing fence", "panel gap"]) {
      test(`dropping onto ${target} of ${language || "Code"} between code blocks ${gap ? "with a source gap" : "without a source gap"} preserves both fences and the drag source`, async ({ page }) => {
        const source = `Before\n\n\`\`\`sh\nprintf first\n\`\`\`\n${gap}\`\`\`${language}\nconst second = 2;\n\`\`\`\n\n${bold}`;
        await open(page, source);
        const box = target === "language" ? await page.locator(".fm-code-language").nth(1).boundingBox()
          : target === "closing fence" ? await page.locator(".fm-code-end").first().boundingBox()
          : await page.locator(".fm-code-start").nth(1).boundingBox();
        if (!box) { throw new Error("Missing code boundary"); }
        await dropWord(page, { x: box.x + 5, y: target === "panel gap" ? box.y + 3 : box.y + box.height / 2 });
        expect(await markdown(page)).toBe(source);
        await expect(page.locator(".fm-code-language")).toHaveCount(2);
        await expect(page.locator(".fm-code-language").nth(1)).toContainText(language || "Code");
        await expect(page.locator(".fm-strong")).toContainText("bold word");
      });
    }
  }

}

test("copy/paste onto a language label or protected code gap makes no change", async ({ page }) => {
  const source = `\`\`\`sh\nprintf first\n\`\`\`\n\n\`\`\`js\nconst second = 2;\n\`\`\`\n\n${bold}`;
  await open(page, source);
  for (const position of [source.indexOf("js"), source.indexOf("```", source.indexOf("first")) + 4]) {
    await copyPaste(page, position);
    expect(await markdown(page)).toBe(source);
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
});


test("plain clipboard text after a table also retains the paragraph boundary", async ({ page }) => {
  const source = `${table}\n\nAfter\n\n${bold}`;
  await open(page, source);
  await copyPaste(page, table.length + 1, false);
  expect(await markdown(page)).toBe(`${table}\n\n${bold}\nAfter\n\n${bold}`);
  await expect(page.locator(".fm-table-panel tbody tr")).toHaveCount(1);
});
