# M3 GFM strikethrough

## Scope

Merged [PR #33](https://github.com/olelbis/foldmark/pull/33) projects paired GFM `~~text~~` as struck text in Visual mode. Its toolbar control toggles a selected run or the word at the cursor. The active run reveals its exact source delimiters near the caret; moving away hides them again. The formatting status names Strikethrough. Markdown source remains authoritative, including in read-only table previews. No dependency was added.

The selected word, adjacent bold/italic/link content, whitespace at marker boundaries, formatted drag selection and Undo/Redo use the existing source-preserving editor paths. Toggling only the first or last word of a struck run leaves the rest struck and keeps whitespace outside the paired tildes. Single-tilde spelling is outside the supported GFM subset. The later [M3 scope reconciliation](MARKDOWN_SUPPORT.md#m3-syntax-scope-toward-beta) records the other delivered constructs and the retained limits.

## Evidence and acceptance

- Local unit suite: 277 passing tests and one skipped diagnostic. Coverage: 94.34% statements, 88.46% branches and 97.78% lines. Focused cases cover parser nodes, Visual hidden delimiters and styling, table-cell `<del>` output, active formatting, toolbar toggle, adjacent styles, whitespace, Backspace, partial runs, undo and drag selection.
- Local production Chromium smoke: 76 passing checks. These cover the toolbar toggle, exact Markdown source, partial runs, existing tasks/tables and neighboring formatting.
- TypeScript check, Vite build, Go race tests, `go vet`, nine site tests, ad-hoc bundle signature verification and the native Wails smoke check pass locally.
- `govulncheck` reports no reachable vulnerabilities in the app. The pinned Wails CLI binary has no reachable vulnerabilities; its scan notes one advisory in a required module that this binary does not call. The locked frontend audit reports no known vulnerabilities.
- [PR #33 editor CI](https://github.com/olelbis/foldmark/actions/runs/41729982991) passed 277 frontend tests, 76/76 Chromium smoke checks, 97.78% frontend line coverage, audit and Go scan. [Desktop CI](https://github.com/olelbis/foldmark/actions/runs/41729982976) passed 86.4% Go statement coverage, native packaged smoke and security checks. [Site CI](https://github.com/olelbis/foldmark/actions/runs/41729982974) passed. All three final-head checks were green before the owner merged PR #33. Review was requested from duckbreast, but no formal review was recorded.
- Real [Visual](screenshots/m3-strikethrough-visual-2026-11-03.jpg) and [Markdown source](screenshots/m3-strikethrough-source-2026-11-03.jpg) captures show the same disposable native document on macOS 26.7.1 from `c18be87-dirty`. On 2026-11-03 the owner confirmed that toggling only “remove” leaves `remove ~~the stale claim~~`, and toggling only “claim” leaves `~~remove the stale~~ claim`, with Visual formatting intact. The build is a local development artifact, not a released alpha.

Use [`testdata/visual/strikethrough.md`](../testdata/visual/strikethrough.md) for the native check. Select “remove the stale claim”, toggle Strikethrough twice, then verify Visual/Markdown, Undo/Redo and the adjacent bold/link content. Move the caret into and out of a struck run to check delimiter reveal. The original PR #33 table preview was read-only. The later [M4 cell form](M4_TABLES.md) edits existing-cell content/alignment through its separate Apply/history workflow; direct typing into the Visual table remains protected.
