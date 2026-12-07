// SPDX-License-Identifier: GPL-3.0-only
import { isolateHistory, redo, undo, redoDepth, undoDepth } from "@codemirror/commands";
import type { Transaction } from "@codemirror/state";
import { inlineFormat, inlineLinkEdit } from "./commands";
import type { LinkTarget } from "./commands";
import { documentState } from "./document";
import { selectionTouchesCode } from "./code";
import { activeFormatting } from "./formatting";

/** Isolate cell typing/formatting history until Apply commits one document edit. */
export class CellDraft {
  state;

  /** Seed one inline-source draft without a document edit or persistent storage. */
  constructor(value: string) { this.state = documentState(value); }

  /** Read the current inline Markdown; callers render it only through safe DOM nodes. */
  get value(): string { return this.state.doc.toString(); }
  /** Report draft-history availability without touching the main document's history. */
  get canUndo(): boolean { return undoDepth(this.state) > 0; }
  /** Report whether a canceled draft edit can be restored locally. */
  get canRedo(): boolean { return redoDepth(this.state) > 0; }

  /** Sync textarea text and UTF-16 selection while preserving neighboring draft history. */
  sync(value: string, from: number, to: number): void {
    const previous = this.value;
    let start = 0;
    while (start < previous.length && start < value.length && previous[start] === value[start]) { start += 1; }
    let oldEnd = previous.length;
    let newEnd = value.length;
    while (oldEnd > start && newEnd > start && previous[oldEnd - 1] === value[newEnd - 1]) { oldEnd -= 1; newEnd -= 1; }
    this.state = this.state.update({
      changes: previous === value ? undefined : { from: start, to: oldEnd, insert: value.slice(start, newEnd) },
      selection: { anchor: from, head: to }, userEvent: "input.type",
    }).state;
  }

  /** Reuse the document's parser-aware inline command, refusing literal-code positions. */
  format(marker: "*" | "**"): boolean {
    if (selectionTouchesCode(this.state) || activeFormatting(this.state).code) { return false; }
    const transaction = this.state.update({ ...inlineFormat(this.state, marker), annotations: isolateHistory.of("full") });
    this.state = transaction.state;
    return transaction.docChanged;
  }

  /** Reuse URL validation/serialization, keeping changes local to this source snapshot. */
  link(target: LinkTarget, label: string, destination: string): void {
    if (activeFormatting(this.state).code) { throw new Error("Leave code text before adding a link."); }
    if (target.autolink && label.trim() === target.label && destination.trim() !== target.url) { label = destination; }
    this.state = this.state.update(inlineLinkEdit(this.state, target, label, destination)).state;
  }

  /** Undo or redo only the draft, never the authoritative document behind its form. */
  history(forward: boolean): void {
    const dispatch = (transaction: Transaction): void => { this.state = transaction.state; };
    (forward ? redo : undo)({ state: this.state, dispatch });
  }
}
