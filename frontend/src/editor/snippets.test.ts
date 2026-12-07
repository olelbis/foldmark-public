// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { EditorState, StateEffect } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { documentState, rawSource } from "./document";
import { normalizeSource, maxMarkdownBytes } from "./source";
import { insertMarkdownSnippet } from "./snippets";
import { visualFormatting } from "./visual";
import { visualInput } from "./input";

/** Create a disposable editor with the production Visual guards when requested. */
function editor(source: string, visual = true): EditorView {
  return new EditorView({ state: documentState(source, visual ? [visualFormatting, visualInput(() => {})] : []), parent: document.body });
}

describe("portable Markdown snippet insertion", () => {
  it("replaces the selection in one Undo step while preserving unrelated BOM and mixed newlines", () => {
    const source = "\ufeffBefore\r\n\r\nold\r\n\r\n::: untouched\n";
    const view = editor(source);
    try {
      const from = normalizeSource(source).indexOf("old");
      view.dispatch({ selection: { anchor: from, head: from + 3 } });
      expect(insertMarkdownSnippet(view, "\ufeff# Café 🦊\n\n- [ ] Check", true)).toBe("inserted");
      const inserted = "\ufeffBefore\r\n\r\n# Café 🦊\r\n\r\n- [ ] Check\r\n\r\n::: untouched\n";
      expect(view.state.field(rawSource)).toBe(inserted);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
      expect(redo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(inserted);
    } finally { view.destroy(); }
  });

  it("replaces complete visible inline formatting without leaving its hidden delimiters", () => {
    const view = editor("Before **old** after");
    try {
      view.dispatch({ selection: { anchor: 9, head: 12 } });
      expect(insertMarkdownSnippet(view, "*new*", true)).toBe("inserted");
      expect(view.state.field(rawSource)).toBe("Before *new* after");
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe("Before **old** after");
    } finally { view.destroy(); }
  });

  it("retains the table separator rather than absorbing a snippet as a new table row", () => {
    const table = "| A |\n| --- |\n| row |";
    const view = editor(`${table}\n\nAfter`);
    try {
      view.dispatch({ selection: { anchor: table.length + 1 } });
      expect(insertMarkdownSnippet(view, "**Text**", true)).toBe("inserted");
      expect(view.state.field(rawSource)).toBe(`${table}\n\n**Text**\nAfter`);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(`${table}\n\nAfter`);
      view.dispatch({ selection: { anchor: 0 } });
      expect(insertMarkdownSnippet(view, "No", true)).toBe("blocked");
    } finally { view.destroy(); }
  });

  it("rejects Visual code-body insertion but permits deliberate literal source-mode insertion", () => {
    const source = "```js\ncode\n```";
    for (const visual of [true, false]) {
      const view = editor(source, visual);
      try {
        view.dispatch({ selection: { anchor: source.indexOf("code") } });
        expect(insertMarkdownSnippet(view, "**literal**", visual)).toBe(visual ? "code" : "inserted");
        expect(view.state.field(rawSource)).toBe(visual ? source : source.replace("code", "**literal**code"));
      } finally { view.destroy(); }
    }
  });

  it("leaves protected code gaps, empty files and a read-only editor unchanged", () => {
    const source = "```sh\na\n```\n\n```js\nb\n```";
    const view = editor(source);
    try {
      expect(insertMarkdownSnippet(view, "\ufeff", true)).toBe("empty");
      view.dispatch({ selection: { anchor: source.indexOf("\n\n") + 1 } });
      expect(insertMarkdownSnippet(view, "No", true)).toBe("blocked");
      expect(view.state.field(rawSource)).toBe(source);
      view.dispatch({ effects: StateEffect.appendConfig.of(EditorState.readOnly.of(true)) });
      expect(insertMarkdownSnippet(view, "No", true)).toBe("blocked");
      expect(undo(view)).toBe(false);
    } finally { view.destroy(); }
  });

  it("rejects a combined UTF-8 document over 2 MiB without changing history", () => {
    const source = "x".repeat(maxMarkdownBytes - 1);
    const view = editor(source, false);
    try {
      expect(insertMarkdownSnippet(view, "🦊", false)).toBe("limit");
      expect(view.state.field(rawSource)).toBe(source);
      expect(undo(view)).toBe(false);
    } finally { view.destroy(); }
  });
});
