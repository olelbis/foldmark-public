// SPDX-License-Identifier: GPL-3.0-only
import { writeFileSync } from "node:fs";
import { it } from "vitest";
import { StateField } from "@codemirror/state";
import { historyField, isolateHistory } from "@codemirror/commands";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { documentState } from "./editor/document";
import { visualFormatting, visualProjection } from "./editor/visual";

/** Reproduce the main-branch projection field without changing its source. */
const mainProjection = StateField.define({
  create: visualProjection,
  update(value, transaction) {
    return !transaction.docChanged && syntaxTree(transaction.startState) === syntaxTree(transaction.state)
      ? value : visualProjection(transaction.state);
  },
});

/** Build representative prose with sparse Markdown constructs at a target byte size. */
function sample(size: number, newline: string): string {
  const group = `An ordinary sentence for editing and navigation.${newline}- Task **bold** and [guide](https://example.com)${newline}${newline}`;
  return group.repeat(Math.floor(size / group.length)).slice(0, size);
}

/** Count references to full document strings inside CodeMirror's recorded history. */
function largeStrings(value: unknown, threshold: number, seen = new WeakSet<object>()): number {
  if (typeof value === "string") { return Number(value.length >= threshold); }
  if (!value || typeof value !== "object" || seen.has(value)) { return 0; }
  seen.add(value);
  return Object.values(value).reduce<number>((sum, entry) => sum + largeStrings(entry, threshold, seen), 0);
}

/** Report median and upper observed latency for five state-only keystrokes. */
function measure(source: string, field: typeof mainProjection | typeof visualFormatting): { medianMs: number; maxMs: number } {
  let state = documentState(source, field);
  if (!ensureSyntaxTree(state, state.doc.length, 20_000)) { throw new Error("Could not parse benchmark document"); }
  state.field(field as typeof mainProjection);
  const samples: number[] = [];
  for (let index = 0; index < 5; index += 1) {
    const start = performance.now();
    state = state.update({ changes: { from: 4 + index, insert: "x" }, userEvent: "input.type" }).state;
    state.field(field as typeof mainProjection);
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  return { medianMs: Math.round((samples[2] ?? 0) * 100) / 100, maxMs: Math.round((samples[4] ?? 0) * 100) / 100 };
}

it.skipIf(!process.env.SPIKE_BENCH)("records main and reveal state-only editor costs", () => {
  const rows = [];
  for (const size of [100 * 1024, 500 * 1024, 1900 * 1024]) {
    for (const newline of ["\n", "\r\n"]) {
      const source = sample(size, newline);
      rows.push({ bytes: source.length, newline: newline === "\n" ? "LF" : "CRLF",
        main: measure(source, mainProjection), reveal: measure(source, visualFormatting) });
    }
  }
  const source = sample(1900 * 1024, "\n");
  let state = documentState(source);
  for (let index = 0; index < 40; index += 1) {
    state = state.update({ changes: { from: 10 + index * 10, insert: "x" },
      annotations: isolateHistory.of("full"), userEvent: "input.type" }).state;
  }
  const output = { rows, rawSnapshots: largeStrings(state.field(historyField), 1000 * 1024),
    tool: "Vitest 5.0.5 / Node 24.19.0 state-only", runsPerCell: 5 };
  writeFileSync(process.env.SPIKE_BENCH_OUT ?? "/dev/null", JSON.stringify(output, null, 2));
}, 300_000);
