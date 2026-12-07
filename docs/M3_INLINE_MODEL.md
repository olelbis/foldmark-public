# M3 inline-run refactor

## First extraction

`frontend/src/editor/inline-runs.ts` now derives complete inline source spans from the GFM syntax tree for bold, italic, strikethrough, inline code and links. It exposes the opener/content/closer boundaries without reparsing inline Markdown with regex. Visual deletion and whitespace input use this shared query. The editor's accepted commands are unchanged in this first slice; the remaining handlers stay in `input.ts` until equivalent regressions cover each move.

## Clipboard extraction

`frontend/src/editor/clipboard.ts` owns Visual copy/cut and full quoted-line range expansion. This move changes no clipboard MIME types, text, selection or Undo behavior. TypeScript and all 325 frontend tests pass; the production build and six focused Chromium smoke checks pass, including whole combined-format and quoted-line cut/paste. The full browser suite still needs a final run after all slices.

## List and task extraction

`frontend/src/editor/block-edit.ts` now owns empty-item removal, task-to-bullet Backspace, list continuation and the source-mode list keymap. The handlers were moved without changing their logic or accepted behavior. TypeScript, all 325 frontend tests, the production build and 18 focused Chromium list/task/indent smoke checks pass. The remaining block-boundary handlers still live in `input.ts`.

## Block-boundary extraction

The same module now owns fence and thematic-break boundaries, quote-line Delete, block-prefix caret protection and Enter before block text. No handler logic changed. TypeScript and all 325 frontend tests pass; 23 focused Chromium checks for code, quote and horizontal rules pass on rebuilt assets. The later inline edit refactor can now work without moving these block rules again.

## Parser-based quote boundaries

`inline-runs.ts` now finds complete one-line runs at a quote boundary directly from the syntax tree, including nested `***` and link destinations. `input.ts` no longer regex-parses an inline run before joining quoted lines or deleting beside a formatted run. Existing user-visible joins remain unchanged: TypeScript, 327 frontend tests, production build and 27 focused Chromium quote/link/Backspace checks pass. The generated adjacent-bold property case remains open for the next editing step.

## Inline handler extraction

`inline-edit.ts` now owns the existing Visual Backspace, quote join, Enter split, whitespace and selection-replacement handlers. `input.ts` wires these to key and DOM events. This move changed no behavior: TypeScript, all 327 frontend tests, production build and all 79 Chromium smoke checks passed at that stage.

## Adjacent-run integrity

Backspace or Delete across a plain line break now coalesces two matching parsed inline runs into one complete run. This fixes the generated `a **bold**\n**b**` → `a **boldb**` sequence and its forward-Delete counterpart without adding regex-based inline parsing. Unit regressions were red before the fix and green after it; two production Chromium checks exercise the actual keys. The fixed property cases `3141592729` and `3141593546` pass. All five bases (`0x51a7cafe`, `12345`, `987654321`, `3141592653`, `2718281828`) pass 2,000 sequences in each model with zero reported invariant failures. This finite sample is regression evidence, not proof that every edit sequence is safe.

Final local validation: 333 frontend tests pass; lines 98.08%, branches 88.88%, statements 94.71%, including `input.ts` statements 91.66% above its 90% gate. TypeScript check, production build and all 81 Chromium smoke checks pass after the final wiring move. The separate native bundle smoke passed on macOS 26.7.1; the owner confirmed Backspace and Delete joining matching bold runs, source, Undo and adjacent quoted formatting in the native app on 2026-11-05. [PR #39](https://github.com/olelbis/foldmark/pull/39) merged on 2026-11-05; CI review and badge refresh remain with the owner.

## Final wiring extraction

The remaining Visual DOM input handler is in `inline-edit.ts`, and paste handling is in `clipboard.ts`. `input.ts` now only registers the keymap and event handlers. This is a mechanical move: clipboard formats, code-paste confirmation, selections and editing order are unchanged. The owner-approved native join behavior above remains the acceptance reference.

## Local evidence

- TypeScript check and production build passed.
- 333 frontend tests passed, including parser-model and adjacent-run regressions.
- 81 production Chromium smoke tests passed after the final wiring move.
- No dependencies, Go code, storage, recovery, export or site behavior changed.

## Next slices and limit

The mechanical extractions and native join check are complete. The native Japanese Romaji check was subsequently recorded in [PR #82](https://github.com/olelbis/foldmark/pull/82). The suite retains BOM/CRLF and exact-byte Undo regressions. A broader one-rule rewrite of every inline edit is deferred unless a failing acceptance case justifies it; replacing all handlers at once would exceed the behavior-preservation scope of PR #39.
