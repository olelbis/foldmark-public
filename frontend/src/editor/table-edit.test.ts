// SPDX-License-Identifier: GPL-3.0-only
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";
import { undo, redo, undoDepth } from "@codemirror/commands";
import { documentState, rawSource } from "./document";
import { visualFormatting } from "./visual";
import { editableTable, applyTableCell } from "./table-edit";

const views: EditorView[] = [];
/** Use the actual Visual guards and raw-source history for every committed table edit. */
function editor(source: string): EditorView {
  const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.body });
  views.push(view); return view;
}
afterEach(() => { for (const view of views.splice(0)) { view.destroy(); } });

describe("controlled table edits", () => {
  it("edits one cell and alignment as one exact BOM/mixed-ending Undo event", () => {
    const original = "\ufeffBefore\r\n\r\n| A  | B |\n| :----  | ---: |\r\n| x  | y |\r\n\r\nAfter 🦊\n";
    const view = editor(original);
    const from = view.state.doc.toString().indexOf("| A");
    expect(applyTableCell(view, { tableFrom: from, row: 1, column: 0 }, "日本 **ready**", "center")).toBe(true);
    const expected = original.replace(":----  ", ":----:  ").replace("x  |", "日本 **ready**  |");
    expect(view.state.field(rawSource)).toBe(expected);
    expect(undoDepth(view.state)).toBe(1);
    undo(view); expect(view.state.field(rawSource)).toBe(original);
    redo(view); expect(view.state.field(rawSource)).toBe(expected);
    expect(applyTableCell(view, { tableFrom: from, row: 1, column: 0 }, "日本 **ready**", "center")).toBe(false);
    expect(undoDepth(view.state)).toBe(1);
    // Ordinary typing/transfer inside the atomic table remains blocked.
    const before = view.state.field(rawSource);
    view.dispatch({ changes: { from: from + 3, insert: "blocked" }, userEvent: "input.type" });
    expect(view.state.field(rawSource)).toBe(before);
  });

  it("retains empty positions, escaped pipes, ragged and extra cells without shifting columns", () => {
    const source = "| A |  | C |\n| --- | --- | --- |\n| | b\\|c | |\n| lone |\n| a | b | c | extra |";
    const view = editor(source);
    const table = editableTable(view.state, 0)!;
    expect(table.rows.map(row => row.length)).toEqual([3, 3, 1, 4]);
    expect(table.rows[1]!.map(cell => view.state.doc.sliceString(cell.from, cell.to))).toEqual(["", "b\\|c", ""]);
    expect(applyTableCell(view, { tableFrom: 0, row: 1, column: 0 }, "new | pipe", "")).toBe(true);
    expect(view.state.field(rawSource)).toBe(source.replace("| | b", "| new \\| pipe| b"));
    expect(applyTableCell(view, { tableFrom: 0, row: 0, column: 1 }, "Header", "right")).toBe(true);
    expect(editableTable(view.state, 0)!.alignment).toEqual(["", "right", ""]);
    expect(view.state.doc.toString()).toContain("| lone |\n| a | b | c | extra |");
  });

  it("changes alignment markers only, retaining optional pipes, quotes and inline source", () => {
    const original = "> A|B\r\n> :----|---:\r\n> *x*|`y`\r\n\r\nOutside";
    const view = editor(original);
    const target = { tableFrom: 2, row: 0, column: 0 };
    expect(applyTableCell(view, target, "A", "")).toBe(true);
    expect(view.state.field(rawSource)).toBe(original.replace(":----", "----"));
    expect(applyTableCell(view, target, "A", "left")).toBe(true);
    expect(view.state.field(rawSource)).toBe(original);
    expect(applyTableCell(view, target, "A", "right")).toBe(true);
    expect(view.state.field(rawSource)).toBe(original.replace(":----", "----:"));
    undo(view); expect(view.state.field(rawSource)).toBe(original);
  });

  it("rejects structural loss, multiline, stale cells, bad alignment and read-only edits", () => {
    const source = "A|B\n---|---\nx|y\n\nAfter";
    const view = editor(source);
    const target = { tableFrom: 0, row: 1, column: 0 };
    expect(() => applyTableCell(view, target, "new\nrow", "")).toThrow("one line");
    expect(() => applyTableCell(view, target, "x", "invalid" as "left")).toThrow("alignment");
    expect(() => applyTableCell(view, { ...target, row: 30 }, "x", "")).toThrow("changed");
    expect(() => applyTableCell(view, target, "x\\", "")).toThrow("structure");
    expect(view.state.field(rawSource)).toBe(source);
    expect(undoDepth(view.state)).toBe(0);
    view.setState(documentState(source, [visualFormatting, EditorState.readOnly.of(true)]));
    expect(applyTableCell(view, target, "new", "")).toBe(false);
    expect(editableTable(view.state, source.length)).toBeNull();
    expect(editableTable(documentState("not a table"), 0)).toBeNull();
  });

  it("escapes only unescaped pipes and keeps code, links, HTML and deletion local", () => {
    const source = "| A | B |\n| --- | --- |\n| old | keep |";
    const view = editor(source); const target = { tableFrom: 0, row: 1, column: 0 };
    expect(applyTableCell(view, target, "`a|b` [x](https://example.com/a\\|b) <img src=x>", "")).toBe(true);
    expect(view.state.doc.toString()).toContain("`a\\|b` [x](https://example.com/a\\|b) <img src=x>");
    expect(document.querySelector(".fm-table-panel code")?.textContent).toBe("a|b");
    expect(document.querySelector(".fm-table-panel img")).toBeNull();
    expect(document.querySelector(".fm-table-panel a")).toBeNull();
    expect(applyTableCell(view, target, "", "")).toBe(true);
    expect(view.state.doc.toString()).toContain("|  | keep |");
    undo(view); undo(view); expect(view.state.field(rawSource)).toBe(source);
  });
});
