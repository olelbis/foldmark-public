# M3 local templates and snippets

## Scope

**File → New from template…** selects a user-owned `.md` or `.markdown` through the native macOS chooser. Foldmark uses the same bounded UTF-8 reader as Open and copies its exact source into a new unsaved draft named `<template>-copy.md`. The live native session has no original path, so the first Save asks for a destination using the copy name. Reading the template never writes it or implicitly selects it as the Save destination. A dirty current document retains the normal Save, Discard or Cancel choice before replacement. Cancelling the chooser or rejecting a file leaves that document and its identity intact.

**Insert → Markdown snippet…** selects a user-owned Markdown file and inserts its source at the caret or replaces the selection in the current document. It does not select a different Save destination. In Visual, a complete inline-format selection includes its hidden delimiters; partial selections retain the usual editing context. Insertion is one isolated Undo step and Redo restores it. The source file is never written. Choose a suitable text position or blank line for block-shaped snippets: this is ordinary Markdown insertion, not a block-reordering engine.

There is no template scripting, substitution, automatic date/version update, bundled library, template manager or snippet front-matter merge. Both features use ordinary portable Markdown. A leading snippet BOM is treated as an encoding marker; inserted newlines follow the destination document's first newline convention, while unrelated original BOM/newline bytes remain untouched. The combined document must stay within the existing 2 MiB UTF-8 limit.

## Metadata and rich output

Templates can contain the limited front matter profile already supported by PDF export: `title`, `version`, `author`, `date` and `responsible`. HTML export and Copy formatted now consume the same profile. Recognized scalar fields become the metadata header; version joins the generated-from footer, using the new draft or saved copy's basename. BOM-prefixed templates and LF, CRLF or CR input work without changing the editable source. Unknown, duplicate or complex fields retain the existing literal-Markdown fallback; this is not a general YAML parser.

The editor retains its existing Markdown presentation of front matter; this slice adds no metadata form or special front-matter projection in Visual. The rich outputs omit recognized raw metadata lines from the body. An original body heading is retained even when the metadata title repeats it. User-specified dates and versions are not silently changed.

## Safe insertion and relative assets

Visual snippets cannot enter code bodies or protected table/fence/gap targets. Markdown mode remains available for deliberate literal insertion. The existing table/rule paste filters preserve their separators; size/protection failures leave source and history unchanged. Empty snippets receive a message without editing. Chooser operations lock the editor to retain its insertion selection; a queued Finder request is resolved afterward through the ordinary unsaved-change choice.

Relative image references in a template point to the template folder, while its new draft has no folder yet. Save the copy, place the required assets beside the destination file and verify its references. Relative images in a snippet use the current document's folder. Foldmark warns in both cases, copies no assets silently, and leaves source files/assets untouched. Existing local-image insertion and export rules still apply.

The native boundary accepts only chooser paths, `.md`/`.markdown`, bounded regular UTF-8 files, and the existing symlink policy. Empty selection is cancellation. Invalid encoding, oversized files, missing files, symlinks and wrong extensions retain the current native identity. Dialog failures use a generic message so untyped native errors cannot leak a path; file-read errors retain the existing sanitized diagnostics.

## Local evidence

- Frontend: **439 passed**, one existing diagnostic skipped. Coverage: **97.79% lines**, 94.15% statements, 88.28% branches; the new critical snippet module reaches 100% lines/statements/branches/functions and is gated at 90% lines/statements. Desktop frontend statements measure 90.93%, above their unchanged 90% gate. Failure tests verify cancelled/corrupted template-copy smoke results cannot claim readiness.
- Go production-tag race/coverage suite passes: **85.3% overall statements**, **90.3% critical statements (1,033/1,144)**. Tests cover exact template/source copying, new Save identity, unchanged original, snippet identity retention, cancellation, unavailable/failed choosers, wrong extension, invalid UTF-8, missing/oversized files and symlinks. Go vet and both module-integrity checks pass.
- All **151 Chromium smoke tests** and the **three focused WebKit template/snippet flows** pass. Test-only native host fixtures exercise real app controls and export rendering; they are distinct from native chooser/PDF rendering evidence below. The pinned CodeMirror view hook is used only for source assertions and must be revisited on upgrades.
- TypeScript and Vite build pass; the existing >500 kB bundle warning remains. The unchanged locked frontend graph reports no known vulnerabilities. Application and Wails CLI scans report no reachable findings; the CLI graph retains one advisory in a required module whose affected code is not called. No dependency or license change.
- Tooling: Go 1.27.4 and pnpm 11.25.0; local Node 24.22.1 rather than pinned 24.19.0, with the engine warning retained. The packaged native app uses macOS 26.7.1 minimum and passes strict code-signature verification. The expanded native smoke now requires `templates-snippets`: read template/snippet via disposable chooser adapters, insert, Undo/Redo, Save and reopen the exact copied source.

### Native review on 2026-11-16

The real Apple Silicon macOS 26.7.1 app, build **`2fc405e-templates1-dirty`**, selected [the disposable template](../testdata/visual/template-review.md) through File → New from template. It created a dirty `template-review-copy.md`; no original path was selected. Through Insert, [the snippet](../testdata/visual/snippet-review.md) added three tasks without changing that draft name. One native Undo removed the snippet and Redo restored it. Save opened the chooser and wrote a distinct `runbook-review.md` in a separate review directory; its bytes equal original template plus snippet, and the original template's SHA-256 remained unchanged.

Native snippet-chooser cancellation retained the saved copy, source and clean status. Native HTML and PDF exports retained title, version, author, date and responsible person in their header and `Generated from runbook-review.md, 3` in their footer; recognized raw metadata lines are absent from their body. The one-page native PDF was extracted and rendered with Poppler; visual review found readable, unclipped header, body, task checkboxes and provenance. Original dates/versions remained user-owned. These export and cancellation checks were agent-run. Separately, the owner confirmed native template/snippet interaction, Undo/Redo and Save on 2026-11-16; downloaded-alpha compatibility remains untested.

![Native template draft with the Markdown snippet entry open](screenshots/m3-templates-snippets-native-2026-11-16.jpg)

*Real native capture on macOS 26.7.1, 16 November 2026, development build `2fc405e-templates1-dirty`, using disposable content. The original front matter remains in the editor; rich exports use its supported fields as metadata. Earlier README/site hero screenshots retain their own merged-build captions.*

## Merged status

The resumed worktree was fast-forwarded from `d5a3f0c` to `2fc405e` after preserving all previous edits and untracked review outputs. Earlier generated HTML/PDF/copy outputs were archived outside Git; the original template fixture is unchanged. The owner authorized commit/push/PR creation and duckbreast review request; [PR #62](https://github.com/olelbis/foldmark/pull/62) merged as `9c93f75` on 2026-11-16 with final head `992afd8`. All three final CI checks passed. The owner confirmed template/snippet interaction, Undo/Redo and Save on 2026-11-16. Feature-specific PR #62 CI evidence remains available below; the current README badges track the latest completed PR #72 CI. PR #62 [frontend](https://github.com/olelbis/foldmark/actions/runs/43903703061) reports 439 passing tests, 151 Chromium smoke checks, 97.79% lines and 88.28% branches; the [desktop artifact](https://github.com/olelbis/foldmark/actions/runs/43903703019) measures 85.3% overall and 90.3% critical Go statements (1,033/1,144). The three focused WebKit flows above remain local evidence. Website source describes development features only; no public site deployment or release is authorized.

Post-merge documentation maintenance and safe merged-branch cleanup follow the standing [Git workflow](../CONTRIBUTING.md#owner-controlled-git-workflow). No release includes this work yet.
