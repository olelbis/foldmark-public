// SPDX-License-Identifier: GPL-3.0-only
import { syntaxTree } from "@codemirror/language";
import { EditorState, Transaction } from "@codemirror/state";
import type { ChangeSpec } from "@codemirror/state";

/** Keep a GFM task valid when source-mode Backspace/Delete removes only its checked glyph. */
export const preserveTaskOnDelete = EditorState.transactionFilter.of((transaction) => {
  const event = transaction.annotation(Transaction.userEvent);
  if (!transaction.docChanged || !event?.startsWith("delete")) { return transaction; }
  const spaces: ChangeSpec[] = [];
  transaction.changes.iterChanges((from, to, mappedFrom, _mappedTo, inserted) => {
    if (to !== from + 1 || inserted.length || !/[xX]/.test(transaction.startState.doc.sliceString(from, to))) { return; }
    const marker = syntaxTree(transaction.startState).resolveInner(from, 1);
    if (marker.name !== "TaskMarker" || marker.from !== from - 1 || marker.to !== from + 2) { return; }
    if (transaction.newDoc.sliceString(mappedFrom - 1, mappedFrom + 1) !== "[]") { return; }
    spaces.push({ from: mappedFrom, insert: " " });
  });
  // Sequential changes share one transaction and therefore one undo step.
  return spaces.length ? [transaction, { changes: spaces, sequential: true }] : transaction;
});
