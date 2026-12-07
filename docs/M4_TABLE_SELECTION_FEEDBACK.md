# M4 Visual table selection feedback

**30 November 2026 — alpha.21/build-21 correction merged in PR #100; clean alpha.21 package now prepared locally.** The prepared alpha.20 ZIP remains unchanged. This fixes the peer-review report that selecting a range containing a table and pressing Backspace/Delete appears to do nothing.

## Reproduction and resulting behavior

On clean main `d9fec8e`, a real Workspace with a disposable BOM/CRLF Markdown table retains the document on Backspace and Delete, but its notice stays hidden. Both new tests fail at that missing-message assertion before the fix. The guard deliberately refuses direct source edits intersecting a projected table, including broad selections; it is protecting the source rather than losing it.

The existing guard now replaces a refused edit with an effect-only transaction, excluded from history. Workspace consumes that effect after the state update and uses the existing dismissible alert banner:

> To delete or replace a table, switch to Markdown mode. Select a cell to edit its contents. No changes were made.

The message stays in the current view without changing focus or opening a modal. Refusal preserves exact raw source, selection, clean/dirty state and the previous Undo/Redo event. It does not partially delete prose around the table. Dismiss restores editor focus; another refused edit can show it again. Cut still copies the selected Markdown to the clipboard, but source deletion is refused and explained.

Markdown mode remains the explicit route to structural deletion/replacement; Undo restores the source there. Supported cell-content/alignment edits and their history remain allowed. The table guard is unchanged apart from its feedback signal. This does not add Visual row/column deletion, authorize unsafe direct table rewrites, change separate paste/drop target guards or promise feedback for every other protected editor action.

## Local evidence

- Branch started from clean/aligned `d9fec8e`; mandatory immediate `pnpm --dir frontend audit:dependencies` reports no known vulnerabilities or exceptions. Node 24.22.3 differs from pinned 24.19.0; pnpm 11.25.0, existing engine warning retained.
- Two Workspace command regressions fail before the fix and pass afterward. Four new unit cases cover Backspace/Delete, exact BOM/CRLF preservation, selection/focus, prior history, unchanged clean/dirty state, partial Cut/clipboard, dismiss/retry, ordinary prose deletion, read-only handling and the suggested Markdown delete/Undo route. Existing cell-edit and transfer suites remain passing.
- `pnpm --dir frontend coverage`: 563 passing tests, one existing diagnostic skipped; 97.91% lines (3048/3113), 94.22% statements, 88.50% branches, 94.57% functions. Existing all-owned-runtime coverage and critical-module thresholds remain unchanged.
- Chromium on real production assets served by Go at a separate temporary port exercises actual select-all plus Backspace, Delete and replacement typing; the banner is visible, editor focused, file stays clean and exact downloaded BOM/CRLF bytes match. Dismiss and Markdown deletion/Undo also pass. Existing Visual table projection/cell-edit cases are included where applicable. A browser-only QA capture is kept in temporary test output; it is not a native screenshot.
- `pnpm --dir frontend build` passes strict typecheck/production build; native-tag `TestVersionMetadata` passes for alpha.21/build 21 using the existing 26.7.1 CGo flags. No dependency or native bridge runtime code changed. Prior alpha.19 Go coverage is reused under its actual label, with no fresh Go metric/scan claimed. Existing engine/bundle-size/Wails/linker warnings remain recorded.

The first browser attempt tried dismissing the message after Download had already cleared it. Reordering that assertion before Download fixes the test; no extra application fix is claimed for it.

## Native review completed in isolation

On 30 November 2026, agent-native verification completed on Apple Silicon/macOS 26.7.3 using `v0.1.0-alpha.21 (build 21; d9fec8e-table-feedback-isolated-dirty)`. A disposable native review app under `/private/tmp/foldmark-table-feedback-native` uses a distinct review bundle identifier/display name and no document-type registration. A temporary Go overlay changes only the single-instance namespace. HOME/Foundation/WebKit and TMPDIR are temporary; sandbox denies the real user home. Production source/lock policy is unchanged by this isolation setup. The normal alpha.20 app was never launched, replaced or used in this test.

- Native Open loaded only the disposable 59-byte BOM/CRLF table fixture. Visual select-all plus Backspace, Delete and replacement typing showed the actionable banner while preserving text, selection, focus and clean state. Dismiss/retry worked.
- Markdown deletion, Undo/Redo/Undo restored the table and clean state. Native Save As and final Save preserved all original bytes: UTF-8 BOM, seven CRLF sequences, SHA-256 `c098eec4adc947cefa1b2f6bf8f8be6c6ae4e6c4f58c329b41a4b1094884844b`.
- After a normal Visual insertion, refused deletion preserved the dirty document; Undo removed only the insertion, and Redo restored it. The rejected operation added no history event.
- About displayed the actual alpha.21/build-21 isolated dirty identity. The review app quit normally and its temporary LaunchServices registration was removed. The alpha.20 ZIP hash remains `f256f164372e7fc6e45c88bb770b2d07dccd1ab59999ca11d760a8c527964f52`.

Earlier automation attempts failed with an unknown/expired continuation and did not establish native behavior. A subsequent registered, live-process retry completed the checks above; those earlier infrastructure failures are resolved for this scoped verification.

![Native Visual selection refusal and actionable banner](screenshots/m4-table-selection-feedback-native-2026-11-30.jpg)

*Real native capture, 30 November 2026, Apple Silicon/macOS 26.7.3; alpha.21/build 21, `d9fec8e-table-feedback-isolated-dirty`, namespace-isolated review app, disposable document only.*

![Native About showing alpha.21 build 21 review identity](screenshots/m4-table-feedback-about-native-2026-11-30.jpg)

*Real native About capture from the same isolated build/session. This temporary review binary is not a clean deliverable or a new private ZIP.*

README/roadmap/changelog and table/getting-started/version/site guidance reflect this local scope. SECURITY.md, dependency inventory and site source were reviewed: no policy/dependency/reporting/source-copy change is needed. Primary historical native images keep their original labels; the captures above document this correction. No owner acceptance, new alpha.21 package, second-Mac result or arbitrary downgrade compatibility is inferred. The owner authorized autonomous commit/push/PR for this turn; the owner confirmed PR #100 merged. No formal review or CI result is recorded. Actions remains disabled; no workflow, delivery or publication occurred.
