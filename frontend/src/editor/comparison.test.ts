// SPDX-License-Identifier: GPL-3.0-only
import { resolve, join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { defaultMarkdownParser, defaultMarkdownSerializer } from "prosemirror-markdown";
import { documentState, rawSource } from "./document";

const directory = resolve(process.cwd(), "../testdata/markdown");

describe("editor-model feasibility comparison", () => {
  it("keeps every fixture unchanged in the source-first model", () => {
    for (const filename of readdirSync(directory)) {
      const source = readFileSync(join(directory, filename), "utf8");
      expect(documentState(source).field(rawSource)).toBe(source);
    }
  });

  it("records rich-text round-trip normalization on the exact same input", () => {
    const source = readFileSync(join(directory, "normalization.md"), "utf8");
    const richText = defaultMarkdownParser.parse(source);
    const serialized = defaultMarkdownSerializer.serialize(richText);
    expect(richText.textContent).toContain("Strong");
    expect(serialized).not.toBe(source);
    expect(serialized).toContain("**Strong**");
  });
});
