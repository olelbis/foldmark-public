// SPDX-License-Identifier: GPL-3.0-only
import { EditorState, Transaction } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
import { isCodeFenceGap } from "./block-edit";

/** Recognize hidden code-fence lines, protected code gaps and read-only table targets. */
export function protectedTransferTarget(state: EditorState, position: number): boolean {
  if (isCodeFenceGap(state, position)) { return true; }
  const line = state.doc.lineAt(position);
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(state).resolveInner(position, bias); node; node = node.parent!) {
      if (node.name === "Table" && position >= node.from && position <= node.to) { return true; }
      if (node.name === "FencedCode" && node.getChildren("CodeMark").some(mark => state.doc.lineAt(mark.from).number === line.number)) { return true; }
    }
  }
  return false;
}

/** Keep Visual transfers outside tables and reject hidden-fence drops atomically with their source deletion. */
export const preserveBlockTransfers = EditorState.transactionFilter.of((transaction) => {
  const event = transaction.annotation(Transaction.userEvent);
  if (!transaction.docChanged || !event || !/^(?:input\.paste|(?:move|copy|input)\.drop)$/.test(event)) { return transaction; }
  const state = transaction.startState;
  const separators = new Set<number>();
  let blocked = false;
  transaction.changes.iterChanges((from, _to, _fromNew, _toNew, inserted) => {
    if (!inserted.length) { return; }
    if (protectedTransferTarget(state, from)) { blocked = true; return; }
    const line = state.doc.lineAt(from);
    if (line.text.trim() || line.number === 1) { return; }
    const previous = state.doc.line(line.number - 1);
    for (let node = syntaxTree(state).resolveInner(previous.to, -1); node; node = node.parent!) {
      if (node.name !== "Table" || node.to !== previous.to) { continue; }
      const end = transaction.changes.mapPos(node.to, -1);
      const lastRow = transaction.newDoc.lineAt(end);
      // Only preserve the separator of the original unchanged table, never reparse inserted Markdown.
      if (lastRow.to !== end || lastRow.number >= transaction.newDoc.lines) { return; }
      const after = transaction.newDoc.line(lastRow.number + 1);
      if (after.text.trim()) { separators.add(after.from); }
      return;
    }
  });
  if (blocked) { return []; }
  // Sequential newlines and the paste/drop share one history event and selection mapping.
  return separators.size ? [transaction, { changes: [...separators].map(from => ({ from, insert: "\n" })), sequential: true }] : transaction;
});
