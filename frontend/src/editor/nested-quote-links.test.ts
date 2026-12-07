// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { redo, undo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { documentState } from "./document";
import { applyLink, linkTarget, toggleQuote } from "./commands";
import { visualFormatting } from "./visual";

/** Build a disposable Visual editor with a caret inside the requested text. */
function editor(source: string, text: string): EditorView {
  const anchor = source.indexOf(text) + 1;
  const state = documentState(source, visualFormatting).update({ selection: { anchor } }).state;
  return new EditorView({ state, parent: document.createElement("div") });
}

describe("nested quote and link editing", () => {
  it("removes one nested quote level without splitting its parent and restores it with Undo", () => {
    const source = "> Parent\n> > [Guide](https://example.com/old)\n> After";
    const view = editor(source, "Guide");
    try {
      toggleQuote(view);
      expect(view.state.doc.toString()).toBe("> Parent\n> [Guide](https://example.com/old)\n> After");
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
      redo(view);
      expect(view.state.doc.toString()).toBe("> Parent\n> [Guide](https://example.com/old)\n> After");
    } finally { view.destroy(); }
  });

  it("edits a link inside a nested quote without changing markers or nearby source", () => {
    const source = "> Parent\n> > [Guide](https://example.com/old)\n> After";
    const view = editor(source, "Guide");
    try {
      const target = linkTarget(view.state);
      expect(target).toMatchObject({ label: "Guide", url: "https://example.com/old" });
      applyLink(view, target, "Guide", "https://example.com/new");
      expect(view.state.doc.toString()).toBe(source.replace("/old", "/new"));
      undo(view);
      expect(view.state.doc.toString()).toBe(source);
    } finally { view.destroy(); }
  });
});
