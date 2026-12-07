// SPDX-License-Identifier: GPL-3.0-only
import { Prec } from "@codemirror/state";
import { EditorView, keymap } from "@codemirror/view";
import { indentListItem } from "./commands";
import { insertHardLineBreak } from "./breaks";
import { backspaceBeforeInlineFormat, backspaceJoinFormattedLines, backspaceJoinQuotedLine, boundaryInput, deleteAcrossInlineCloser, deleteEscape, deleteJoinFormattedLines, enterAtInlineDelimiter, handleVisualInput, enterWithinFormattedRun } from "./inline-edit";
import { backspaceAtBlockBoundary, backspaceBeforeHorizontalRule, backspaceBeforeListText, clearEmptyListItem, compactListEnter, deleteJoinQuotedLine, enterAtFenceBoundary, enterBeforeBlockText, isCodeFenceGap, preserveHorizontalRuleOnInsert, protectBlockCaret } from "./block-edit";
import { copyInline, handleVisualPaste } from "./clipboard";
import { preserveBlockTransfers } from "./block-transfer";

/** Preserve complete formatted clipboard runs and apply whitespace-safe visual input only. */
export function visualInput(confirmCodePaste: (view: EditorView, text: string) => void) {
  return [
    protectBlockCaret,
    preserveHorizontalRuleOnInsert,
    preserveBlockTransfers,
    Prec.highest(keymap.of([{
      key: "Shift-Enter",
      run: insertHardLineBreak,
    }, {
      key: "Enter",
      /** Resolve the hidden boundary before default Enter can split an emphasis opener. */
      run(view) {
        if (view.state.readOnly) { return false; }
        if (enterAtFenceBoundary(view)) { return true; }
        if (enterAtInlineDelimiter(view)) { return true; }
        if (enterBeforeBlockText(view)) { return true; }
        if (enterWithinFormattedRun(view)) { return true; }
        const { from, to } = view.state.selection.main;
        const change = boundaryInput(view.state, from, to, "\n");
        if (change) { view.dispatch(change); return true; }
        return compactListEnter(view);
      },
    },
    { key: "Backspace", run: (view) => deleteEscape(view, false) || backspaceJoinFormattedLines(view) || deleteAcrossInlineCloser(view, false) || clearEmptyListItem(view) || backspaceBeforeListText(view) || backspaceJoinQuotedLine(view) || backspaceBeforeInlineFormat(view) || backspaceBeforeHorizontalRule(view) || backspaceAtBlockBoundary(view) },
    { key: "Delete", run: (view) => deleteEscape(view, true) || deleteJoinFormattedLines(view) || deleteJoinQuotedLine(view) || deleteAcrossInlineCloser(view, true) || (view.state.selection.main.empty && isCodeFenceGap(view.state, view.state.selection.main.head)) },
    { key: "Tab", run: (view) => indentListItem(view, true), shift: (view) => indentListItem(view, false) }])),
    EditorView.inputHandler.of(handleVisualInput),
    EditorView.domEventHandlers({
      /** Copy selected formatting as Markdown without expanding the visible selection. */
      copy(event, view) { return copyInline(event, view, false); },
      /** Delete the same complete range that is exported, avoiding abandoned delimiters. */
      cut(event, view) { return copyInline(event, view, true); },
      /** Internal Markdown replaces complete runs; code paste may need confirmation. */
      paste(event, view) { return handleVisualPaste(event, view, confirmCodePaste); },
    }),
  ];
}
