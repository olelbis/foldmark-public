// SPDX-License-Identifier: GPL-3.0-only
import type { EditorState } from "@codemirror/state";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";

/** Count Unicode words in displayed document text, excluding hidden link targets,
 * image references and fenced-code language labels. Code content still counts. */
export function countWords(state: EditorState): number {
  const source = state.doc.toString();
  const tree = ensureSyntaxTree(state, source.length, 1_000) ?? syntaxTree(state);
  const hidden: { from: number; to: number }[] = [];
  tree.iterate({ enter(node) {
    if (["URL", "LinkTitle", "CodeInfo", "Image", "HTMLBlock", "HTMLTag"].includes(node.name)) {
      hidden.push({ from: node.from, to: node.to });
      return false;
    }
  } });
  const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
  let count = 0;
  let skipped = 0;
  for (const part of segmenter.segment(source)) {
    if (!part.isWordLike) { continue; }
    while (skipped < hidden.length && hidden[skipped]!.to <= part.index) { skipped += 1; }
    if (skipped >= hidden.length || hidden[skipped]!.from >= part.index + part.segment.length) { count += 1; }
  }
  return count;
}
