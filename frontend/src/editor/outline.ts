// SPDX-License-Identifier: GPL-3.0-only
import type { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { markdownLanguage } from "@codemirror/lang-markdown";

type SyntaxNode = ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]>;

/** One parsed heading with normalized source offsets; duplicate labels stay independent. */
export interface OutlineHeading {
  readonly from: number;
  readonly anchor: number;
  readonly level: number;
  readonly label: string;
}

const hiddenLabels = new Set(["HeaderMark", "EmphasisMark", "StrikethroughMark", "CodeMark", "LinkMark", "URL", "LinkTitle", "LinkLabel"]);

/** Derive plain labels and safe caret positions from headings, never code or a regex scan. */
export function documentHeadings(state: EditorState, from = 0): OutlineHeading[] {
  const source = state.doc.toString();
  const tree = ensureSyntaxTree(state, source.length, 1_000) ?? markdownLanguage.parser.parse(source);
  const headings: OutlineHeading[] = [];
  tree.iterate({ from, enter(ref) {
    if (ref.from < from || !/^(?:ATX|Setext)Heading[1-6]$/.test(ref.name)) { return; }
    let anchor: number | undefined;
    /** Keep literal text and inline labels while dropping parsed delimiters and destinations. */
    function label(node: SyntaxNode): string {
      if (hiddenLabels.has(node.name)) { return ""; }
      if (node.name === "Escape") {
        anchor ??= node.from;
        return source.slice(node.from + 1, node.to);
      }
      if (node.name === "Autolink") {
        const value = source.slice(node.from, node.to);
        anchor ??= node.from + (value.startsWith("<") ? 1 : 0);
        return value.replace(/^<|>$/g, "");
      }
      let text = "";
      let position = node.from;
      /** Record the first visible character, so Visual navigation avoids hidden heading markers. */
      function literal(start: number, end: number): void {
        const value = source.slice(start, end);
        const first = value.search(/\S/);
        if (first >= 0) { anchor ??= start + first; }
        text += value;
      }
      for (let child = node.firstChild; child; child = child.nextSibling) {
        literal(position, child.from);
        text += label(child);
        position = child.to;
      }
      literal(position, node.to);
      return text;
    }
    const text = label(ref.node).replace(/\s+/g, " ").trim();
    headings.push({ from: ref.from, anchor: anchor ?? ref.to, level: Number(ref.name.slice(-1)), label: text || "Untitled heading" });
    return false;
  } });
  return headings;
}
