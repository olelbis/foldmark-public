# Keyboard shortcuts

**Status:** formatting shortcuts merged in [PR #30](https://github.com/olelbis/foldmark/pull/30); the Visual hard line break shortcut merged in [PR #35](https://github.com/olelbis/foldmark/pull/35). Both had owner native acceptance and three green CI checks. No application release has been published. These combinations target the macOS app; scope restrictions are noted below.

| Action | Shortcut | Scope |
| --- | --- | --- |
| Show or hide Outline | ⌘⌥O | Current workspace; focuses the first heading when opened (alpha.13; merged in PR #85) |
| Paragraph | ⌘0 | Active line |
| Heading 1–6 | ⌘1–⌘6 | Active line |
| Bold | ⌘B | Selection or word at cursor |
| Italic | ⌘I | Selection or word at cursor |
| Insert or edit link | ⌘K | Selection or link at cursor |
| Quote | ⌘⇧B | Selected lines, or active line |
| Bullet list | ⌘⇧U | Active item or line |
| Numbered list | ⌘⇧O | Active item or line |
| Task list | ⌘⇧T | Selected nonblank lines, or active line |
| Indent / outdent list item | Tab / ⇧Tab | Active list item and its children |
| Hard line break | ⇧Enter | Visual prose, quote or list paragraph; merged in PR #35, unavailable in code, headings, tables and empty lines |
| Export HTML… | ⌘⇧E | Native app only; opens a destination chooser without saving the `.md` (merged in PR #52) |
| Copy formatted | ⌘⇧C | Native app only; copies rich HTML and plain text without saving the `.md` (M3 branch under native review) |

[PR #32](https://github.com/olelbis/foldmark/pull/32) adds ⌘F (Find), ⌘⌥F (Find and replace), ⌘G / ⌘⇧G (next / previous match), Enter / ⇧Enter inside the Find field, and Escape to close the panel. These search shortcuts passed CI and are not part of PR #30's formatting scope. [Search behavior](M3_FIND_REPLACE.md).

Formatting shortcuts call the same commands as the toolbar. Repeating Quote, Bullet, Numbered or Task toggles that format according to the existing toolbar behavior; converting a task to a bullet or numbered item removes its checkbox. Paragraph and heading shortcuts set a level rather than toggling it. The commands leave fenced code unchanged, and file operations temporarily lock formatting.

With the merged M3 Insert menu, Tab/⇧Tab and ⇧Enter still work directly. Focus **Insert** and use ↓/↑ to open and move between available commands, Enter to apply one, or Escape to close it without editing. [Menu scope](M3_INSERT_MENU.md).

The `⌘1`–`⌘6` keys are intended for the standalone app; a browser may reserve them for tab switching. Use the visible controls if another host intercepts a combination. [M3 roadmap and acceptance](../ROADMAP.md#m3--core-writing-workflow--development-series-v010-alphan).

## macOS focus navigation

In the native app, macOS keyboard-navigation preferences affect which controls Tab reaches. With the default field-focused behavior observed on macOS 26.7.3, use **Option-Tab / Option-Shift-Tab** to include buttons in forward/backward focus order. Plain Tab still moves between text fields and selects; an open Insert menu handles Tab explicitly. No system preference is changed by Foldmark. Inside an active list, Tab/Shift-Tab retain the document's indent/outdent behavior.

The [M4 keyboard review](M4_KEYBOARD.md) records the tested controls and focus returns. VoiceOver, enlarged text and a formal contrast audit are separate deferred work.

## Local verification

- 261 frontend tests pass with 97.87% line, 88.53% branch and 94.66% statement coverage; the benchmark diagnostic is skipped by default.
- All 71 production Chromium smoke tests pass, including new real-key checks in both modes. TypeScript and the production build pass.
- The local Apple Silicon Wails bundle (`0786c13-dirty`, macOS 26.7.1) builds, verifies with ad-hoc signing and passes its disposable native webview smoke. The owner confirmed heading, list, quote, source-mode and Undo behavior in the native app on 2026-11-02. The final build also includes a read-only guard for ⌘B/⌘I, covered by automated tests.
- `pnpm audit --audit-level=high` found no known vulnerability in the locked frontend dependencies. No dependency changed in this branch.
- PR #30 CI confirmed 261 frontend tests, 97.87% frontend line coverage, 71/71 browser smoke checks and 92.4% Go statement coverage; macOS shell and site checks also passed.

## Outline navigation (alpha.13; merged in PR #85)

Within Outline, ↑/↓ and Home/End move keyboard focus, Enter jumps to the heading, and Escape returns focus to the editor. Navigation changes selection and scroll only; it does not add an Undo event. Choosing Recent or Outline opens its panel, and the adjacent −/+ control hides or shows it. The native shortcut, arrow focus and Enter jump were checked on macOS 26.7.3; the owner accepted the native trial on 25 November 2026. [Evidence](M4_OUTLINE.md).

## Visual table cells (alpha.14, merged in PR #86)

Tab reaches existing cell buttons; Enter or Space opens the cell form. In its content field, Enter applies when no IME composition is active; Tab moves to Column alignment, Cancel and Apply cell. Escape cancels and returns to the cell. With a cell button focused, ⌘Z/⌘⇧Z undo/redo the document and Escape returns to the writing editor. Within Cell content, ⌘B/⌘I format the selection or word and ⌘K opens Link fields. ⌘Z/⌘⇧Z and the dedicated Undo/Redo cell-edit buttons act only on the draft. Escape closes pending Link fields first, then cancels the cell form; Enter in Link fields applies the local link, while Apply cell commits the complete draft as one document Undo step. [Scope and native evidence](M4_TABLES.md).


## Compact header menus and About (alpha.17; merged in PR #90)

File/Export support Enter/Space, Up/Down, Home/End and Escape; Shift-Tab returns to the trigger and Tab advances through the header, then Paragraph style. File-operation shortcuts and the native File menu retain their existing commands. Foldmark → About Foldmark opens the in-app modal; Escape/Close restores focus. [Scope, captures and validation](M4_APP_MENUS.md).
