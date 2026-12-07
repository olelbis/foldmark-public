// SPDX-License-Identifier: GPL-3.0-only
import type { EditorState } from "@codemirror/state";
import { syntaxTree } from "@codemirror/language";
type SyntaxNode = ReturnType<ReturnType<typeof syntaxTree>["resolveInner"]>;

/** Source spans of one parsed inline construct, including its paired markers. */
export interface InlineRun {
  readonly kind: "bold" | "italic" | "strike" | "code" | "link";
  readonly from: number;
  readonly to: number;
  readonly contentFrom: number;
  readonly contentTo: number;
  readonly closerFrom: number;
  readonly closerTo: number;
}

/** A complete one-line run used when joining two visible block lines. */
export interface BoundaryInlineRun extends InlineRun {
  readonly opener: string;
  readonly content: string;
  readonly closer: string;
  readonly source: string;
  readonly identity: string;
}

/** Read a complete parsed node without interpreting its Markdown with regex. */
function parsedRun(state: EditorState, node: SyntaxNode): InlineRun | undefined {
  const kind = { StrongEmphasis: "bold", Emphasis: "italic", Strikethrough: "strike",
    InlineCode: "code", Link: "link" }[node.name] as InlineRun["kind"] | undefined;
  if (!kind || (kind === "link" && !node.getChild("URL"))) { return; }
  const markName = kind === "link" ? "LinkMark" : kind === "code" ? "CodeMark"
    : kind === "strike" ? "StrikethroughMark" : "EmphasisMark";
  const marks = node.getChildren(markName);
  const first = marks[0];
  const last = kind === "link" ? marks.find((mark) => state.sliceDoc(mark.from, mark.to) === "]") : marks[marks.length - 1];
  if (!first || !last || first === last) { return; }
  return { kind, from: node.from, to: node.to, contentFrom: first.to,
    contentTo: last.from, closerFrom: last.from, closerTo: node.to };
}

/** Find complete inline runs at a source position, innermost first. */
export function inlineRunsAt(state: EditorState, position: number): readonly InlineRun[] {
  const runs: InlineRun[] = [];
  for (const bias of [1, -1] as const) {
    for (let node = syntaxTree(state).resolveInner(position, bias); node; node = node.parent!) {
      const run = parsedRun(state, node);
      if (!run || runs.some((existing) => existing.from === run.from && existing.to === run.to)) { continue; }
      runs.push(run);
    }
  }
  return runs;
}

/** Find a whole inline run touching the start or end of one source line. */
export function boundaryInlineRun(state: EditorState, from: number, to: number, side: "start" | "end"): BoundaryInlineRun | undefined {
  const runs: InlineRun[] = [];
  syntaxTree(state).iterate({ from, to, enter(ref) {
    const run = parsedRun(state, ref.node);
    if (run && run.from >= from && run.to <= to &&
      (side === "start" ? run.from === from : run.to === to)) { runs.push(run); }
  } });
  // Prefer the outermost construct, then fold a nested run covering its whole
  // content into a combined *** marker when the parser represents it as */**.
  const outer = runs.sort((a, b) => b.to - b.from - (a.to - a.from))[0];
  if (!outer) { return; }
  let contentFrom = outer.contentFrom;
  let contentTo = outer.contentTo;
  for (;;) {
    const nested = inlineRunsAt(state, contentFrom).find((run) =>
      run.from === contentFrom && run.to === contentTo && run.kind !== "link");
    if (!nested) { break; }
    contentFrom = nested.contentFrom;
    contentTo = nested.contentTo;
  }
  const opener = state.sliceDoc(outer.from, contentFrom);
  const content = state.sliceDoc(contentFrom, contentTo);
  const closer = state.sliceDoc(contentTo, outer.to);
  if (!content || (outer.kind !== "code" && !content.trim())) { return; }
  return { ...outer, contentFrom, contentTo, closerFrom: contentTo, opener, content, closer,
    source: state.sliceDoc(outer.from, outer.to), identity: outer.kind === "link" ? `link:${closer}` : opener };
}

/** Find the innermost complete inline run at a source position. */
export function inlineRunAt(state: EditorState, position: number): InlineRun | undefined {
  return inlineRunsAt(state, position)[0];
}
