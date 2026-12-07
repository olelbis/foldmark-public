// SPDX-License-Identifier: GPL-3.0-only
import type { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { visualProjection } from "./visual";

/** Offsets use the normalized CodeMirror document, not the raw file's newline bytes. */
export interface SearchMatch {
  readonly from: number;
  readonly to: number;
}

/** Find literal, non-overlapping text without changing match offsets under Unicode folding. */
export function findMatches(source: string, query: string, matchCase = false): SearchMatch[] {
  if (!query) { return []; }
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(escaped, matchCase ? "gu" : "giu");
  return Array.from(source.matchAll(pattern), (match) => ({
    from: match.index,
    to: match.index + match[0].length,
  }));
}

/** Cache the canonical hidden ranges for one immutable editor state. */
const hiddenByState = new WeakMap<EditorState, readonly SearchMatch[]>();

function hiddenRanges(state: EditorState): readonly SearchMatch[] | null {
  const cached = hiddenByState.get(state);
  if (cached) { return cached; }
  // A newly opened document may not have finished incremental parsing yet.
  // Never offer a Visual replacement until its full hidden-source map exists.
  if (!ensureSyntaxTree(state, state.doc.length, 1_000)) { return null; }
  const hidden: SearchMatch[] = [];
  // Use the canonical projection: caret-driven syntax reveal is temporary and
  // must not change search counts or expose a link destination to Replace All.
  visualProjection(state).hidden.between(0, state.doc.length, (from, to) => { hidden.push({ from, to }); });
  hiddenByState.set(state, hidden);
  return hidden;
}

/** Search the source offsets represented by text in Visual, never hidden Markdown. */
export function findVisibleMatches(state: EditorState, query: string, matchCase = false): SearchMatch[] {
  const matches = findMatches(state.doc.toString(), query, matchCase);
  if (!matches.length) { return matches; }
  const hidden = hiddenRanges(state);
  if (!hidden) { return []; }
  return matches.filter((match) => {
    let blocked = false;
    // Both arrays are source ordered. Skip earlier decorations with a binary
    // search so a frequent query does not rescan a long document for each hit.
    let low = 0;
    let high = hidden.length;
    while (low < high) {
      const middle = (low + high) >>> 1;
      if (hidden[middle]!.to <= match.from) { low = middle + 1; }
      else { high = middle; }
    }
    for (let index = low; index < hidden.length; index += 1) {
      const span = hidden[index]!;
      if (span.from >= match.to) { break; }
      // A table is one replacement widget. Its cell text remains visible and
      // searchable even though the widget replaces the complete source table.
      let tableCell = false;
      if (span.from <= match.from && span.to >= match.to) {
        const leaf = syntaxTree(state).resolveInner(match.from, 1);
        for (let node: typeof leaf | null = leaf; node; node = node.parent) {
          if (node.name === "TableCell" && node.to >= match.to) { tableCell = true; break; }
        }
        if (tableCell) {
          syntaxTree(state).iterate({ from: match.from, to: match.to, enter(node) {
            if (["EmphasisMark", "StrikethroughMark", "CodeMark", "LinkMark", "URL"].includes(node.name) &&
              node.from < match.to && node.to > match.from) { tableCell = false; }
          } });
        }
      }
      if (!tableCell) { blocked = true; break; }
    }
    return !blocked;
  });
}

/** Wrap to the first result when no later result exists. */
export function firstMatchAtOrAfter(matches: readonly SearchMatch[], offset: number): number {
  if (!matches.length) { return -1; }
  const index = matches.findIndex((match) => match.from >= offset);
  return index < 0 ? 0 : index;
}
