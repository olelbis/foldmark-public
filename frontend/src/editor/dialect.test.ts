// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { EditorState, Transaction } from "@codemirror/state";
import { isolateHistory, redo, undo } from "@codemirror/commands";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { commonmarkLanguage, markdown } from "@codemirror/lang-markdown";
import { documentState, rawSource } from "./document";
import { normalizeSource } from "./source";
import { activeFormatting } from "./formatting";
import { visualProjection } from "./visual";

const fixtures = resolve(process.cwd(), "../testdata/markdown");

/** Compare syntax names and spans, including punctuation used by visual mode. */
function nodes(state: EditorState): string[] {
  if (!ensureSyntaxTree(state, state.doc.length, 1000)) { throw new Error("Could not finish fixture parse"); }
  const result: string[] = [];
  syntaxTree(state).iterate({ enter(node) { result.push(`${node.name}:${node.from}-${node.to}`); } });
  return result;
}

/** Compare displayed and hidden ranges without relying on internal decoration objects. */
function projection(state: EditorState): string[] {
  if (!ensureSyntaxTree(state, state.doc.length, 1000)) { throw new Error("Could not finish fixture parse"); }
  const result: string[] = [];
  const visual = visualProjection(state);
  for (const [kind, ranges] of [["display", visual.decorations], ["hidden", visual.hidden]] as const) {
    ranges.between(0, state.doc.length, (from, to, value) => {
      result.push(`${kind}:${from}-${to}:${value.spec.class ?? ""}:${value.spec.widget?.toDOM().textContent ?? ""}`);
    });
  }
  return result;
}

describe("GFM parser base", () => {
  for (const filename of readdirSync(fixtures).filter((file) => file.endsWith(".md"))) {
    it(`keeps existing parser, visual and formatting behavior for ${filename}`, () => {
      const source = readFileSync(join(fixtures, filename), "utf8");
      const previous = EditorState.create({ doc: normalizeSource(source), extensions: [markdown({ base: commonmarkLanguage })] });
      const next = documentState(source);
      expect(next.field(rawSource)).toBe(source);
      expect(nodes(next)).toEqual(nodes(previous));
      expect(projection(next)).toEqual(projection(previous));
      for (let offset = 0; offset <= next.doc.length; offset += 1) {
        const selection = { anchor: offset };
        expect(activeFormatting(next.update({ selection }).state)).toEqual(activeFormatting(previous.update({ selection }).state));
      }
    });

    it(`keeps Enter, Backspace and history predictable for ${filename}`, () => {
      const source = readFileSync(join(fixtures, filename), "utf8");
      let previous = EditorState.create({ doc: normalizeSource(source), extensions: [markdown({ base: commonmarkLanguage })] });
      let next = documentState(source);
      const target = {
        get state() { return next; },
        dispatch(transaction: Transaction) { next = transaction.state; },
      };
      const cursor = next.doc.line(1).to;
      const enter = { changes: { from: cursor, insert: "\n" }, annotations: isolateHistory.of("full"), userEvent: "input.type" };
      previous = previous.update(enter).state;
      target.dispatch(next.update(enter));
      const afterEnter = next.field(rawSource);
      expect(nodes(next)).toEqual(nodes(previous));
      expect(projection(next)).toEqual(projection(previous));

      const backspace = { changes: { from: cursor, to: cursor + 1 }, annotations: isolateHistory.of("full"), userEvent: "delete.backward" };
      previous = previous.update(backspace).state;
      target.dispatch(next.update(backspace));
      expect(nodes(next)).toEqual(nodes(previous));
      expect(projection(next)).toEqual(projection(previous));
      expect(next.field(rawSource)).toBe(source);
      expect(undo(target)).toBe(true);
      expect(next.field(rawSource)).toBe(afterEnter);
      expect(undo(target)).toBe(true);
      expect(next.field(rawSource)).toBe(source);
      expect(redo(target)).toBe(true);
      expect(next.field(rawSource)).toBe(afterEnter);
      expect(redo(target)).toBe(true);
      expect(next.field(rawSource)).toBe(source);
    });
  }

  it("recognizes GFM constructs and projects strikethrough, tasks and tables", () => {
    const source = "~~strike~~\n\n- [x] task\n\n| A | B |\n| - | - |\n| 1 | 2 |\n";
    const state = documentState(source);
    const parsed = nodes(state);
    expect(parsed.some((node) => node.startsWith("Strikethrough:"))).toBe(true);
    expect(parsed.some((node) => node.startsWith("TaskMarker:"))).toBe(true);
    expect(parsed.some((node) => node.startsWith("Table:"))).toBe(true);
    const hidden = visualProjection(state).hidden;
    for (const text of ["~~"]) {
      const from = source.indexOf(text);
      let overlaps = false;
      hidden.between(from, from + text.length, (start, end) => {
        if (start < from + text.length && end > from) { overlaps = true; }
      });
      expect(overlaps, `${text} must be hidden in Visual`).toBe(true);
    }
    const tableStart = source.indexOf("| A | B |");
    let tableHidden = false;
    hidden.between(tableStart, source.length, (start, end) => { tableHidden ||= start <= tableStart && end > tableStart; });
    expect(tableHidden).toBe(true);
    const task = source.indexOf("[x]");
    let taskHidden = false;
    hidden.between(task, task + 3, (start, end) => { taskHidden ||= start < task + 3 && end > task; });
    expect(taskHidden).toBe(true);
    expect(state.field(rawSource)).toBe(source);
  });
});
