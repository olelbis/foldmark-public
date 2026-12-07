# M3 list continuation and conversion — local fix evidence

## Problem and behavior

[Issue #23](https://github.com/olelbis/foldmark/issues/23) records two reproduced regressions in the merged M3 task-list controls. On an empty continuation item, CodeMirror's default Markdown Enter command made a loose list by inserting a blank line; the user needed another Enter to remove the marker. The toolbar also treated a task as an ordinary bullet, so selecting **Bullet list** removed the entire list prefix instead of keeping a bullet.

The merged `fix/m3-list-continuation` change configures the existing Markdown continuation command to exit an empty bullet or task on one Enter in Visual and Markdown modes. Enter after a nonempty item still starts the next item immediately; a new task is unchecked. The **Bullet list** and **Numbered list** buttons now convert a task into the requested plain list type. The **Task list** button converts an ordinary bullet or numbered item into a task. A second click on an already plain bullet/numbered item still removes that list format. These edits act on the targeted item and remain undoable.

The fix uses the pinned CodeMirror Markdown package and adds no dependency. It does not change the semantics of an explicitly typed blank line, nested-list indentation rules, or wider GFM compatibility.

## Owner test

Use the freshly rebuilt `build/bin/Foldmark.app` or the isolated temporary test copy and a disposable document. A Foldmark window opened before rebuilding still runs the earlier code.

1. In Visual, create `First` as a bullet. Press Enter: a second empty bullet appears immediately. Press Enter again without typing: the empty bullet disappears and the cursor is in a plain line, with no extra blank line between items.
2. Repeat with a task. The next task should be unchecked; one Enter on that empty task exits the list. Type a second item before pressing Enter and check that no blank line appears before the following item.
3. Make `- [ ] Task` followed by `- Bullet`. Click the task and choose **Bullet list**: it becomes `- Task`. Click the neighboring bullet and choose **Task list**: it becomes `- [ ] Bullet`. Undo/Redo should restore each edit, and switching Visual/Markdown should retain the exact source.

The [Visual](screenshots/m3-list-flow-visual-2026-10-29.jpg) and [Markdown](screenshots/m3-list-flow-markdown-2026-10-29.jpg) screenshots are from a real local macOS 26.7.1 development app on 2026-10-29, built from `e6b3951fade1-dirty` with disposable content. The screenshot copy used a temporary bundle ID to avoid the owner's open documents. These images show presentation and source without a stray line; the interaction proof is in the smoke tests. They are not screenshots of a downloadable alpha.

## Local validation

- Frontend: 138 unit tests in 14 files pass; measured line coverage is 97.85% and branch coverage is 87.32%.
- Chromium production smoke: 37 tests pass, including Visual/Markdown Enter, list continuation, adjacent task/bullet conversion and Undo.
- TypeScript and Vite build pass with the existing 500 kB chunk warning.
- `pnpm --dir frontend audit:dependencies`: no known high-severity findings.
- `make desktop-smoke` passes for the locally built Apple Silicon app. The isolated screenshot copy was ad hoc signed and verified.
- The owner confirmed the native bullet/task continuation and conversion checks on 2026-10-29. No downloaded package or other macOS version was tested by this fix.

## CI and merge

[PR #24](https://github.com/olelbis/foldmark/pull/24) merged as `ed465b9` on 2026-10-29 and closed issue #23. Its Editor checks, Desktop shell checks and Site checks all passed. The Editor checks log reports 97.85% frontend line coverage, 87.32% frontend branch coverage and 92.4% Go statement coverage. Duckbreast was requested as a reviewer, but no formal review was recorded before the owner merged the PR.
