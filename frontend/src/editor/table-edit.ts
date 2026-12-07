// SPDX-License-Identifier: GPL-3.0-only
import { Annotation, EditorState } from "@codemirror/state";
import type { Transaction } from "@codemirror/state";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { markdownLanguage } from "@codemirror/lang-markdown";
import { isolateHistory } from "@codemirror/commands";
import type { EditorView } from "@codemirror/view";
import { tableAlignments } from "./table";
import type { TableAlignment } from "./table";

/** The maintained Markdown parser's node shape, shared with the safe Visual renderer. */
export type TableNode = ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]>;
/** Source offsets retain every untouched separator and padding character. */
export interface TableCell { readonly from: number; readonly to: number; readonly node?: TableNode; }
/** A parsed table keeps source cells, including empty slots, in their original order. */
export interface EditableTable {
  readonly from: number;
  readonly to: number;
  readonly rows: readonly (readonly TableCell[])[];
  readonly divider: readonly TableCell[];
  readonly alignment: readonly TableAlignment[];
}
/** Identify one existing source cell without retaining document content in UI attributes. */
export interface TableCellTarget { readonly tableFrom: number; readonly row: number; readonly column: number; }
const verifiedEdit = Annotation.define<boolean>();

/** Permit only the dedicated, validated command through the ordinary Visual table guard. */
export function isTableEdit(transaction: Transaction): boolean { return transaction.annotation(verifiedEdit) === true; }

/** Split only parser-recognized separators, retaining empty source slots and their padding. */
function slots(source: string, from: number, to: number, separators: readonly { from: number; to: number }[]): TableCell[] {
  const boundaries = [...separators];
  if (boundaries.length && !source.slice(from, boundaries[0]!.from).trim()) { from = boundaries.shift()!.to; }
  if (boundaries.length && !source.slice(boundaries.at(-1)!.to, to).trim()) { to = boundaries.pop()!.from; }
  const result: TableCell[] = [];
  for (const separator of [...boundaries, { from: to, to }]) {
    const text = source.slice(from, separator.from);
    const leading = text.length - text.trimStart().length;
    const content = text.trim();
    result.push({ from: from + leading, to: from + leading + content.length });
    from = separator.to;
  }
  return result;
}

/** Read the complete syntax tree at a table start; no regex guesses about Markdown blocks. */
export function editableTable(state: EditorState, position: number): EditableTable | null {
  const source = state.doc.toString();
  const tree = ensureSyntaxTree(state, source.length, 1_000) ?? markdownLanguage.parser.parse(source);
  let node: TableNode | null = tree.resolveInner(position, 1);
  while (node && node.name !== "Table") { node = node.parent; }
  if (!node || node.from !== position) { return null; }
  const rows: TableCell[][] = [];
  let divider: TableCell[] = [];
  let alignment: TableAlignment[] = [];
  for (let part = node.firstChild; part; part = part.nextSibling) {
    if (part.name === "TableDelimiter") {
      const text = source.slice(part.from, part.to);
      divider = slots(source, part.from, part.to, [...text.matchAll(/\|/g)].map(match => ({ from: part!.from + match.index, to: part!.from + match.index + 1 })));
      alignment = tableAlignments(text);
    } else if (part.name === "TableHeader" || part.name === "TableRow") {
      const separators: TableNode[] = [];
      const cells: TableNode[] = [];
      for (let child = part.firstChild; child; child = child.nextSibling) {
        if (child.name === "TableDelimiter") { separators.push(child); }
        else if (child.name === "TableCell") { cells.push(child); }
      }
      rows.push(slots(source, part.from, part.to, separators).map(cell => ({ ...cell, node: cells.find(child => child.from >= cell.from && child.to <= cell.to) })));
    }
  }
  return rows.length && divider.length === rows[0]!.length ? { from: node.from, to: node.to, rows, divider, alignment } : null;
}

/** Escape only unescaped cell pipes; existing escapes and all other inline Markdown stay literal source. */
export function escapeTablePipes(value: string): string {
  return value.replace(/(\\*)\|/g, (_match, slashes: string) => `${slashes}${slashes.length % 2 ? "" : "\\"}|`);
}

/** Apply one cell and optional column alignment as one isolated, structurally verified Undo step. */
export function applyTableCell(view: EditorView, target: TableCellTarget, value: string, alignment: TableAlignment): boolean {
  if (view.state.readOnly) { return false; }
  const table = editableTable(view.state, target.tableFrom);
  const cell = table?.rows[target.row]?.[target.column];
  const divider = table?.divider[target.column];
  if (!table || !cell || !divider) { throw new Error("This table cell changed; select it again."); }
  if (/[\r\n\u0000]/.test(value)) { throw new Error("A table cell must stay on one line. Remove line breaks before applying."); }
  if (!["", "left", "center", "right"].includes(alignment)) { throw new Error("Choose an available column alignment."); }
  const content = escapeTablePipes(value.trim());
  const changes = [];
  if (view.state.doc.sliceString(cell.from, cell.to) !== content) { changes.push({ from: cell.from, to: cell.to, insert: content }); }
  if (table.alignment[target.column] !== alignment) {
    const dashes = view.state.doc.sliceString(divider.from, divider.to).replace(/:/g, "");
    changes.push({ from: divider.from, to: divider.to, insert: `${alignment === "left" || alignment === "center" ? ":" : ""}${dashes}${alignment === "right" || alignment === "center" ? ":" : ""}` });
  }
  if (!changes.length) { return false; }
  changes.sort((a, b) => a.from - b.from);
  const candidate = view.state.changes(changes).apply(view.state.doc);
  // Reparse in the complete document context: quotes, lists and adjacent blocks must survive.
  const next = editableTable(EditorState.create({ doc: candidate, extensions: [] }), table.from);
  const delta = candidate.length - view.state.doc.length;
  if (!next || next.to !== table.to + delta || next.rows.length !== table.rows.length || next.rows.some((row, index) => row.length !== table.rows[index]!.length)) {
    throw new Error("This content would change the table structure. Adjust the cell Markdown and try again.");
  }
  view.dispatch({ changes, annotations: [verifiedEdit.of(true), isolateHistory.of("full")], userEvent: "input.table" });
  if (!view.state.doc.eq(candidate)) { throw new Error("This edit could not be applied. Check the document size and try again."); }
  return true;
}
