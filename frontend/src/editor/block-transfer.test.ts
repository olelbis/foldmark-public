// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { syntaxTree } from "@codemirror/language";
import { documentState, rawSource } from "./document";
import { visualFormatting } from "./visual";
import { visualInput } from "./input";

const table = "| Column | Value |\n| --- | --- |\n| Table row | safe text |";
const formatted = "**bold word**";

/** Create an isolated Visual editor with the real transaction filters and history. */
function visual(source: string): EditorView {
  return new EditorView({ state: documentState(source, [visualFormatting, visualInput(() => {})]), parent: document.body });
}

for (const event of ["input.paste", "move.drop", "input.drop", "copy.drop"]) {
  describe(`Visual block boundaries for ${event}`, () => {
    it("keeps transferred prose outside the table and restores exact source with Undo/Redo", () => {
      const source = `${table}\n\nAfter\n\n${formatted}`;
      const view = visual(source);
      try {
        const gap = table.length + 1;
        const changes = [{ from: gap, to: gap, insert: formatted }];
        if (event === "move.drop") { changes.push({ from: source.lastIndexOf(formatted), to: source.length, insert: "" }); }
        view.dispatch({ changes, userEvent: event });
        const expected = `${table}\n\n${formatted}\nAfter\n\n${event === "move.drop" ? "" : formatted}`;
        expect(view.state.field(rawSource)).toBe(expected);
        let rows = 0;
        syntaxTree(view.state).iterate({ enter(node) { if (node.name === "TableRow") { rows += 1; } } });
        expect(rows).toBe(1);
        expect(undo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(source);
        expect(redo(view)).toBe(true);
        expect(view.state.field(rawSource)).toBe(expected);
      } finally { view.destroy(); }
    });

    it("does not add a second separator when the inserted text already begins with a blank line", () => {
      const source = `${table}\n\nAfter`;
      const view = visual(source);
      try {
        view.dispatch({ changes: { from: table.length + 1, insert: `\n${formatted}` }, userEvent: event });
        expect(view.state.field(rawSource)).toBe(`${table}\n\n${formatted}\nAfter`);
      } finally { view.destroy(); }
    });

    it("rejects insertion on either fence line, its language, and protected inter-code gaps without losing the source", () => {
      for (const gap of ["", "\n", "\n\n"]) {
        const source = `Intro\n\n\`\`\`sh\nprintf first\n\`\`\`\n${gap}\`\`\`js\nconst second = 2;\n\`\`\`\n\n${formatted}`;
        const positions = [source.indexOf("sh"), source.indexOf("js"), source.indexOf("```", source.indexOf("first")), source.indexOf("```", source.indexOf("second")) + 3];
        if (gap) { positions.push(source.indexOf("```", source.indexOf("first")) + 4); }
        for (const position of positions) {
          const view = visual(source);
          try {
            const changes = [{ from: position, to: position, insert: formatted }];
            if (event === "move.drop") { changes.push({ from: source.lastIndexOf(formatted), to: source.length, insert: "" }); }
            view.dispatch({ changes, userEvent: event });
            expect(view.state.field(rawSource)).toBe(source);
            expect(undo(view)).toBe(false);
          } finally { view.destroy(); }
        }
      }
    });
  });
}

it("preserves raw BOM/CRLF and unrelated content when pasting directly after a table", () => {
  const source = `\uFEFF${table.replaceAll("\n", "\r\n")}\r\n\r\nAfter\n::: unknown`;
  const view = visual(source);
  try {
    view.dispatch({ changes: { from: table.length + 1, insert: formatted }, userEvent: "input.paste" });
    expect(view.state.field(rawSource)).toBe(`\uFEFF${table.replaceAll("\n", "\r\n")}\r\n\r\n${formatted}\r\nAfter\n::: unknown`);
    expect(undo(view)).toBe(true);
    expect(view.state.field(rawSource)).toBe(source);
  } finally { view.destroy(); }
});

it("keeps intentional source-mode table rows and fence language edits available", () => {
  let state = documentState(`${table}\n\nAfter`);
  state = state.update({ changes: { from: table.length + 1, insert: "Intentional row" }, userEvent: "input.paste" }).state;
  expect(state.field(rawSource)).toBe(`${table}\nIntentional row\nAfter`);
  state = documentState("```js\ncode\n```");
  state = state.update({ changes: { from: 3, to: 5, insert: "sh" }, userEvent: "input.drop" }).state;
  expect(state.field(rawSource)).toBe("```sh\ncode\n```");
});


it("keeps table endpoints immutable during a move and does not lose its source", () => {
  const source = `${table}\n\n${formatted}`;
  for (const position of [0, table.length]) {
    const view = visual(source);
    try {
      view.dispatch({ changes: [{ from: position, insert: formatted }, { from: source.lastIndexOf(formatted), to: source.length }], userEvent: "move.drop" });
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  }
});

it("allows literal code-body paste and ordinary edits outside transfer events", () => {
  const source = "```js\ncode\n```\n\nAfter";
  const view = visual(source);
  try {
    view.dispatch({ changes: { from: source.indexOf("code"), insert: "literal " }, userEvent: "input.paste" });
    expect(view.state.field(rawSource)).toBe(source.replace("code", "literal code"));
    expect(undo(view)).toBe(true);
    view.dispatch({ changes: { from: source.length, insert: "!" }, userEvent: "input.type" });
    expect(view.state.field(rawSource)).toBe(source + "!");
  } finally { view.destroy(); }
});

it("preserves a table separator at EOF and handles whitespace and multi-line paste", () => {
  for (const [gap, inserted] of [["", formatted], ["  ", `${formatted}\nSecond line`]]) {
    const source = `${table}\n${gap}`;
    const view = visual(source);
    try {
      view.dispatch({ changes: { from: table.length + 1 + gap!.length, insert: inserted }, userEvent: "input.paste" });
      expect(view.state.field(rawSource)).toBe(`${table}\n\n${gap}${inserted}`);
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source);
    } finally { view.destroy(); }
  }
});
