// SPDX-License-Identifier: GPL-3.0-only
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";

/** Load disposable source and select the requested task fragment in the real editor. */
async function openSelection(page: Page, source: string, text: string): Promise<void> {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/");
  await page.getByRole("button", { name: "Markdown", exact: true }).click();
  await page.getByRole("textbox", { name: "Markdown source", exact: true }).fill(source);
  await page.getByRole("button", { name: "Visual", exact: true }).click();
  await page.evaluate((text) => {
    const view = (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const from = view.state.doc.toString().indexOf(text);
    view.focus();
    view.dispatch({ selection: { anchor: from, head: from + text.length } });
  }, text);
}

/** Read authoritative Markdown rather than the rendered checkbox and hidden markers. */
async function markdown(page: Page): Promise<string> {
  return page.evaluate(() => (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view.state.doc.toString());
}

/** Drag selected visible text onto the first empty line after the After paragraph. */
async function dragToGap(page: Page, visible: string): Promise<void> {
  const boxes = await page.evaluate((visible) => {
    const content = document.querySelector(".cm-content")!;
    const view = (content as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    const walker = document.createTreeWalker(content, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const start = node.textContent?.indexOf(visible) ?? -1;
      if (start < 0) { continue; }
      const range = document.createRange();
      range.setStart(node, start);
      range.setEnd(node, start + visible.length);
      const rect = range.getBoundingClientRect();
      const gap = view.state.doc.toString().indexOf("After\n") + "After\n".length;
      const target = view.coordsAtPos(gap);
      if (!target) { throw new Error("Missing drop gap coordinates"); }
      return { from: { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 }, to: { x: target.left + 2, y: (target.top + target.bottom) / 2 } };
    }
    throw new Error(`Missing drag text: ${visible}`);
  }, visible);
  await page.mouse.move(boxes.from.x, boxes.from.y);
  await page.mouse.down();
  await page.waitForTimeout(150);
  await page.mouse.move(boxes.from.x + 8, boxes.from.y, { steps: 4 });
  await page.mouse.move(boxes.to.x, boxes.to.y, { steps: 12 });
  await page.mouse.up();
}

for (const rule of [false, true]) {
  for (const checked of [false, true]) {
    test(`a complete ${checked ? "checked" : "unchecked"} task moves with its checkbox ${rule ? "below a rule" : "without a rule"}`, async ({ page }) => {
      const task = `- [${checked ? "x" : " "}] Task with **bold** text.`;
      const source = `Before\n\n${rule ? "---\n\n" : ""}${task}\n\nAfter\n\n\nTarget paragraph`;
      await openSelection(page, source, task.slice(2));
      await dragToGap(page, "bold");
      const expected = source.replace(task, "").replace("After\n\n\n", `After\n${task}\n\n`);
      expect(await markdown(page)).toBe(expected);
      await expect(page.getByRole("checkbox", { name: "Task complete" })).toHaveCount(1);
      await expect(page.getByRole("checkbox", { name: "Task complete" })).toBeChecked({ checked });
      if (rule) { await expect(page.getByRole("separator", { name: "Horizontal rule" })).toBeVisible(); }
      await page.getByRole("button", { name: "Undo", exact: true }).click();
      expect(await markdown(page)).toBe(source);
      await page.getByRole("button", { name: "Redo", exact: true }).click();
      expect(await markdown(page)).toBe(expected);
      await page.getByRole("button", { name: "Markdown", exact: true }).click();
      expect(await markdown(page)).toBe(expected);
    });
  }
}

test("dragging only a formatted task fragment keeps the task prefix at its original location", async ({ page }) => {
  const source = "Before\n\n- [ ] Task with **bold** text.\n\nAfter\n\n\nTarget paragraph";
  await openSelection(page, source, "bold");
  await dragToGap(page, "bold");
  expect(await markdown(page)).toBe(source.replace("**bold**", "").replace("After\n\n\n", "After\n**bold**\n\n"));
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(source);
});


test("a selected nested task moves with its descendants and leaves its parent intact", async ({ page }) => {
  const task = "  - [x] Child **bold** text.\n    - [ ] Grandchild";
  const source = `Before\n\n- [ ] Parent\n${task}\n- [ ] Sibling\n\nAfter\n\n\nTarget paragraph`;
  await openSelection(page, source, task.slice(4));
  await dragToGap(page, "bold");
  expect(await markdown(page)).toBe(source.replace(task, "").replace("After\n\n\n", `After\n${task}\n\n`));
  await expect(page.getByRole("checkbox", { name: "Task complete" })).toHaveCount(4);
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  expect(await markdown(page)).toBe(source);
});

test("selecting a rendered task line includes its checkbox for the drag", async ({ page }) => {
  const task = "- [ ] Task with **bold** text.";
  const source = `Before\n\n${task}\n\nAfter\n\n\nTarget paragraph`;
  await openSelection(page, source, "bold");
  await page.evaluate(() => {
    const checkbox = document.querySelector(".fm-task-checkbox")!;
    const line = checkbox.closest(".cm-line")!;
    const range = document.createRange();
    range.selectNodeContents(line);
    range.setStartBefore(checkbox);
    window.getSelection()!.removeAllRanges();
    window.getSelection()!.addRange(range);
    document.dispatchEvent(new Event("selectionchange"));
  });
  await expect.poll(() => page.evaluate(() => {
    const view = (document.querySelector(".cm-content") as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    return view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
  })).toBe(task.slice(2));
  await dragToGap(page, "bold");
  expect(await markdown(page)).toBe(source.replace(task, "").replace("After\n\n\n", `After\n${task}\n\n`));
});


test("a cancelled task drag restores the original selection and exact source", async ({ page }) => {
  const source = "- [ ] Task with **bold** text.\n\nAfter";
  const selected = source.slice(2, source.indexOf("\n"));
  await openSelection(page, source, selected);
  const selection = await page.evaluate(() => {
    const content = document.querySelector(".cm-content")!;
    const view = (content as unknown as { cmTile: { view: import("@codemirror/view").EditorView } }).cmTile.view;
    content.dispatchEvent(new DragEvent("dragstart", { bubbles: true, dataTransfer: new DataTransfer() }));
    const expanded = view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to);
    content.dispatchEvent(new DragEvent("dragend", { bubbles: true }));
    return { expanded, restored: view.state.sliceDoc(view.state.selection.main.from, view.state.selection.main.to) };
  });
  expect(selection.expanded).toBe(source.split("\n")[0]);
  expect(selection.restored).toBe(selected);
  expect(await markdown(page)).toBe(source);
});
