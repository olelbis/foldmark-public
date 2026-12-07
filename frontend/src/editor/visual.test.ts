// SPDX-License-Identifier: GPL-3.0-only
import { describe, expect, it } from "vitest";
import { ensureSyntaxTree } from "@codemirror/language";
import { documentState } from "./document";
import { visualDecorations, visualFormatting, visualImageResolver } from "./visual";

describe("visual Markdown projection", () => {
  it("shows only a safe raster preview or a visible missing-image placeholder", async () => {
    const source = "Before ![Diagram](images/diagram.png) after";
    const state = documentState(source, [visualImageResolver.of(async () => "data:image/png;base64,iVBORw0KGgo="), visualFormatting]);
    const widgets: HTMLElement[] = [];
    state.field(visualFormatting).hidden.between(0, state.doc.length, (_from, _to, decoration) => {
      if (decoration.spec.widget) { widgets.push(decoration.spec.widget.toDOM()); }
    });
    expect(widgets).toHaveLength(1);
    await Promise.resolve();
    expect(widgets[0]?.querySelector("img")?.getAttribute("alt")).toBe("Diagram");
    const missing = documentState("![Gone](images/gone.png)", [visualImageResolver.of(async () => ""), visualFormatting]);
    const unavailable: HTMLElement[] = [];
    missing.field(visualFormatting).hidden.between(0, missing.doc.length, (_from, _to, decoration) => {
      if (decoration.spec.widget) { unavailable.push(decoration.spec.widget.toDOM()); }
    });
    await Promise.resolve();
    expect(unavailable[0]?.textContent).toContain("Image unavailable: Gone");
    expect(state.doc.toString()).toBe(source);
  });
  it("styles headings, emphasis, code, and quotes without rendering HTML", () => {
    const source = "# Heading\n\n**bold** and *italic* and ~~gone~~ and `code`\n\n> quoted\n\n```js\nalert(1)\n```\n\n<script>alert(1)</script>\n";
    const state = documentState(source, visualFormatting);
    ensureSyntaxTree(state, state.doc.length, 100);
    const decorations = visualDecorations(state);
    const classes: string[] = [];
    let replacements = 0;
    decorations.between(0, state.doc.length, (_from, _to, value) => {
      if (value.spec.class) { classes.push(value.spec.class as string); }
      if (value.spec.replace) { replacements += 1; }
    });
    expect(classes).toContain("fm-heading fm-h1");
    expect(classes).toContain("fm-strong");
    expect(classes).toContain("fm-emphasis");
    expect(classes).toContain("fm-strikethrough");
    expect(classes).toContain("fm-inline-code");
    expect(classes).toContain("fm-quote");
    expect(state.doc.toString()).toBe(source);
    expect(decorations.size).toBeGreaterThan(replacements);
  });

  it("projects lists, quotes, setext headings and fenced code without exposing their syntax", () => {
    const source = "Title\n=====\n\n- item\n\n3. third\n\n> quote\n\n```ts\nconst a = 1;\n```";
    const state = documentState(source, visualFormatting);
    const hidden: string[] = [];
    const markers: string[] = [];
    state.field(visualFormatting).hidden.between(0, state.doc.length, (from, to, decoration) => {
      hidden.push(state.doc.sliceString(from, to));
      if (decoration.spec.widget) {
        const widget = decoration.spec.widget;
        markers.push(widget.toDOM().textContent);
        expect(widget.eq(widget)).toBe(true);
      }
    });
    expect(hidden).toEqual(expect.arrayContaining(["=====", "- ", "3. ", "> ", "```", "ts"]));
    expect(markers).toEqual(["•", "3.", "ts"]);
    expect(state.doc.toString()).toBe(source);
  });

  it.each(["---", "***", "___"])("renders %s as a thematic break without changing its source", (marker) => {
    const source = `Before\n\n${marker}\n\nAfter`;
    const state = documentState(source, visualFormatting);
    ensureSyntaxTree(state, state.doc.length, 100);
    const rules: HTMLElement[] = [];
    state.field(visualFormatting).decorations.between(0, state.doc.length, (_from, _to, value) => {
      if (value.spec.widget) {
        const element = value.spec.widget.toDOM();
        if (element.classList.contains("fm-horizontal-rule")) { rules.push(element); }
      }
    });
    expect(rules).toHaveLength(1);
    expect(rules[0]?.getAttribute("role")).toBe("separator");
    expect(state.field(visualFormatting).hidden.size).toBe(1);
    expect(state.doc.toString()).toBe(source);
  });

  it("marks existing hard breaks but leaves soft lines and paragraph boundaries plain", () => {
    const source = "Soft\nline\n\nSpaces  \nnext\n\nSlash\\\nnext";
    const state = documentState(source, visualFormatting);
    const markers: string[] = [];
    state.field(visualFormatting).hidden.between(0, state.doc.length, (from, to, decoration) => {
      if (decoration.spec.widget?.toDOM().classList.contains("fm-hard-break")) {
        markers.push(state.doc.sliceString(from, to));
      }
    });
    expect(markers).toEqual(["  ", "\\"]);
    expect(state.doc.toString()).toBe(source);
  });

  it("keeps block markers hidden while reusing the parsed projection on a caret move", () => {
    const state = documentState("# Heading\n\n**bold**\n\nEnd", visualFormatting);
    const inactive = state.update({ selection: { anchor: state.doc.length } }).state;
    const active = inactive.update({ selection: { anchor: 2 } }).state;
    expect(inactive.field(visualFormatting).hidden.size).toBeGreaterThan(0);
    expect(inactive.field(visualFormatting).base).toBe(active.field(visualFormatting).base);
    const hidden: string[] = [];
    active.field(visualFormatting).hidden.between(0, active.doc.length, (from, to) => {
      hidden.push(active.doc.sliceString(from, to));
    });
    expect(hidden).toContain("# ");
  });

  it("rebuilds decorations after an edit but reuses the base on a selection move", () => {
    const state = documentState("# Heading\n\n**bold**\n", visualFormatting);
    const moved = state.update({ selection: { anchor: 4 } }).state;
    expect(moved.field(visualFormatting).base).toBe(state.field(visualFormatting).base);
    const edited = state.update({ changes: { from: 2, insert: "!" }, userEvent: "input.type" }).state;
    expect(edited.field(visualFormatting)).not.toBe(state.field(visualFormatting));
    expect(edited.field(visualFormatting).hidden.size).toBeGreaterThan(0);
  });

  it("shows a safe language label only on the opening fence and scopes code styling", () => {
    const source = "**Before**\n\n```<script>\n*literal*\n```\n\n[After](https://example.com)";
    const state = documentState(source, visualFormatting);
    ensureSyntaxTree(state, state.doc.length, 100);
    const labels: string[] = [];
    const codeLines: number[] = [];
    state.field(visualFormatting).decorations.between(0, state.doc.length, (from, _to, value) => {
      if (value.spec.widget) { labels.push(value.spec.widget.toDOM().textContent ?? ""); }
      if (String(value.spec.class ?? "").includes("fm-code-line")) { codeLines.push(from); }
    });
    expect(labels).toContain("<script>");
    expect(labels.filter((label) => label === "<script>")).toHaveLength(1);
    expect(codeLines).toEqual([source.indexOf("```<"), source.indexOf("*literal*"), source.indexOf("```", source.indexOf("*literal*"))]);
    expect(state.field(visualFormatting).hidden.size).toBeGreaterThan(0);
  });

  it("renders GFM table cells safely with alignment while keeping exact Markdown", () => {
    const source = "Before\n\n| A | B | C |\n| :-- | :-: | --: |\n| <script> | **bold** | 42 |\n\nAfter";
    const state = documentState(source, visualFormatting);
    ensureSyntaxTree(state, state.doc.length, 100);
    const widgets: HTMLElement[] = [];
    state.field(visualFormatting).decorations.between(0, state.doc.length, (_from, _to, value) => {
      if (value.spec.widget?.constructor.name === "TableWidget") { widgets.push(value.spec.widget.toDOM()); }
    });
    expect(widgets).toHaveLength(1);
    expect(widgets[0]?.querySelectorAll("tr")).toHaveLength(2);
    expect(widgets[0]?.querySelectorAll("th, td")).toHaveLength(6);
    expect(widgets[0]?.querySelector("script")).toBeNull();
    expect(widgets[0]?.querySelector("td")?.textContent).toBe("<script>");
    expect(widgets[0]?.querySelector("td strong")?.textContent).toBe("bold");
    expect(Array.from(widgets[0]?.querySelectorAll("th") ?? []).map((cell) => cell.style.textAlign)).toEqual(["left", "center", "right"]);
    expect(state.doc.toString()).toBe(source);
  });

  it("renders supported inline cell styles without opening links or executing HTML", () => {
    const source = "| Text |\n| --- |\n| *italic* **bold** ~~gone~~ `code` [guide](https://example.com) <img src=x onerror=alert(1)> |";
    const state = documentState(source, visualFormatting);
    const widgets: HTMLElement[] = [];
    state.field(visualFormatting).decorations.between(0, state.doc.length, (_from, _to, value) => {
      if (value.spec.widget?.constructor.name === "TableWidget") { widgets.push(value.spec.widget.toDOM()); }
    });
    const cell = widgets[0]?.querySelector("td");
    expect(cell?.querySelector("em")?.textContent).toBe("italic");
    expect(cell?.querySelector("strong")?.textContent).toBe("bold");
    expect(cell?.querySelector("del")?.textContent).toBe("gone");
    expect(cell?.querySelector("code")?.textContent).toBe("code");
    expect(cell?.querySelector(".fm-link")?.textContent).toBe("guide");
    expect(cell?.querySelector("a, img, script")).toBeNull();
    expect(cell?.textContent).toContain("<img src=x onerror=alert(1)>");
    expect(state.doc.toString()).toBe(source);
  });

  it("blocks Visual edits inside a table but permits nearby text and undo", () => {
    const source = "Before\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\nAfter";
    const state = documentState(source, visualFormatting);
    const within = source.indexOf("1");
    expect(state.update({ changes: { from: within, to: within + 1, insert: "x" }, userEvent: "input.type" }).state.doc.toString()).toBe(source);
    expect(state.update({ changes: { from: within, to: within + 1 }, userEvent: "delete.backward" }).state.doc.toString()).toBe(source);
    expect(state.update({ changes: { from: 1, insert: "!" }, userEvent: "input.type" }).state.doc.toString()).toBe("B!" + source.slice(1));
  });
});
