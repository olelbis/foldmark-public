// SPDX-License-Identifier: GPL-3.0-only
import { expect, it } from "vitest";
import { documentState } from "./document";
import { boundaryInlineRun, inlineRunAt } from "./inline-runs";

for (const [source, position, kind, content] of [
  ["**bold**", 3, "bold", "bold"],
  ["*italic*", 2, "italic", "italic"],
  ["~~strike~~", 3, "strike", "strike"],
  ["`code`", 2, "code", "code"],
  ["[guide](https://example.com)", 3, "link", "guide"],
] as const) {
  it(`derives the ${kind} run from the syntax tree`, () => {
    const state = documentState(source);
    const run = inlineRunAt(state, position);
    expect(run?.kind).toBe(kind);
    expect(run && state.sliceDoc(run.contentFrom, run.contentTo)).toBe(content);
    expect(run && state.sliceDoc(run.from, run.to)).toBe(source);
  });
}

it("does not invent a run for plain text", () => {
  expect(inlineRunAt(documentState("plain"), 2)).toBeUndefined();
});

it("reads a combined run at the end of a quote line without regex reparsing", () => {
  const source = "> before ***mixed***";
  const state = documentState(source);
  const run = boundaryInlineRun(state, 2, source.length, "end");
  expect(run?.opener).toBe("***");
  expect(run?.content).toBe("mixed");
  expect(run?.closer).toBe("***");
});

it("preserves a link target in a parsed leading run", () => {
  const source = "> [guide](https://example.com) after";
  const state = documentState(source);
  const run = boundaryInlineRun(state, 2, source.length, "start");
  expect(run?.content).toBe("guide");
  expect(run?.closer).toBe("](https://example.com)");
});
