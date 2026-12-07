// SPDX-License-Identifier: GPL-3.0-only
import { resolve, join } from "node:path";
import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { applySourceChanges, decodeMarkdown, fitsMarkdownByteLimit, markdownFilename, maxMarkdownBytes, normalizeSource, preferredNewline, sourceOffset } from "./source";

const fixtureDirectory = resolve(process.cwd(), "../testdata/markdown");

describe("lossless source editing", () => {
  for (const filename of readdirSync(fixtureDirectory)) {
    it(`keeps ${filename} byte-for-byte on a no-op`, () => {
      const bytes = readFileSync(join(fixtureDirectory, filename));
      expect(Array.from(new TextEncoder().encode(applySourceChanges(decodeMarkdown(bytes), [])))).toEqual(Array.from(bytes));
    });
  }

  it("preserves mixed endings and emoji around an isolated edit", () => {
    const source = "# Café 🦊\r\n\r\nKeep __this__.\n\r\n::: custom\r\n";
    const from = normalizeSource(source).indexOf("Keep");
    expect(applySourceChanges(source, [{ from, to: from + 4, insert: "Retain" }])).toBe(source.replace("Keep", "Retain"));
  });

  it("keeps a UTF-8 BOM in raw bytes while editor offsets start after it", () => {
    const source = "\ufeff# Title\r\nBody\r\n";
    expect(normalizeSource(source)).toBe("# Title\nBody\n");
    expect(sourceOffset(source, 0)).toBe(1);
    expect(applySourceChanges(source, [{ from: 0, to: 0, insert: "New " }])).toBe("\ufeffNew # Title\r\nBody\r\n");
  });

  it("applies disjoint edits in the original coordinate space", () => {
    expect(applySourceChanges("one\r\ntwo\nthree", [{ from: 0, to: 3, insert: "1" }, { from: 8, to: 13, insert: "3\n4" }])).toBe("1\r\ntwo\n3\r\n4");
  });

  it("supports empty files, bare CR, and existing LF", () => {
    expect(preferredNewline("")).toBe("\n");
    expect(preferredNewline("a\rb")).toBe("\r");
    expect(normalizeSource("a\rb\r\nc\n")).toBe("a\nb\nc\n");
    expect(sourceOffset("a\r\nb", 2)).toBe(3);
    expect(sourceOffset("a\rb\nc", 4)).toBe(4);
    expect(sourceOffset("a\nb\nc", 4)).toBe(4);
    expect(sourceOffset("🦊", 2)).toBe(2);
    expect(applySourceChanges("", [{ from: 0, to: 0, insert: "new\r\ntext" }])).toBe("new\ntext");
  });

  it("rejects invalid offsets and overlapping/reversed replacements", () => {
    for (const position of [-1, 1.5, 10]) {
      expect(() => sourceOffset("abc", position)).toThrow(RangeError);
    }
    expect(() => applySourceChanges("abc", [{ from: 2, to: 1, insert: "" }])).toThrow(RangeError);
    expect(() => applySourceChanges("abc", [{ from: 0, to: 2, insert: "" }, { from: 1, to: 3, insert: "" }])).toThrow(RangeError);
  });

  it("rejects malformed UTF-8 and files outside the prototype size limit", () => {
    expect(() => decodeMarkdown(new Uint8Array([0xff]))).toThrow();
    expect(() => decodeMarkdown(new Uint8Array(2 * 1024 * 1024 + 1))).toThrow("2 MiB");
  });

  it("counts UTF-8 bytes, including multibyte text, at the save limit", () => {
    expect(fitsMarkdownByteLimit("a".repeat(maxMarkdownBytes))).toBe(true);
    expect(fitsMarkdownByteLimit("a".repeat(maxMarkdownBytes + 1))).toBe(false);
    expect(fitsMarkdownByteLimit("🦊".repeat(maxMarkdownBytes / 4))).toBe(true);
    expect(fitsMarkdownByteLimit("🦊".repeat(maxMarkdownBytes / 4 + 1))).toBe(false);
  });

  it("keeps safe basenames without suggesting directories or control characters", () => {
    expect(markdownFilename("/private/notes.md")).toBe("notes.md");
    expect(markdownFilename("C:\\notes\\café.MD")).toBe("café.MD");
    expect(markdownFilename("ideas\u0000")).toBe("ideas.md");
    for (const name of ["", ".", "..", "/"]) {
      expect(markdownFilename(name)).toBe("Untitled.md");
    }
  });
});
