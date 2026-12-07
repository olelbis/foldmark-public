// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { documentState, rawSource } from "./document";
import { documentHeadings } from "./outline";

describe("parsed document outline", () => {
  it("reads ATX/Setext hierarchy, inline labels, Unicode and independent duplicate titles", () => {
    const source = "\ufeff# **Install** [日本](https://example.com)\r\n\r\nCredentials\r\n-----------\r\n\r\n> ### Quoted `code`\r\n\r\n# Install\r\n\r\n# Install\r\n";
    const state = documentState(source);
    const headings = documentHeadings(state);
    expect(headings.map(({ level, label }) => ({ level, label }))).toEqual([
      { level: 1, label: "Install 日本" }, { level: 2, label: "Credentials" },
      { level: 3, label: "Quoted code" }, { level: 1, label: "Install" }, { level: 1, label: "Install" },
    ]);
    expect(headings[3]!.from).not.toBe(headings[4]!.from);
    expect(state.doc.sliceString(headings[0]!.anchor, headings[0]!.anchor + 7)).toBe("Install");
    expect(state.field(rawSource)).toBe(source);
  });

  it("excludes fenced/indented code and escaped heading-like prose", () => {
    const state = documentState("# Real\n\n```md\n# Fenced\n```\n\n    # Indented\n\n\\# Literal\n\nAfter\n=====");
    expect(documentHeadings(state).map(h => h.label)).toEqual(["Real", "After"]);
  });

  it("keeps escaped punctuation, image labels, closing hashes and empty headings safe", () => {
    const state = documentState("## A \\*literal\\* ![diagram](images/a.png) ##\n\n#\n\n## <https://example.com>");
    expect(documentHeadings(state).map(h => h.label)).toEqual(["A *literal* diagram", "Untitled heading", "https://example.com"]);
    expect(documentHeadings(state)[1]!.anchor).toBe(state.doc.line(3).to);
  });

  it("includes headings after the initial parser viewport and honors an excluded prefix", () => {
    const prefix = "title: Metadata\n---\n\n";
    const source = prefix + Array.from({ length: 1000 }, (_, n) => `## Section ${n + 1}\n\nBody text.\n`).join("\n");
    const result = documentHeadings(documentState(source), prefix.length);
    expect(result).toHaveLength(1000);
    expect(result.at(-1)?.label).toBe("Section 1000");
    expect(result[0]!.from).toBe(prefix.length);
  });
});
