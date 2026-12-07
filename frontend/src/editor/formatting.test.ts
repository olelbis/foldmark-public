// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { documentState } from "./document";
import { activeFormatting, formattingLabel } from "./formatting";

/** Inspect a caret or range using source positions so hidden syntax cannot affect the oracle. */
function context(source: string, text: string, select = false) {
  const start = source.indexOf(text);
  const state = documentState(source).update({ selection: { anchor: start + (select ? 0 : 1), head: select ? start + text.length : start + 1 } }).state;
  return { state, format: activeFormatting(state) };
}

describe("active format feedback", () => {
  it("distinguishes ordinary text, nested emphasis, and cursor boundaries", () => {
    expect(formattingLabel(activeFormatting(documentState("")))).toBe("Paragraph");
    expect(formattingLabel(context("A ***word*** here", "word").format)).toBe("Paragraph · Bold · Italic");
    expect(formattingLabel(context("A ~~word~~ here", "word").format)).toBe("Paragraph · Strikethrough");
    const state = documentState("**word** plain").update({ selection: { anchor: 8 } }).state;
    expect(activeFormatting(state).bold).toBe(false);
    expect(context("**word** plain", "word** plain", true).format.bold).toBe(false);
    expect(context("**word** plain", "word", true).format.bold).toBe(true);
  });

  it("reports headings, nested lists, quotes and code through parser context", () => {
    expect(formattingLabel(context("###### Title", "Title").format)).toBe("Heading 6");
    expect(formattingLabel(context("Title\n=====", "Title").format)).toBe("Heading 1");
    expect(formattingLabel(context("- item\n  1. **word**", "word").format)).toBe("Paragraph · Numbered list · Bold");
    expect(formattingLabel(context("> - *word*", "word").format)).toBe("Paragraph · Bulleted list · Quote · Italic");
    expect(formattingLabel(context("- [x] word", "word").format)).toBe("Paragraph · Task list");
    expect(context("```\n- [x] word\n```", "word").format.task).toBe(false);
    expect(formattingLabel(context("`word`", "word").format)).toBe("Paragraph · Code");
    expect(formattingLabel(context("```ts\nword\n```", "word").format)).toBe("Paragraph · Code");
    expect(formattingLabel(context("[word](https://example.com)", "word").format)).toBe("Paragraph · Link");
  });

  it("retains heading context at the final glyph and block boundary without leaking inline styles", () => {
    for (const heading of ["## Heading", "## **Heading**", "  ## Heading"]) {
      const state = documentState(heading).update({ selection: { anchor: heading.length } }).state;
      expect(activeFormatting(state).heading).toBe(2);
      expect(activeFormatting(state).bold).toBe(false);
    }
    const source = "## Heading\n\nPlain";
    const state = documentState(source).update({ selection: { anchor: source.length } }).state;
    expect(activeFormatting(state).heading).toBe(0);
  });

  it("does not edit raw Markdown when reading formatting context", () => {
    const { state } = context("# A **word**\n\nUntouched __source__.", "word");
    const original = state.doc;
    activeFormatting(state);
    expect(state.doc).toBe(original);
  });
});
