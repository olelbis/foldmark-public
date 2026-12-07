# M3 task-list control — scope and evidence

## Scope

[PR #22](https://github.com/olelbis/foldmark/pull/22) added a **Task list** toolbar button in Visual and Markdown modes. On a plain line it inserts `- [ ]`; on an existing bullet or numbered item it keeps that item's marker and adds `[ ]`. A selected range formats its nonblank lines in one undo step without taking the following unselected line. Clicking the button again removes task markers from an all-task selection while retaining the original list markers. In Visual, a checkbox replaces each GFM task marker and can be checked or unchecked without rewriting its label or neighboring Markdown. Markdown mode shows the exact `- [ ]` and `- [x]` source. If Backspace or Delete removes only the `x` from a recognized `[x]` task, Foldmark inserts the required space, retaining a valid unchecked `[ ]` marker in one undo step. Other bracketed text and whole-marker removal remain unchanged.

This is task-list editing, not complete GFM list compatibility. This original branch did not add a task shortcut, reorder items, or provide a separate nested-list editor. [PR #30](https://github.com/olelbis/foldmark/pull/30) later added ⌘⇧T; general reordering and broader nested-list editing remain open; the focused complete-task drag correction merged in PR #60 is recorded below. The existing paragraph/list controls and source mode remain available.

[Issue #23](https://github.com/olelbis/foldmark/issues/23) tracked a later list continuation and toolbar conversion regression; its merged fix and owner test evidence are in [M3_LISTS.md](M3_LISTS.md).

## Owner test

Open the local `build/bin/Foldmark.app` and use a disposable document:

1. In Visual, type `Plan`, click **Task list**, then click the checkbox. Confirm the check appears, one **Undo** removes the check, and **Redo** restores it.
2. Switch to **Markdown**. Confirm the source reads `- [x] Plan`; click **Task list** to remove the task format while keeping the list item (`- Plan`).
3. In Markdown, try `- parent`, `  - child`, then `Neighbor`. Select only the first two lines and click **Task list**. Confirm they become `- [ ] parent` and `  - [ ] child` while `Neighbor` stays untouched. Undo once to restore both lines.
4. Return to Visual and check that nested tasks show one checkbox each, without a separate bullet beside it. Switch modes again and confirm no characters are lost.
5. In Markdown, place the caret just after the `x` in `- [x] Plan` and press Backspace. Confirm the source becomes `- [ ] Plan`, Visual shows an empty checkbox, and one Undo restores `[x]`.

The [Visual](screenshots/m3-task-list-visual-2026-10-29.jpg) and [Markdown](screenshots/m3-task-list-markdown-2026-10-29.jpg) captures come from the real local macOS 26.7.1 app on 2026-10-29, build label `762eda476b1b-dirty`, with a disposable unsaved document. This is not a downloaded alpha or another macOS compatibility test.

## Validation

- Frontend unit suite: 138 tests pass in 14 files. Frontend line coverage measured on the branch is 97.95%; the badge shows that measured value.
- Production Chromium smoke: 32 tests pass, including checkbox, selected nested lines, deletion of the checked glyph, source round-trip and undo.
- TypeScript and Vite build pass. The existing 500 kB bundle warning remains; this work adds no dependency.
- `pnpm --dir frontend audit:dependencies` reports no known high-severity findings for the locked frontend graph.
- `make desktop-smoke` passes for the local Apple Silicon development bundle. It does not simulate every physical click or a downloaded package.
- Native Visual and Markdown screenshots were inspected. The owner confirmed the reported source-mode `[x]` deletion case fixed. All three [PR #22 CI jobs](https://github.com/olelbis/foldmark/pull/22) passed before merge as `217b53c`; no downloaded-alpha test is claimed. Duckbreast's review request was recorded, but no review decision is claimed here.


## Complete-task drag follow-up (merged in PR #60)

**Problem:** selecting `[ ] Task with **bold** text.` in Visual and dragging it carried the task marker and label but left the hidden `- ` behind, with or without a horizontal rule. This is independent of the pointer-geometry correction in PR #57 and the paste/drop separator correction in PR #59.

**Merged behavior:** `inlineDragRange` first expands complete inline runs, then uses the existing Markdown syntax tree to recognize a selection from a task checkbox through the end of exactly one complete list item (optionally including its final newline). Only that complete selection gains its list marker and leading indentation. Checked state, original bullet/number spelling, children and nested indentation travel as source; CodeMirror's existing native drag/drop and history continue to perform the edit. A parent whose descendants are not selected is not promoted to a complete task move. An already included prefix is retained. The existing cancellation handler restores the previous selection when a drag makes no document change. No dependency, storage, export, Go or CSS change is involved.

**Limits:** a label-only selection, a checkbox-only selection and partial text remain ordinary selections. Quoted tasks and selections spanning several sibling items do not gain an extra block prefix in this slice. This is source-preserving selection expansion, not a general block-reordering command: choose an empty destination line with suitable paragraph separation to retain a standalone task. Dropping into the middle of prose follows the resulting Markdown. Markdown-mode drag is unchanged. Broader quote/multi-item/block placement behavior remains future work, not accepted functionality here.

### Validation and presentation

- Regression tests failed before the source change: eight new unit cases reproduced the missing prefix, including nested items and exact BOM/CRLF Undo/Redo. The final suite passes 403 tests with one existing diagnostic skipped: 97.74% lines, 94.02% statements and 87.96% branches overall; `drag.ts` reaches 100% lines and 94.11% branches.
- All 107 production Chromium smoke tests pass, including eight task-drag checks; the same eight focused checks pass in WebKit. The suite verifies exact Markdown, one checkbox with its original state, neighboring rules, nested descendants, partial formatted-text movement, Visual/Markdown switching and Undo/Redo. A DOM selection beginning at the rendered checkbox exercises the reported boundary; a synthetic cancelled drag verifies selection restoration. Test access to CodeMirror's pinned `cmTile.view` internals must be revisited on upgrades.
- Strict TypeScript check and production Vite build pass. The existing >500 kB bundle warning remains. The locked frontend audit reports no known vulnerabilities. Go and dependency files are unchanged.
- The locally signed Apple Silicon bundle passes `codesign --verify --deep --strict` and the packaged native webview smoke on macOS 26.7.1. Build label: `1ed304f508ad-dirty`. Native UI automation opened a disposable document but changed the selection without completing the drag; it does not establish native gesture acceptance. The owner subsequently confirmed that native task movement and Undo/Redo work in this build on 2026-11-16. This is owner-reported acceptance of that gesture; it does not claim a separate manual pass over every nested, quoted or clipboard variant. CI and merge remain with the owner.
- Tooling: pnpm 11.25.0, Go 1.27.4, available Node 24.22.1 (the project pins 24.19.0, so the local engine warning is retained). The final CI reports below measured the committed PR head separately from these local checks.
- README coverage badges now link to the measured PR #60 final-head CI reports. Website feature copy and the existing dated native screenshots remain representative: no control or visual style was added. No public site deployment or release is part of this work.

### Final CI and merge

Both final-head [editor](https://github.com/olelbis/foldmark/actions/runs/43875915155) and [desktop](https://github.com/olelbis/foldmark/actions/runs/43875915230) checks passed on `c01e81b`. CI confirms 403 frontend tests with one existing diagnostic skipped, 107 Chromium smoke tests, 97.74% frontend lines, 94.02% frontend statements and 87.96% frontend branches. The desktop artifact measures 90.2% critical Go statements (996/1,104). Locked frontend dependency and application/build-tool vulnerability checks passed with no reachable findings; WebKit's eight focused task checks are local evidence. The owner merged [PR #60](https://github.com/olelbis/foldmark/pull/60) as `74a11d6` on 2026-11-16. No application release includes this change yet.

### Native owner check

Use a development bundle built from a revision containing PR #60 (`build/bin/Foldmark.app` in that checkout) and the disposable [task drag fixture](../testdata/visual/task-drag.md). In Visual select a complete task including its checkbox, drag it to one of the empty lines after “After”, and verify exactly one task with the same checked state appears there and no bullet remains at the old location. Repeat without the horizontal rule and with the complete nested child plus its grandchild. Switch to Markdown to inspect the exact prefix and indentation. One Undo must restore the complete original; Redo must reproduce the move. Moving just “bold” must keep the original task checkbox and move only the formatted fragment. The owner confirmed native task movement and Undo/Redo on 2026-11-16; the nested and partial-fragment variants remain available for broader manual review and have automated browser coverage.
