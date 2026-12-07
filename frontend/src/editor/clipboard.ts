// SPDX-License-Identifier: GPL-3.0-only
import { EditorSelection } from "@codemirror/state";
import type { EditorState, SelectionRange } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { inlineDragRange } from "./drag";
import { clipboardHasFormatting, selectionTouchesCode } from "./code";
import { isCodeFenceGap, typeAfterClosingFence } from "./block-edit";
import { boundaryInput } from "./inline-edit";
import { protectedTransferTarget } from "./block-transfer";

/** Share Markdown for a nonempty Visual selection while retaining native line-wise copy. */
export function copyInline(event: ClipboardEvent, view: EditorView, cut: boolean): boolean {
  if (!event.clipboardData || view.state.selection.main.empty || (cut && view.state.readOnly)) { return false; }
  const range = quoteClipboardRange(view.state, inlineDragRange(view.state));
  const text = view.state.sliceDoc(range.from, range.to);
  event.clipboardData.clearData();
  event.clipboardData.setData("text/plain", text);
  event.clipboardData.setData("application/x-foldmark-markdown", text);
  if (cut) {
    view.dispatch({ changes: { from: range.from, to: range.to }, selection: { anchor: range.from }, userEvent: "delete.cut" });
  }
  return true;
}

/** Include a hidden quote prefix only when the whole visible quoted line is selected. */
export function quoteClipboardRange(state: EditorState, range: SelectionRange): SelectionRange {
  const line = state.doc.lineAt(range.from);
  const prefix = /^(?:[ \t]*>[ \t]?)+/.exec(line.text)?.[0];
  if (!prefix || range.from > line.from + prefix.length ||
    range.to < line.from + line.text.trimEnd().length) { return range; }
  // A complete line carries its block marker; a fragment stays inline.
  return range.anchor <= range.head
    ? EditorSelection.range(line.from, range.to)
    : EditorSelection.range(range.to, line.from);
}

/** Paste internal Markdown exactly or route formatted code paste to confirmation. */
export function handleVisualPaste(event: ClipboardEvent, view: EditorView,
  confirmCodePaste: (view: EditorView, text: string) => void): boolean {
  if (view.state.readOnly || !event.clipboardData) { return false; }
  if (view.state.selection.main.empty && isCodeFenceGap(view.state, view.state.selection.main.head)) { return true; }
  const internal = event.clipboardData.getData("application/x-foldmark-markdown");
  const plain = event.clipboardData.getData("text/plain");
  if (typeAfterClosingFence(view, internal || plain)) { return true; }
  if (view.state.selection.main.empty && protectedTransferTarget(view.state, view.state.selection.main.head)) { return true; }
  if (selectionTouchesCode(view.state) && clipboardHasFormatting(internal || plain, event.clipboardData.getData("text/html"))) {
    confirmCodePaste(view, internal || plain);
    return true;
  }
  if (internal) {
    const range = inlineDragRange(view.state);
    view.dispatch({ changes: { from: range.from, to: range.to, insert: internal }, selection: { anchor: range.from + internal.length }, userEvent: "input.paste" });
    return true;
  }
  const { from, to } = view.state.selection.main;
  const change = boundaryInput(view.state, from, to, plain);
  if (!change) { return false; }
  view.dispatch({ ...change, userEvent: "input.paste" });
  return true;
}
