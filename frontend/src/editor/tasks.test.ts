// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { redo, undo } from "@codemirror/commands";
import type { Transaction } from "@codemirror/state";
import { documentState, rawSource } from "./document";
import { preserveTaskOnDelete } from "./tasks";

describe("source task marker deletion", () => {
  it("turns a deleted checked glyph into an unchecked task in one undo step", () => {
    let state = documentState("- [x] done\r\n- [ ] next", preserveTaskOnDelete);
    const target = {
      get state() { return state; },
      dispatch(transaction: Transaction) { state = transaction.state; },
    };
    target.dispatch(state.update({ changes: { from: 3, to: 4 }, selection: { anchor: 3 }, userEvent: "delete.backward" }));
    expect(state.field(rawSource)).toBe("- [ ] done\r\n- [ ] next");
    expect(undo(target)).toBe(true);
    expect(state.field(rawSource)).toBe("- [x] done\r\n- [ ] next");
    expect(redo(target)).toBe(true);
    expect(state.field(rawSource)).toBe("- [ ] done\r\n- [ ] next");
  });

  it("leaves unrelated brackets and removal of the whole marker unchanged", () => {
    let state = documentState("text [x] here\n- [x] task", preserveTaskOnDelete);
    state = state.update({ changes: { from: 6, to: 7 }, userEvent: "delete.forward" }).state;
    expect(state.field(rawSource)).toBe("text [] here\n- [x] task");
    const marker = state.doc.toString().indexOf("[x] task");
    state = state.update({ changes: { from: marker, to: marker + 3 }, userEvent: "delete.forward" }).state;
    expect(state.field(rawSource)).toBe("text [] here\n-  task");
  });

  it("also preserves an unchecked marker when Delete removes an uppercase X", () => {
    let state = documentState("1. [X] Review", preserveTaskOnDelete);
    state = state.update({ changes: { from: 4, to: 5 }, userEvent: "delete.forward" }).state;
    expect(state.field(rawSource)).toBe("1. [ ] Review");
  });
});
