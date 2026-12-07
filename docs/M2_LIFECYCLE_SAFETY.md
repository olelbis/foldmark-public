# Save, conflict and recovery safety review

**2 December 2026 — alpha.22/build 22 correction merged in PR #103 (`c4254b0`).** Review started from clean/aligned main `cd6bf39`, independently of PR #102, which was open at review start and is now integrated through main. The alpha.20/21 apps, ZIPs and real user documents/drafts were not used as test inputs or changed.

## Existing evidence reused

The [conflict choices](M2_CONFLICTS.md) and [private crash-draft recovery](M2_RECOVERY.md) already have document-service, native Shell, frontend and scoped native/owner evidence. [PR #46's safety review](M3_DOCUMENT_SAFETY_REVIEW.md) covers rescue saves, unresolved startup drafts, byte bounds and error redaction. Its documented post-inspection filesystem race remains a limitation. The original [private update/rollback pair](M5_PRIVATE_UPDATES.md) remains alpha.16 ↔ alpha.17 only.

This review traced session identity/baselines, atomic writes and conflict snapshots, serialized frontend file actions/draft clearing, and recovery serialization/validation. It adds focused regressions for two reproduced defects rather than repeating old native dialog campaigns or treating every unverified filesystem as a defect.

## 1. A directory alias bypassed original-file protection

A parent-directory symlink can expose the same `notes.md` through two path strings. Save compared only the strings; Save Copy compared only their lexical clean forms. After an external edit, choosing the second path could overwrite the original without the conflict route. After deletion, the alias could recreate it without that route. This concerns filesystem directory symlinks, not a claim about every Finder alias-file behavior.

On unmodified source, four disposable document-service cases failed: Save As and Save Copy, each with a changed or missing original. The save returned success instead of reporting a conflict/refusing the copy.

The correction recognizes lexical equality, existing file identity, or the same basename in the same actual parent directory (needed when the file is missing). Save As routes the alias through the existing conflict dialog; Save Copy requires a different destination. The conflict token retains the selected session path so explicit Replace/Recreate still works. Existing read validation, atomic commit and post-check race limits remain unchanged. Existing hard links to the selected inode are conservatively treated as the same file for this protection.

Regressions verify unchanged external bytes/missing state and baseline on refusal, explicit replacement/recreation after consent, native Shell Cancel, refused conflict-copy alias and successful different-name copy with exact Unicode/BOM/CRLF content. The Shell tests inject only chooser/dialog responses; they use real temporary filesystem files and the actual document service, not a Wails stub.

## 2. Accepted Markdown could produce an unreadable crash draft

Go JSON encoding can expand one source byte into six bytes (for example `<`, `>` and `&` become escapes). The writer accepted up to 2 MiB of Markdown, while the reader capped its JSON envelope at 8 MiB. A valid large source could replace the prior draft successfully and then be rejected by Load.

A focused regression first failed on unmodified recovery code after saving repeated `<&>` text. The final regression uses exactly 2 MiB of valid UTF-8. It now saves and recovers exactly. The envelope cap allows worst-case six-byte escaping of the bounded source/name plus fixed metadata; decoded source remains limited to **2 MiB**. The existing oversized-container test now targets the actual new cap. Private permissions, digest, unknown/trailing-field rejection and corruption preservation stay enforced.

There is no draft schema change: it remains version 1. However, earlier builds may reject large expanded JSON drafts that this correction can recover. No generic downgrade compatibility is implied. Resolve/save work with its producing build before switching versions, as the existing recovery instructions require.

## Local checks

- Immediate branch-opening `pnpm --dir frontend audit:dependencies`: no known vulnerabilities or exceptions. Node 24.22.3 versus pinned 24.19.0 engine warning retained; pnpm 11.25.0.
- `go test -race -tags desktop,production -coverprofile=… ./...` with `CGO_CFLAGS="-mmacosx-version-min=26.7.1"` and `CGO_LDFLAGS="-mmacosx-version-min=26.7.1 -framework UniformTypeIdentifiers"`: pass. Overall 1,086/1,279 statements (84.91%); critical appserver/desktop/documents/recovery 1,067/1,179 (90.50%). Documents 94.9%, recovery 91.7%, desktop 89.2%, appserver 100%; the combined critical gate passes. No coverage exclusions or thresholds changed.
- Same native flags with `go vet -tags desktop,production ./...`, application and Wails-tool `go mod verify`: pass. Go 1.27.4 source `govulncheck` and exact final executable `govulncheck -mode=binary`: no vulnerabilities found.
- Final copied alpha.22/build-22 development app, `cd6bf397f0d3-dirty`, passes strict ad-hoc signature verification and native `-smoke` under `/private/tmp/foldmark-lifecycle-final-aoz63clj`, using temporary HOME/Foundation/WebKit/TMPDIR and a sandbox denying the real user home. Executable SHA-256 `3b7d693da6b122f6a2f4821e36f12e3043065f1cb8bd822cc72a3c0b0456919c`. Host macOS 26.7.3 (25G342), arm64. This smoke exercises the real bridge on disposable files; the alias-specific choices are Shell tests with injected dialogs, not a new native chooser UI acceptance.
- Existing `frontend/src/ui/desktop.test.ts`: **91 passing tests**, including failed saves, conflict reload, serialized commands, unsaved transitions and recovery sequencing. No frontend runtime change; prior full frontend coverage keeps its alpha.21 label.
- `make desktop-private` with the available official Node 24.19.0 runs strict TypeScript/Vite/native build. Existing bundle-size, Wails/linker warnings remain. Alpha.22 Go/frontend/plist metadata agree.

No new visible control or dialog text is introduced; existing real native screenshots keep their actual build labels. SECURITY.md, dependency inventory, known limitations, site source and screenshot/badge claims were reviewed. No source-policy/dependency/site change is required. This is a local development correction, not a new clean ZIP, owner native acceptance, installation/second-Mac acceptance or formal performance result. Actions remains disabled; CI not run. The owner authorized commit/push/PR and confirmed PR #103 merged on 2 December 2026. No formal review or CI result is recorded. Original pre-merge validation above is not relabeled as a new merge-build test.
