# M3 Insert menu

**Status:** [PR #43](https://github.com/olelbis/foldmark/pull/43) merged. Owner native interaction passed on 2026-11-09. No release includes it.

The toolbar keeps heading, inline formatting, lists, quote and link visible. Merged PR #43 grouped five secondary commands under **Insert**: reduce indentation, indent list item, code block, horizontal rule and hard line break. The commands retain their previous source edits, selection behavior and Undo history. Tab/⇧Tab and ⇧Enter remain direct shortcuts. Merged [PR #45](https://github.com/olelbis/foldmark/pull/45) adds a sixth, native-only item for copying an image into the saved document's folder. Table editing remains separate roadmap work.

The button exposes expanded state and a named menu to assistive technology. Enter or Space opens it; ↑/↓ moves among visible, enabled items, Home/End jumps to the edges, Escape returns focus to Insert, and Tab or a click elsewhere closes it. Disabled line breaks remain unavailable in Markdown mode or unsupported syntax contexts. The menu uses the project palette in both themes and stays inside the narrow workspace layout.

## Local checks

- TypeScript check and production frontend build pass.
- 355 frontend tests pass locally with 97.90% line and 88.60% branch coverage; two new tests check keyboard navigation, selection and one-step Undo. The existing formatting tests remain intact. The merged [PR #43 Editor CI](https://github.com/olelbis/foldmark/actions/runs/42623743833) confirms 355 frontend tests, 97.90% frontend line coverage and 92.5% Go statement coverage. The separate [Desktop CI](https://github.com/olelbis/foldmark/actions/runs/42623743850) reports 86.6% Go statements with its own coverage profile; [Site CI](https://github.com/olelbis/foldmark/actions/runs/42623743744) also passed. README badges use the Editor CI profile for continuity.
- 83 production Chromium smoke checks pass, including a narrow-width menu and all previously covered commands now reached through Insert.
- The Apple Silicon Wails bundle builds, passes strict ad-hoc signature verification and its disposable native webview smoke passes. The owner confirmed list indentation, horizontal rule, Undo and keyboard dismissal in the native app on 2026-11-09. [A real native capture](screenshots/m3-insert-menu-visual-2026-11-09.jpg) shows the menu over the [disposable sample](../testdata/visual/insert-menu.md); build `a2d1091-dirty`, macOS 26.7.1. Previous screenshots remain labeled as earlier builds.
- All 10 site tests pass. `pnpm audit --audit-level=high` found no known vulnerabilities in the unchanged frontend lockfile.

## Native review

Open a disposable Markdown document in the branch build. In Visual, place the cursor inside a paragraph, open Insert and choose Horizontal rule; verify the separator and one-step Undo. In a list, choose Indent list item and Reduce list indentation, then check source and Undo. Use the keyboard to open Insert, move through its items and close with Escape. Switch to Markdown and confirm Line break is disabled. Narrow the window and confirm the toolbar stays readable. Do not save the sample.

## Native theme follow-up · alpha.12, merged in PR #83

The [native appearance review](M3_NATIVE_THEMES.md) reproduced right-edge clipping at 760×600 and invisible arrow-key focus in both appearances. Insert now aligns its right edge with its trigger, and its focused item always receives the theme-aware border, including programmatic focus in WebKit. Escape still returns focus to Insert. Native agent checks pass; the owner accepted the appearance captures on 25 November 2026.


## M4 keyboard follow-up (alpha.16; merged in PR #88)

The browser preview reproduced arrow focus stopping after Code block: hidden native-only Image/Snippet buttons were included in the navigation list. Merged [PR #88](https://github.com/olelbis/foldmark/pull/88), alpha.16/build 16, filters those hidden buttons for initial, reverse and arrow/Home/End focus. Native commands remain available when configured. The existing unit and real-key browser menu checks were extended around that concrete failure; no new command, dependency or document transaction was added. [Review and validation](M4_KEYBOARD.md). CI remains disabled under the owner's temporary spending freeze.
