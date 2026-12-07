// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { documentState } from "./document";
import { countWords } from "./word-count";

describe("visible document word count", () => {
  it("counts Unicode prose and code but omits hidden link targets and code languages", () => {
    const source = "# Café Привет العربية\n\n[guide](https://internal.example.com) **bold**\n\n```go\nprint('hello')\n```";
    expect(countWords(documentState(source))).toBe(7);
  });

  it("changes after an edit without changing the source", () => {
    const source = "One two";
    const state = documentState(source);
    expect(countWords(state)).toBe(2);
    const edited = state.update({ changes: { from: source.length, insert: " three" } }).state;
    expect(countWords(edited)).toBe(3);
    expect(state.doc.toString()).toBe(source);
  });
});
