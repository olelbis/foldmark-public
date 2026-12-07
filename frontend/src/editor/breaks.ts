// SPDX-License-Identifier: GPL-3.0-only
import { isolateHistory } from "@codemirror/commands";
import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { selectionTouchesCode } from "./code";

/** Prefix retained when a hard break continues the same quoted or list paragraph. */
function continuationPrefix(line: string): string {
  const quote = /^(?:[ \t]*>[ \t]?)+/.exec(line)?.[0] ?? "";
  const body = line.slice(quote.length);
  const list = /^([ \t]*)(?:[-+*]|\d+[.)])[ \t]+(?:\[[ xX]\][ \t]+)?/.exec(body);
  if (list) { return quote + " ".repeat(list[0].length); }
  // A continuation line under a list item has no marker but keeps its indent.
  return quote + (/^[ \t]*/.exec(body)?.[0] ?? "");
}

/** Only prose-like text can receive a break; an active selection stays intact. */
export function canInsertHardLineBreak(state: EditorState): boolean {
  if (state.readOnly || !state.selection.main.empty || selectionTouchesCode(state)) { return false; }
  const position = state.selection.main.to;
  const line = state.doc.lineAt(position);
  if (!line.text.slice(continuationPrefix(line.text).length).trim()) { return false; }
  for (let node = syntaxTree(state).resolveInner(Math.max(line.from, position - 1), 1); node; node = node.parent!) {
    if (["InlineCode", "FencedCode", "CodeBlock", "Table", "HorizontalRule", "ATXHeading1", "ATXHeading2", "ATXHeading3", "ATXHeading4", "ATXHeading5", "ATXHeading6", "SetextHeading1", "SetextHeading2"].includes(node.name)) { return false; }
  }
  return true;
}

/** Insert a CommonMark hard break without making a new paragraph or list item. */
export function insertHardLineBreak(view: EditorView): boolean {
  const state = view.state;
  if (!canInsertHardLineBreak(state)) { return true; }
  const position = state.selection.main.to;
  const line = state.doc.lineAt(position);
  const prefix = continuationPrefix(line.text);
  const insert = `  \n${prefix}`;
  view.dispatch({
    changes: { from: position, insert },
    selection: { anchor: position + insert.length },
    annotations: isolateHistory.of("full"),
    userEvent: "input.format",
  });
  view.focus();
  return true;
}
