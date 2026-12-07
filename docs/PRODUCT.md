# Product definition

## Goal

Make Markdown documents approachable for people who want to write rather than learn markup. Advanced users can still type Markdown and inspect the source.

The primary use is preparing runbooks, checklists, procedures and minutes quickly. The local `.md` file remains authoritative; formatted clipboard content, HTML and PDF are generated copies for sharing in the development app.

## Primary workflow

1. Create or open a local Markdown document.
2. Write directly in a formatted page.
3. Select text and use the toolbar or keyboard to format it.
4. Insert images, links, and lists through visible controls.
5. Save a portable `.md` document and its referenced assets.

## Interaction principles

- A single document surface is the default; a split preview is not required.
- Syntax knowledge is optional. Every core formatting action has a discoverable control.
- Visual mode keeps markup out of the normal reading experience and reveals active inline syntax at the cursor for precise editing.
- Source mode is always available, with selection and undo continuity where feasible.
- File and recovery status must be understandable without technical knowledge.
- The app works offline for normal editing. Remote image references remain in the source; the current Visual preview and rich-output resolver do not fetch them.

## Document contract

Target CommonMark plus an explicit subset of GitHub Flavored Markdown: task lists, tables, and strikethrough. The [support matrix](MARKDOWN_SUPPORT.md) distinguishes source preservation, Visual controls and generated output, including reference/autolink and escape/entity differences. Parser recognition is not full compatibility; semantic export and editing acceptance require separate evidence.

Untouched content, line endings, and unsupported syntax should be preserved. Unknown constructs must remain editable in source mode or as raw blocks. Opening and saving an unchanged file must not rewrite it. Rich-text conversion must never silently discard content.

Treat raw HTML and remote resources as untrusted document content. The editor must not execute document scripts. Define remote-resource loading behavior before enabling it.

## First-version acceptance scenarios

- A person who does not know Markdown can insert a heading, list, and link using controls.
- A Markdown user can type shortcuts and reach equivalent formatting.
- Undo reverses formatting and mode transitions predictably.
- A saved document reopens with the same content and working relative images.
- An unsaved document can be recovered after an unexpected shutdown.
- An externally modified file triggers a conflict choice before overwrite.
- Keyboard-only use covers opening, writing, formatting, saving, and closing.

## Out of scope initially

Accounts, cloud sync, collaborative editing, AI assistance, a plugin marketplace, and a complete word-processing/page-layout system.

## Decisions still open

Remaining edge cases in Visual editing and source/visual Undo; document-size targets; compatibility beyond the first-alpha macOS 26.7.1 minimum; and detailed export layout on real runbooks. The editor engine and application/toolchain versions have M1/M2 decisions. The M3 read-only renderer, native raster-image bridge, formatted copy, HTML and PDF export are implemented; the [local template/snippet workflow](M3_TEMPLATES.md) merged in PR #62 after owner-confirmed native interaction and three passing CI checks; see the [roadmap](../ROADMAP.md). The [asset-copy policy](M3_IMAGES.md) limits image handling across folders. Foldmark is the working product name; legal clearance remains separate.
