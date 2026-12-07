// SPDX-License-Identifier: GPL-3.0-only
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { undo, redo } from "@codemirror/commands";
import { EditorView } from "@codemirror/view";
import { documentState, rawSource } from "./document";
import { visualFormatting } from "./visual";

const fixture = resolve(process.cwd(), "../testdata/preservation/supported-constructs.md");
const unknownFixture = resolve(process.cwd(), "../testdata/markdown/unknown.md");

describe("supported-construct preservation fixture", () => {
  it("retains every byte through Visual projection and an isolated edit with history", () => {
    const bytes = readFileSync(fixture);
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.createElement("div") });
    try {
      expect(Array.from(new TextEncoder().encode(view.state.field(rawSource)))).toEqual(Array.from(bytes));
      const target = "Isolation target.";
      const at = view.state.doc.toString().indexOf(target);
      expect(at).toBeGreaterThan(0);
      view.dispatch({ changes: { from: at, to: at + target.length, insert: "Isolation checked." }, userEvent: "input.type" });
      expect(view.state.field(rawSource)).toBe(source.replace(target, "Isolation checked."));
      expect(undo(view)).toBe(true);
      expect(Array.from(new TextEncoder().encode(view.state.field(rawSource)))).toEqual(Array.from(bytes));
      expect(redo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source.replace(target, "Isolation checked."));
    } finally { view.destroy(); }
  });
});

describe("front matter and unsupported source", () => {
  const cases = [
    ["front matter value", "custom: [one, two]", "custom: [one, two, three]"],
    ["custom container body", "Unrecognized syntax stays here.", "Unrecognized syntax stays intact."],
    ["raw HTML text", "Never execute HTML.", "Never execute this HTML."],
    ["math-like text", "$$x^2$$", "$$x^3$$"],
  ] as const;

  it.each(cases)("preserves other bytes when editing %s in Visual and using history", (_label, target, replacement) => {
    const bytes = readFileSync(unknownFixture);
    const source = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const view = new EditorView({ state: documentState(source, visualFormatting), parent: document.createElement("div") });
    try {
      const at = view.state.doc.toString().indexOf(target);
      expect(at).toBeGreaterThanOrEqual(0);
      view.dispatch({ changes: { from: at, to: at + target.length, insert: replacement }, userEvent: "input.type" });
      expect(view.state.field(rawSource)).toBe(source.replace(target, () => replacement));
      expect(undo(view)).toBe(true);
      expect(Array.from(new TextEncoder().encode(view.state.field(rawSource)))).toEqual(Array.from(bytes));
      expect(redo(view)).toBe(true);
      expect(view.state.field(rawSource)).toBe(source.replace(target, () => replacement));
    } finally { view.destroy(); }
  });
});
