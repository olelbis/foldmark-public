# M3 list indentation — local development evidence

## Scope

The local `feat/m3-list-indent` branch adds visible **Indent list item** and **Reduce list indentation** controls. Tab and Shift-Tab perform the same actions when the cursor is in a GFM list item, in Visual or Markdown mode. A plain paragraph keeps normal Tab focus navigation. The first list item cannot be indented without a preceding parent. No custom Markdown syntax is introduced.

The command changes indentation on the active item and its immediately nested children or continuation lines, as one undoable edit. It keeps neighboring list items, task markers, text and existing line endings unchanged. Numbered list parents use their actual marker width. Multi-item selections, tabs used as existing indentation, and complex GFM nesting remain for the wider M3 compatibility pass. The controls moved into the accessible Insert menu in PR #43; Tab and Shift-Tab remain direct shortcuts.

An empty nested bullet or task exits the list with one Enter, as an empty top-level item does. After Enter continues a nonempty nested item, a second Enter on the new empty item leaves a plain line; it does not create a parent-level bullet. This preserves one-step Undo/Redo and adds no custom syntax.

The owner also found that Enter at the end of a parent bullet with existing nested tasks created a new empty bullet *before* those tasks, changing their parent. The follow-up fix places the new sibling bullet after the entire contiguous child subtree. A reproduction using the owner's screenshot structure covers both editor modes, while a separate test keeps fenced code literal.

Visual Backspace on an empty task now removes its marker and all leading indentation and places the cursor at the beginning of the blank line. Recreating the task with the toolbar therefore starts at the intended level. The toolbar also recognizes `[ ]` at the end of a line without a trailing space, so it cannot append a second checkbox marker.

## Owner test

Use the current local app at `build/bin/Foldmark.app` with a disposable document; an older Foldmark window may continue running its previous build.

1. Enter `- Parent` and `- [ ] Child` on adjacent lines. Place the cursor in Child and press Tab. Markdown should become `- Parent` followed by `  - [ ] Child`.
2. Press Shift-Tab: Child returns to its original level. Undo and Redo should restore both states. Repeat using the two arrow controls beside the Task button, and switch between Visual and Markdown.
3. Put the cursor in an ordinary paragraph and press Tab. Focus should move to another control without adding spaces to the document. The first list item has no parent and also stays unchanged.
4. At the end of an indented bullet or task, press Enter to create the next item. With that new item empty, press Enter once more: the marker disappears, leaving a plain line. Undo and Redo should restore the marker and exit as separate steps.
5. With nested tasks already under a bullet parent, press Enter at the end of the parent's text. The new empty bullet should appear **after** the nested tasks; no child should move under the empty bullet.
6. On an empty indented task, press Backspace in Visual. The line should be empty with the cursor at its start. Click Task list: Markdown should contain one `- [ ] ` with no inherited indentation or duplicate `[ ]`.

The [Visual](screenshots/m3-list-indent-visual-2026-10-29.jpg) and [Markdown](screenshots/m3-list-indent-markdown-2026-10-29.jpg) screenshots show the new controls in a real, isolated macOS 26.7.1 development app built from `d54d35e528b8-dirty` on 2026-10-29, with only disposable text. They predate the Enter/Backspace follow-up; the controls did not change. They are not a release package.

## Local validation

- 148 frontend unit tests pass; measured coverage is 97.53% lines and 86.33% branches.
- 43 Chromium production smoke tests pass, including Tab/Shift-Tab, both editor modes, nested bullet/task exit, empty task deletion and recreation, parent continuation after descendants, fenced-code preservation, Undo/Redo, toolbar outdent and paragraph focus navigation.
- TypeScript and Vite build pass with the existing 500 kB chunk warning.
- Frontend dependency audit reports no known vulnerabilities at the high threshold.
- `make desktop-smoke` passes on Apple Silicon macOS 26.7.1. Native UI inspection confirmed Shift-Tab/Tab on a GFM task and two-Enter exit from a nested task in Markdown and Visual modes without altering adjacent lines.
- The owner confirmed the updated native app's list behavior on 2026-10-29. A downloaded package or other macOS version was not tested for this branch.

## CI and merge

[PR #25](https://github.com/olelbis/foldmark/pull/25) merged on 2026-10-29 after the editor, macOS shell and site checks passed. Its editor CI reported 148 frontend tests, 43 Chromium smoke tests, 97.53% frontend line coverage, 86.25% branch coverage and 92.4% Go statement coverage. The dependency audit found no known vulnerabilities. Duckbreast was requested as reviewer; no formal review was recorded before merge.
