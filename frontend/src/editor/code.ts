// SPDX-License-Identifier: GPL-3.0-only
import { isolateHistory } from "@codemirror/commands";
import { markdownLanguage } from "@codemirror/lang-markdown";
import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

/** The source range represented by the code-block dialog. */
export interface CodeBlockTarget {
  readonly from: number;
  readonly to: number;
  readonly language: string;
  readonly fenced: boolean;
}

/** Reject formatting actions when any part of their selection intersects code. */
export function selectionTouchesCode(state: EditorState): boolean {
  const { from, to } = state.selection.main;
  const tree = syntaxTree(state);
  if (from === to) {
    // Backward bias includes the final position of a closing fence, where
    // forward bias resolves into the following Markdown block.
    for (const bias of [1, -1] as const) {
      for (let node = tree.resolveInner(from, bias); node; node = node.parent!) {
        if ((node.name === "FencedCode" || node.name === "CodeBlock") && node.from <= from && from <= node.to) {
          return true;
        }
      }
    }
    return false;
  }
  let touches = false;
  tree.iterate({ from, to,
    enter(node) {
      if (node.name !== "FencedCode" && node.name !== "CodeBlock") { return; }
      touches = node.from < to && node.to > from;
      return false;
    },
  });
  return touches;
}

/** Find the active fence or expand a selection to complete source lines. */
export function codeBlockTarget(state: EditorState): CodeBlockTarget {
  const { from, to } = state.selection.main;
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(state).resolveInner(from, bias); node; node = node.parent!) {
      if (node.name !== "FencedCode" || node.to < to) { continue; }
      const info = node.getChild("CodeInfo");
      return {
        from: node.from,
        to: node.to,
        language: info ? state.sliceDoc(info.from, info.to).trim() : "",
        fenced: true,
      };
    }
  }
  const first = state.doc.lineAt(from);
  // A range ending at the following line's start does not include that line.
  const last = to > from && state.doc.lineAt(to).from === to ? state.doc.lineAt(to - 1) : state.doc.lineAt(to);
  return { from: first.from, to: last.to, language: "", fenced: false };
}

/** A Visual conversion must not silently turn rendered formatting into literal code. */
export function codeBlockHasFormatting(state: EditorState, target: CodeBlockTarget): boolean {
  if (target.fenced) { return false; }
  let formatted = false;
  const styled = new Set(["Blockquote", "ListItem", "Emphasis", "StrongEmphasis", "Strikethrough", "Link", "Image", "InlineCode"]);
  syntaxTree(state).iterate({ from: target.from, to: target.to,
    enter(node) {
      if (styled.has(node.name) || /^(?:ATX|Setext)Heading[1-6]$/.test(node.name)) {
        formatted = true;
        return false;
      }
    },
  });
  return formatted;
}

/** Detect rich clipboard content or Markdown that would remain literal in code. */
export function clipboardHasFormatting(source: string, html: string): boolean {
  if (!source) { return false; }
  if (/<(?:strong|b|em|i|a|code|blockquote|h[1-6]|ul|ol|li|table|img)\b|<span\b[^>]*\bstyle=/iu.test(html)) { return true; }
  let formatted = false;
  const styled = new Set(["Blockquote", "ListItem", "Emphasis", "StrongEmphasis", "Strikethrough", "Link", "Image", "InlineCode"]);
  markdownLanguage.parser.parse(source).iterate({ enter(node) {
    if (styled.has(node.name) || /^(?:ATX|Setext)Heading[1-6]$/.test(node.name)) {
      formatted = true;
      return false;
    }
  } });
  return formatted;
}

/** Create a fenced block or change only its info string, as one undoable edit. */
export function applyCodeBlock(view: EditorView, target: CodeBlockTarget, language: string): void {
  const label = language.trim();
  // Keep the label portable and prevent user input from opening another fence.
  if (label && !/^[\p{L}\p{N}][\p{L}\p{N}_+.#-]{0,31}$/u.test(label)) {
    throw new Error("Use a short language name without spaces or Markdown markers");
  }
  const state = view.state;
  if (target.from < 0 || target.to > state.doc.length || target.from > target.to) {
    throw new RangeError("Code-block selection is no longer valid");
  }
  if (target.fenced) {
    // Preserve the original fence character, length, indentation, and all code bytes.
    const line = state.doc.lineAt(target.from);
    const marker = /^ {0,3}(?:`{3,}|~{3,})/.exec(line.text)?.[0];
    if (!marker) { throw new Error("The code fence changed; select it again"); }
    view.dispatch({
      changes: { from: line.from + marker.length, to: line.to, insert: label },
      annotations: isolateHistory.of("full"),
      userEvent: "input.format",
    });
  } else {
    const body = state.sliceDoc(target.from, target.to);
    // A longer backtick fence remains valid even when the selected code contains ```.
    const longest = Math.max(2, ...Array.from(body.matchAll(/`+/g), (match) => match[0].length));
    const fence = "`".repeat(longest + 1);
    const insert = `${fence}${label}\n${body}\n${fence}`;
    view.dispatch({
      changes: { from: target.from, to: target.to, insert },
      selection: { anchor: target.from + fence.length + label.length + 1 },
      annotations: isolateHistory.of("full"),
      userEvent: "input.format",
    });
  }
  view.focus();
}
