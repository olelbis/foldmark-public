# M3 Visual inline boundaries

## Scope

This focused first step protects four user edits while keeping the current input architecture. Enter splits a complete emphasis, strong, strikethrough or combined run into paired runs on both lines, retaining quote or list prefixes. Bold applied directly before an existing bold run extends it. Backspace removes a final visible grapheme with its now-empty delimiters. Revealing a multi-line formatted run keeps quote markers hidden. Exact-source Undo remains available.

The change does not replace the existing regex-based input handlers with a syntax-tree inline-run model. Table deletion and Visual search over hidden link destinations belong to separate M3/M4 work.

## Local validation

- Frontend TypeScript check and production build: passed.
- Frontend coverage: 319 tests passed; lines 97.92%, branches 88.50%. The configured thresholds passed.
- Production Chromium smoke: 79 passed after rebuilding the final frontend assets.
- Native macOS bundle smoke: passed on the separate `fix/m3-inline-boundary-regressions` development build. It mounted the webview, edited Unicode, switched modes, restored history, and saved and reopened disposable files.
- Deterministic property test: the default `0x51a7cafe` seed and additional bases `12345`, `987654321`, and `2718281828` passed 2,000 sequences per model. The three recorded review seeds `14209`, `987655271`, and `3141593622` have fixed regression cases that pass.
- Base `3141592653` still reports one failure in each model after 2,000 sequences: a generated sequence creates adjacent `**` runs whose source becomes ambiguous before Backspace. This is a separate inline-run normalization problem for the subsequent parser-based refactor. It does not pass the external proposal's five-seed gate and is not claimed as complete.

## Native review

The owner confirmed all cases in `testdata/visual/inline-boundaries.md` in the separate development app on 2026-11-05: Enter inside `bold title`, both `ital text` examples and `bold text` retains paired styles and Undo; Bold on `a` before `**bold**` produces `**abold**`; the multi-line bold quote keeps `>` hidden; Backspace after the final `b` removes the letter and its empty delimiters. Active `*`/`**` appearing at the caret is the accepted syntax-reveal behavior.

Candidate-based IME, drag and large-document performance remain outside this focused step.
