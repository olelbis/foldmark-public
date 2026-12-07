// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { EditorState, Transaction } from "@codemirror/state";
import { undo, redo, isolateHistory, historyField } from "@codemirror/commands";
import { documentState, rawSource } from "./document";
import { normalizeSource } from "./source";

describe("exact-source history", () => {
  it("preserves source over selection-only and presentation-only transactions", () => {
    const original = "\ufeff# Café\r\n\n__strong__\r";
    let state = documentState(original);
    state = state.update({ selection: { anchor: 5 } }).state;
    expect(state.field(rawSource)).toBe(original);
    expect(state.doc.toString()).toBe(normalizeSource(original));
  });

  it("restores removed mixed line endings and BOM through undo and redo", () => {
    const original = "\ufeff# Café 🦊\r\n\n__strong__\r\n::: custom\n";
    let state = documentState(original);
    const target = {
      get state() { return state; },
      dispatch(transaction: Transaction) { state = transaction.state; },
    };
    target.dispatch(state.update({ changes: { from: 0, to: state.doc.length, insert: "Replacement\n" }, annotations: isolateHistory.of("full"), userEvent: "input" }));
    const changed = state.field(rawSource);
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(original);
    expect(redo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(changed);
  });

  it("handles multiple grouped edits without losing exact original bytes", () => {
    const original = "one\r\ntwo\nthree\r\n";
    let state = documentState(original);
    const target = {
      get state() { return state; },
      dispatch(transaction: Transaction) { state = transaction.state; },
    };
    target.dispatch(state.update({ changes: { from: 1, insert: "A" }, userEvent: "input.type" }));
    target.dispatch(state.update({ changes: { from: 2, insert: "B" }, userEvent: "input.type" }));
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(original);
    expect(redo(target)).toBe(true);
    expect(state.field(rawSource)).toBe("oABne\r\ntwo\nthree\r\n");
  });

  it("keeps one raw snapshot for a joined typing run and restores it after a selection split", () => {
    const original = "base\r\n";
    let state = documentState(original);
    const target = {
      get state() { return state; },
      dispatch(transaction: Transaction) { state = transaction.state; },
    };
    let cursor = 4;
    for (let index = 0; index < 20; index += 1) {
      target.dispatch(state.update({ changes: { from: cursor, insert: "x" }, userEvent: "input.type" }));
      cursor += 1;
    }
    const history = state.field(historyField) as { done: { effects?: unknown[] }[] };
    expect(history.done.at(-1)?.effects).toHaveLength(1);
    const typed = state.field(rawSource);
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(original);
    expect(redo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(typed);

    target.dispatch(state.update({ selection: { anchor: 1 } }));
    const atLineEnd = typed.indexOf("\r");
    target.dispatch(state.update({ changes: { from: atLineEnd, insert: "Y" }, userEvent: "input.type" }));
    expect(state.field(rawSource)).toBe(`${typed.slice(0, atLineEnd)}Y${typed.slice(atLineEnd)}`);
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(typed);
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe(original);
  });
});


it("initializes a standalone source field without an import override", () => {
  const state = EditorState.create({ doc: "# Plain\n", extensions: [rawSource] });
  expect(state.field(rawSource)).toBe("# Plain\n");
});

it("fails closed when a malformed history transaction diverges from its raw snapshot", () => {
  let state = documentState("original\r\n");
  state = state.update({ changes: { from: 0, insert: "X" }, userEvent: "input" }).state;
  const target = {
    get state() { return state; },
    dispatch(transaction: Transaction) {
      expect(() => state.update({
        changes: { from: 0, to: state.doc.length, insert: "unrelated" },
        effects: transaction.effects,
      }).state.field(rawSource)).toThrow("history diverged");
    },
  };
  expect(undo(target)).toBe(true);
  expect(state.field(rawSource)).toBe("Xoriginal\r\n");
});
