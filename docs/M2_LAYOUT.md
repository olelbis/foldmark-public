# M2 long-document layout — issue #15

## Behavior and design

On desktop-width windows, the workspace grid now fills the webview height. The left sidebar and the main writing pane scroll independently, so moving through a long Markdown document does not push the sidebar off-screen. If the window is too short for the sidebar's own contents, the sidebar can scroll to its last control. Below the existing 620 px breakpoint, the compact sidebar remains a header above the independently scrollable writing pane.

When the writing pane has more than 120 px of overflow, small accessible arrows appear below the current document in the fixed sidebar. They move directly to the start or end without changing Markdown, the cursor, or undo history. The arrow at the current endpoint is disabled; both arrows disappear when the pane has little or no overflow. Native modal file operations disable them with the other controls.

The layout uses CSS and the existing workspace controller; it does not alter Markdown parsing, source storage, native file operations, recovery drafts, or dependencies. The current toolbar and document status remain part of the writing pane and scroll with it; this issue does not introduce a sticky toolbar.

## Validation

Local branch `fix/m2-sidebar-scroll`, based on `3127aca`; macOS 26.7.1, Apple Silicon, 2026-10-26:

- `pnpm --dir frontend build`: passed TypeScript and production build. The existing advisory remains; the JavaScript bundle is 528.48 kB after adding the navigation controls.
- `pnpm --dir frontend test`: 101 tests passed, including navigation visibility, endpoint state and modal-operation disabling.
- `pnpm --dir frontend coverage`: 98.4% frontend lines (616/626) and 92.91% branches (459/494); CSS and browser geometry tests are outside Vitest's source coverage.
- `pnpm --dir frontend smoke`: 21 real Chromium tests passed. The geometry test checks independent scrolling, scroll-to-caret, one-click start/end navigation in Visual and Markdown source modes, short-document hiding, a short sidebar with reachable footer, and compact layout at 600 px width.
- `make desktop`: production arm64 bundle built with the declared macOS 26.7.1 minimum. The packaged native webview smoke passed, and `codesign --verify --deep --strict --verbose=2 build/bin/Foldmark.app` passed for local ad-hoc signing.
- Manual native observation: opened a disposable Markdown file with 150 list items, scrolled to its final line in Visual and Markdown source modes, and observed the sidebar remaining visible. In the updated bundle, the sidebar arrows moved from the start to the final line and back in Visual mode. The [real native screenshot](screenshots/m2-sidebar-scroll-2026-10-26.jpg) shows the final line and both controls. The app's About build identifier contains `-dirty` because this branch has uncommitted changes; this is not a release capture.

The owner confirmed anchored scrolling, sidebar reachability, and the start/end arrows in both modes on the native branch build. The arrows remain in the sidebar for this issue; their possible floating placement belongs to a later UX pass. All three [PR #17 checks](https://github.com/olelbis/foldmark/pull/17) passed before merge on 2026-10-26, and [issue #15](https://github.com/olelbis/foldmark/issues/15) closed with that merge. Duckbreast may report separate post-merge findings. The downloaded alpha package on another Mac is a separate M2 release check.

## Owner check on this branch

1. Open the locally built `build/bin/Foldmark.app` and use **Open…** for `/private/tmp/foldmark-sidebar-scroll-test.md`, a disposable file generated for this issue.
2. In **Visual** and **Markdown** modes, click the sidebar's down arrow to reach the final line and its up arrow to return to the title. Ordinary scrolling should still move only the writing pane.
3. Reduce the window height. Scroll the sidebar if necessary and confirm its bottom text remains reachable. Return to the document and confirm its final line remains reachable.
4. Narrow the window until the sidebar becomes a compact top row. Confirm it does not cover the editor, and that editing and scroll-to-caret still work.

Do not edit a document you need to keep for this check. Report the mode, window size and expected/actual result if something fails.
