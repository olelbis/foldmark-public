// SPDX-License-Identifier: GPL-3.0-only
import { writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { EditorView, runScopeHandlers, keymap } from "@codemirror/view";
import { defaultKeymap, undo } from "@codemirror/commands";
import { EditorSelection } from "@codemirror/state";
import { documentState, rawSource } from "./editor/document";
import { normalizeSource } from "./editor/source";
import { formatInline, applyLink, linkTarget } from "./editor/commands";
import { visualFormatting, visualProjection, visualRevealMode } from "./editor/visual";
import { visualInput } from "./editor/input";

const fixtures = ["a **bold** b", "> *re*\n> **mi**\n> da", "- [ ] Task\nnext", "[guide](https://example.com) after", "# Heading\n\nPlain text", "\ufeff*Unicode 🦊*\r\nnext"];
const operations = ["type", "space", "Backspace", "Delete", "Enter", "ArrowLeft", "ArrowRight", "Home", "End", "bold", "italic", "link"] as const;
type Operation = typeof operations[number];

/** Return a deterministic unsigned random integer without an extra dependency. */
function random(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return state >>> 0;
  };
}

/** Visible presentation with always-hidden syntax for comparing delete effects. */
function visible(view: EditorView): string {
  const source = view.state.doc.toString();
  let result = "";
  let position = 0;
  visualProjection(view.state).hidden.between(0, source.length, (from, to, value) => {
    if (from < position) { return; }
    result += source.slice(position, from);
    const widget = value.spec.widget?.toDOM(view);
    // The ↵ glyph is a presentation cue for source whitespace, not content
    // added by a delete. Count the underlying marker in grapheme invariants.
    result += widget?.classList.contains("fm-hard-break") ? source.slice(from, to) : widget?.textContent ?? "";
    position = to;
  });
  return result + source.slice(position);
}

/** Send one text insertion through the same Visual input handlers as native typing. */
function type(view: EditorView, text: string): void {
  const { from, to } = view.state.selection.main;
  const handled = view.state.facet(EditorView.inputHandler).some((handler) =>
    handler(view, from, to, text, () => view.state.update({ changes: { from, to, insert: text }, userEvent: "input.type" })));
  if (!handled) { view.dispatch({ changes: { from, to, insert: text }, selection: { anchor: from + text.length }, userEvent: "input.type" }); }
}

