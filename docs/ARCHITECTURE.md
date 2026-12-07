# Architecture

**Status:** M1 and M2 steps 1–5 are merged. M3 editing, templates/snippets, and the HTML, formatted-copy and PDF export paths are in the development app; release gates remain open. See [M1 evidence](M1.md), [native shell evidence](M2_SHELL.md), [file workflow](M2_FILES.md), [close checks](M2_CLOSE.md), [conflict choices](M2_CONFLICTS.md), [recovery](M2_RECOVERY.md) and the [architecture decisions](DECISIONS.md).

## Components

| Component | Responsibility | Current technology |
| --- | --- | --- |
| Desktop shell | Window, menus, dialogs, frontend bridge | Wails |
| Application services | File lifecycle, recovery, conflicts, native export destinations; preferences planned | Go |
| Editor interface | Document surface, toolbar, shortcuts, themes | TypeScript and CSS |
| Editing engine | Selection, transactions, visual Markdown behavior | CodeMirror 6 |
| Markdown handling | Exact original source with normalized visual projection | Raw-source state field, incremental parser decorations |

Wails exposes Go services to a web interface in a desktop app. The UI will therefore not be written entirely in Go. See the [official Wails introduction](https://wails.io/docs/introduction/).

## Main design decision: document model

**Option A: Markdown as the source of truth.** Apply visual formatting and widgets over source text. This favors preservation of whitespace and unknown syntax, but polished cursor behavior, tables, and hidden delimiters require substantial work.

**Option B: structured rich-text model.** Parse Markdown into editor nodes and serialize after edits. This offers mature visual editing primitives, but may normalize formatting or drop unsupported constructs unless explicitly handled.

The project chose Option A for the current implementation. ProseMirror's [Markdown example](https://prosemirror.net/examples/markdown/) illustrates the historical alternative; it is not a selected dependency. Revisit the model only against a concrete preservation or editing failure and check maintenance, licenses and fixture compatibility before adding a candidate.

Do not build a Go Markdown parser and a separate frontend parser by default. Introduce another parser only for a clear need, with compatibility fixtures shared between implementations.

## File safety

Keep in-memory content separate from the last saved state. Save using a temporary sibling and atomic replacement where supported, preserving relevant file permissions. Detect external changes before saving. Keep recoverable drafts separate from the user's original file. [Local image handling](M3_IMAGES.md) defines relative asset copies, missing files and symlink boundaries; retain those rules when adding export and packaging.

## Current repository structure

```text
main_desktop_darwin.go  # Native app entry point
cmd/foldmark/           # Browser prototype entry point
internal/
  documents/     # Open, save, conflicts
  recovery/      # Private crash drafts
  desktop/       # Native file bridge, export and version
  appserver/     # Browser prototype server
frontend/
  src/
    editor/      # Editing model and commands
    ui/          # Toolbar and document chrome
assets/brand/
docs/
```

The browser prototype entry point is `cmd/foldmark/main.go`; the native app enters through `main_desktop_darwin.go`. `internal/appserver` serves embedded frontend build output on numeric loopback addresses only; it exposes no file-system API. `frontend/src/editor` owns source mapping, history, formatting and safe visual decorations. `frontend/src/ui` owns controls and injectable browser file/download ports. `internal/documents` owns the selected file identity, exact acknowledged bytes, bounded UTF-8 reads and temporary-sibling saves. `internal/recovery` owns a bounded, private crash draft separate from original files. `internal/desktop/files.go` exposes native chooser-bound and recovery actions; the webview supplies document text, never filesystem paths. `NativeFiles` serializes UI operations, blocks user edits during modal operations and acknowledges only the source snapshot actually saved. Wails blocks native close until the frontend resolves Save/Discard/Cancel; a pending native request and one-use backend approval prevent arbitrary webview Quit. The native conflict dialog offers copy, reload or explicit replacement after external changes. The recovery dialog returns a draft as an untitled, dirty document. Preferences, cross-process monitoring and optional autosave of original files remain future work.

The browser model normalizes newlines only for CodeMirror, then maps actual transaction changes onto the original string. Undo retains one exact raw snapshot per history group, including mixed line endings and BOM; keystrokes that CodeMirror already joins do not keep intermediate copies. The merged Visual mode uses decorations and atomic hidden ranges, rebuilt when the document or parse changes rather than on every cursor move; source mode shares the same editor state and history. Visual editing never injects document HTML; the separate [safe read-only renderer](M3_HTML.md) produces inert fragments for HTML export, formatted copy and [PDF export](M3_PDF.md). Go owns native destination checks and atomic writes; the PDF path uses a script-disabled WebKit print view. The merged [M3 syntax-reveal change](SPIKE_VISUAL_REVEAL.md) keeps this source model while showing the complete active inline construct near the caret. [ADR-015](DECISIONS.md) records the decision and its limits.

## Validation strategy

Use meaningful document fixtures covering mixed line endings, Unicode, front matter, unknown syntax, lists, code fences, tables, and relative images. Test no-op saves, targeted edits, conflicts, and recovery. Test editor interaction in the actual webview, including IME and undo. Set measurable performance targets after a baseline prototype, before claiming large-file support.

The Editor checks workflow runs Linux Go checks, frontend type checking/building and coverage, dependency scans, and production browser smoke tests. Desktop shell checks cover native-tagged Go code, the packaged macOS app and actual webview smoke. Owner input/menu checks complement programmatic smoke; broader composition compatibility remains tracked in the roadmap.
