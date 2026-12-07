// SPDX-License-Identifier: GPL-3.0-only
import { EditorState, StateEffect, StateField, Transaction } from "@codemirror/state";
import type { ChangeSet, Extension } from "@codemirror/state";
import { history, historyField, invertedEffects, isolateHistory } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { applySourceChanges, normalizeSource } from "./source";
import type { SourceChange } from "./source";

/** Restore exact raw bytes represented as UTF-8 text during undo and redo. */
const restoreSource = StateEffect.define<string>();

/**
 * CodeMirror joins adjacent input/delete within this window into one undo event.
 * Must stay the default `newGroupDelay` of the pinned `@codemirror/commands` history.
 */
const historyGroupDelay = 500;

/** Same join predicate as `@codemirror/commands` 6.11.1 (`input.type` and `delete`). */
const joinableUserEvent = /^(?:input\.type|delete)(?:\.|$)/;

/** Enough of the untyped history field to predict whether the next edit joins the top event. */
interface HistoryEventShape {
  readonly changes?: ChangeSet;
  readonly selectionsAfter?: readonly unknown[];
}

interface HistoryShape {
  readonly done: readonly HistoryEventShape[];
  readonly prevTime: number;
}

/** Accept only the history shape this prediction reads; anything else keeps a fresh snapshot. */
function isHistory(value: unknown): value is HistoryShape {
  if (!value || typeof value !== "object") { return false; }
  const historyState = value as HistoryShape;
  return Array.isArray(historyState.done) && typeof historyState.prevTime === "number";
}

/** Mirror history's adjacency check: ranges are compared in the pre-transaction document. */
function changesTouch(previous: ChangeSet, next: ChangeSet): boolean {
  const ranges: number[] = [];
  previous.iterChangedRanges((from, to) => { ranges.push(from, to); });
  let adjacent = false;
  next.iterChangedRanges((_from, _to, from, to) => {
    for (let index = 0; index < ranges.length;) {
      const start = ranges[index++] ?? 0;
      const end = ranges[index++] ?? 0;
      if (to >= start && from <= end) { adjacent = true; }
    }
  });
  return adjacent;
}

/**
 * Report whether CodeMirror will merge this edit into the current undo event.
 * A merged edit must not carry another full-document snapshot: history keeps every
 * inverted effect, but undo only needs the bytes from the start of the group.
 * An unrecognized history shape returns false, which preserves the previous snapshot-per-edit behavior.
 */
function sharesUndoGroup(transaction: Transaction): boolean {
  const userEvent = transaction.annotation(Transaction.userEvent);
  const composition = userEvent === "input.type.compose";
  if (!composition && userEvent && !joinableUserEvent.test(userEvent)) { return false; }
  const recorded = transaction.startState.field(historyField, false);
  if (!isHistory(recorded)) { return false; }
  const isolate = transaction.annotation(isolateHistory);
  const previousTime = isolate === "full" || isolate === "before" ? 0 : recorded.prevTime;
  const last = recorded.done[recorded.done.length - 1];
  if (!last?.changes || last.changes.empty) { return false; }
  if (composition) { return true; }
  if (!Array.isArray(last.selectionsAfter) || last.selectionsAfter.length > 0) { return false; }
  const time = transaction.annotation(Transaction.time);
  if (typeof time !== "number" || time - previousTime >= historyGroupDelay) { return false; }
  return changesTouch(last.changes, transaction.changes.invert(transaction.startState.doc));
}

/** Raw Markdown is authoritative; the editor document is its normalized projection. */
export const rawSource = StateField.define<string>({
  /** Initialize the default projection; imported documents override this field. */
  create(state) {
    return state.doc.toString();
  },
  /** Change only edited ranges, or restore the raw source carried by history. */
  update(source, transaction) {
    const restore = transaction.effects.findLast((effect) => effect.is(restoreSource));
    if (restore) {
      // One undo event can still carry several snapshots; the oldest retained one is authoritative.
      const restored = restore.value as string;
      if (normalizeSource(restored) !== transaction.newDoc.toString()) {
        throw new Error("Raw source and editor history diverged");
      }
      return restored;
    }
    if (!transaction.docChanged) {
      return source;
    }
    const changes: SourceChange[] = [];
    transaction.changes.iterChanges((from, to, _fromNew, _toNew, insert) => {
      changes.push({ from, to, insert: insert.toString() });
    });
    return applySourceChanges(source, changes);
  },
});

/** Build an editor state whose history also preserves mixed line endings and BOM. */
export function documentState(source: string, extensions: Extension = []): EditorState {
  return EditorState.create({
    doc: normalizeSource(source),
    extensions: [
      markdown({ base: markdownLanguage }),
      rawSource.init(() => source),
      history(),
      invertedEffects.of((transaction) => {
        if (!transaction.docChanged || sharesUndoGroup(transaction)) { return []; }
        return [restoreSource.of(transaction.startState.field(rawSource))];
      }),
      extensions,
    ],
  });
}
