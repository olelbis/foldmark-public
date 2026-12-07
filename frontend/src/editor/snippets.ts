// SPDX-License-Identifier: GPL-3.0-only
import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { rawSource } from "./document";
import { applySourceChanges, fitsMarkdownByteLimit, normalizeSource } from "./source";
import { selectionTouchesCode } from "./code";
import { inlineDragRange } from "./drag";

/** Explain why a snippet was inserted or retained outside a protected/oversized document. */
export type SnippetInsertion = "inserted" | "empty" | "code" | "limit" | "blocked";

/** Insert portable Markdown as one paste/Undo step while retaining raw bytes outside the selection. */
export function insertMarkdownSnippet(view: EditorView, source: string, visual: boolean): SnippetInsertion {
  if (view.state.readOnly) { return "blocked"; }
  const insert = normalizeSource(source);
  if (!insert) { return "empty"; }
  if (visual && selectionTouchesCode(view.state)) { return "code"; }
  const { from, to } = visual ? inlineDragRange(view.state) : view.state.selection.main;
  const change = { from, to, insert };
  if (!fitsMarkdownByteLimit(applySourceChanges(view.state.field(rawSource), [change]))) { return "limit"; }
  // The existing Visual transfer filters retain table/rule separators and reject protected targets.
  const transaction = view.state.update({ changes: change, selection: { anchor: from + insert.length }, annotations: isolateHistory.of("full"), userEvent: "input.paste" });
  if (!transaction.docChanged) { return "blocked"; }
  view.dispatch(transaction);
  return "inserted";
}
