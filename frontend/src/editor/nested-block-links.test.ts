// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { redo, undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { indentListItem, linkTarget } from "./commands";
import { documentState } from "./document";
import { visualFormatting } from "./visual";

/** Create a disposable Visual editor with a caret in a named linked list item. */
function editor(source: string, label: string): EditorView {
  const anchor = source.indexOf(label) + 1;
  const state = documentState(source, visualFormatting).update({ selection: { anchor } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("list links inside quotes", () => {
  it("uses the previous list marker width at an already nested depth", () => {
    const source = "> - Parent\n>   - Child\n>   - [Sibling](https://example.com/sibling)";
    const view = editor(source, "Sibling");
    try {
      expect(indentListItem(view, true)).toBe(true);
      expect(view.state.doc.toString()).toBe("> - Parent\n>   - Child\n>     - [Sibling](https://example.com/sibling)");
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });

  it("does not use a list in a different quote level as an indentation parent", () => {
    const source = "> - Parent\n> > - [Child](https://example.com/child)";
    const view = editor(source, "Child");
    try {
      expect(indentListItem(view, true)).toBe(false);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });

  it("indents a linked item and its child within the same quote, then restores both with Undo", () => {
    const source = "> - [Parent](https://example.com/parent)\n> - [Child](https://example.com/child)\n>   - [Grandchild](https://example.com/grandchild)\n> End";
    const indented = "> - [Parent](https://example.com/parent)\n>   - [Child](https://example.com/child)\n>     - [Grandchild](https://example.com/grandchild)\n> End";
    const view = editor(source, "Child");
    try {
      expect(indentListItem(view, true)).toBe(true);
      expect(view.state.doc.toString()).toBe(indented);
      expect(linkTarget(view.state)).toMatchObject({ label: "Child", url: "https://example.com/child" });
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
      redo(view);
      expect(view.state.doc.toString()).toBe(indented);
      expect(indentListItem(view, false)).toBe(true);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });
});