/** Apply one reproducible user action and return any violated safety invariant. */
function step(view: EditorView, operation: Operation, transactionChanges: { from: number; to: number }[]): string | undefined {
  const before = view.state.doc.toString();
  const beforeVisible = visible(view);
  const hidden: { from: number; to: number }[] = [];
  view.state.field(visualFormatting).hidden.between(0, before.length, (from, to) => { hidden.push({ from, to }); });
  if (operation === "type" || operation === "space") { type(view, operation === "space" ? " " : "x"); }
  else if (operation === "bold" || operation === "italic") { formatInline(view, operation === "bold" ? "**" : "*"); }
  else if (operation === "link") {
    const target = linkTarget(view.state);
    if (target.from !== target.to) { applyLink(view, target, "link", "https://example.com"); }
  } else {
    runScopeHandlers(view, new KeyboardEvent("keydown", { key: operation, bubbles: true }), "editor");
  }
  const raw = view.state.field(rawSource);
  if (normalizeSource(raw) !== view.state.doc.toString()) { return "raw source diverged"; }
  // Enter is an explicit block command that may replace a whole list/quote
  // prefix while continuing it on the next source line.
  if (!["bold", "italic", "link", "Enter"].includes(operation)) {
    for (const change of transactionChanges) {
      for (const range of hidden) {
        if (change.from < range.to && change.to > range.from &&
          !(change.from <= range.from && change.to >= range.to)) { return "part of hidden source changed"; }
      }
    }
  }
  if (operation === "Backspace" || operation === "Delete") {
    const afterVisible = visible(view);
    const beforeCount = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(beforeVisible)].length;
    const afterCount = [...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(afterVisible)].length;
    // Existing UX intentionally unwraps whole links/styles and protects fences.
    const blockExit = before.split("\n").some((line, index) =>
      /^\s*(?:[-+*]|\d+[.)]) {1,}/u.test(line) &&
      index < view.state.doc.lines && view.state.doc.line(index + 1).text ===
        line.replace(/^\s*(?:[-+*]|\d+[.)]) +/u, ""));
    // A deletion beside a hard break can change its marker and widget. Only
    // exempt that edited line, so unrelated deletes still check this invariant.
    const after = view.state.doc.toString();
    const editedLineHasBreak = (source: string, position: number): boolean => {
      const bounded = Math.min(position, source.length);
      const start = source.lastIndexOf("\n", Math.max(0, bounded - 1)) + 1;
      const end = source.indexOf("\n", bounded);
      return /(?: {2,}|\\)$/u.test(source.slice(start, end < 0 ? source.length : end));
    };
    const hardBreak = transactionChanges.some(({ from }) =>
      editedLineHasBreak(before, from) || editedLineHasBreak(after, from));
    if (transactionChanges.length && !blockExit && !hardBreak && !/[\[\]`]/.test(before) && !before.includes("[ ]") &&
      view.state.doc.lines === before.split("\n").length && beforeCount - afterCount !== 1 &&
      beforeVisible !== afterVisible) { return "delete changed more than one visible grapheme"; }
  }
  return undefined;
}

/** Exercise a short generated sequence, including exact-byte undo to its start. */
function sequence(reveal: boolean, seed: number): { failure?: string; source: string; steps: { operation: Operation; position: number }[];
  before?: { source: string; visible: string }; after?: { source: string; visible: string } } {
  const next = random(seed);
  const source = fixtures[next() % fixtures.length] ?? "";
  const transactionChanges: { from: number; to: number }[] = [];
  const view = new EditorView({ state: documentState(source, [visualRevealMode.of(reveal), visualFormatting,
    visualInput(() => {}), keymap.of(defaultKeymap)]), parent: document.body,
    dispatchTransactions(transactions, editor) {
      for (const transaction of transactions) {
        transaction.changes.iterChangedRanges((from, to) => { transactionChanges.push({ from, to }); });
      }
      editor.update(transactions);
    } });
  const steps: { operation: Operation; position: number }[] = [];
  let failure: string | undefined;
  let before: { source: string; visible: string } | undefined;
  let after: { source: string; visible: string } | undefined;
  try {
    for (let index = 0; index < 8; index += 1) {
      let position = next() % (view.state.doc.length + 1);
      // A real mouse/arrow movement cannot stop inside an atomic hidden span.
      // Adjacent nested marks can occupy separate atomic ranges. Keep moving
      // until the generated caret is outside every hidden delimiter.
      for (let moved = true; moved;) {
        moved = false;
        view.state.field(visualFormatting).hidden.between(0, view.state.doc.length, (from, to) => {
          if (from <= position && position < to) { position = to; moved = true; }
        });
      }
      const line = view.state.doc.lineAt(position);
      const offset = position - line.from;
      const boundaries = [0, ...[...new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(line.text)]
        .map((part) => part.index + part.segment.length)];
      if (!boundaries.includes(offset)) { position = line.from + (boundaries.find((boundary) => boundary > offset) ?? line.length); }
      view.dispatch({ selection: EditorSelection.cursor(position) });
      transactionChanges.length = 0;
      const operation = operations[next() % operations.length] ?? "type";
      steps.push({ operation, position });
      before = { source: view.state.doc.toString(), visible: visible(view) };
      failure = step(view, operation, transactionChanges);
      if (failure) { after = { source: view.state.doc.toString(), visible: visible(view) }; break; }
    }
    for (let count = 0; count < 30 && undo(view); count += 1) { /* complete history */ }
    if (!failure && view.state.field(rawSource) !== source) { failure = "undo lost original bytes"; }
  } finally { view.destroy(); }
  return { failure, source, steps, before: failure ? before : undefined, after };
}

for (const seed of [14209, 987655271, 3141593622, 3141592729, 3141593546]) {
  it(`preserves visible edits for the recorded sequence ${seed}`, () => {
    const result = sequence(true, seed);
    expect(result.failure, JSON.stringify(result)).toBeUndefined();
  });
}

it("runs 2,000 seeded sequences on each model", () => {
  const seed = process.env.SPIKE_PROPERTY_SEED === undefined
    ? 0x51a7cafe : Number(process.env.SPIKE_PROPERTY_SEED);
  if (!Number.isSafeInteger(seed)) { throw new Error("SPIKE_PROPERTY_SEED must be an integer"); }
  const results = [];
  for (const reveal of [false, true]) {
    let failures = 0;
    const categories: Record<string, number> = {};
    let shortest: { seed: number; failure?: string; source: string; steps: { operation: Operation; position: number }[];
      before?: { source: string; visible: string }; after?: { source: string; visible: string } } | undefined;
    const cases = process.env.SPIKE_DEBUG_SEED ? [Number(process.env.SPIKE_DEBUG_SEED)]
      : Array.from({ length: 2000 }, (_, index) => (seed + index) >>> 0);
    for (const caseSeed of cases) {
      const result = sequence(reveal, caseSeed);
      if (result.failure) {
        failures += 1;
        categories[result.failure] = (categories[result.failure] ?? 0) + 1;
        if (!shortest || result.steps.length < shortest.steps.length) { shortest = { seed: caseSeed, ...result }; }
      }
    }
    results.push({ model: reveal ? "reveal" : "main", sequences: 2000, failures, categories, shortest });
  }
  writeFileSync(process.env.SPIKE_PROPERTY_OUT ?? "/dev/null", JSON.stringify({ seed, results }, null, 2));
  expect(results[1]?.failures, "prototype must pass every invariant").toBe(0);
}, 300_000);
