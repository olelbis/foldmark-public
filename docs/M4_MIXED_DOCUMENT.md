# M4 mixed long-document session

**1 December 2026 — agent-native evidence, integrated in [PR #102](https://github.com/olelbis/foldmark/pull/102) as `3752c1b`.** This scoped session combines the existing 1,000-section runbook workload with images and tables. No content-preservation defect was reproduced in the two edits below. It does not close real-use, downloaded second-Mac or formal performance acceptance.

## Build and isolation

Reused the already verified alpha.21/build-21 native review app from the [table-feedback session](M4_TABLE_SELECTION_FEEDBACK.md#native-review-completed-in-isolation), revision `d9fec8e-table-feedback-isolated-dirty`, executable SHA-256 `31ff2cdbf4d87a7c705df839f6fe28b9339423367416680c536b8955f1bad4a3`. This is a namespace-isolated review binary, **not** the clean alpha.21 ZIP executable. Its temporary Go overlay differs from current production `app.go` only in the single-instance identifier; no application source change or new build was needed for this session.

The copied app retains bundle ID `io.github.olelbis.foldmark.table-feedback-review`, has no document-type associations, and runs with temporary HOME/Foundation/WebKit/TMPDIR under `/private/tmp/foldmark-m4-mixed-alpha21`. Its sandbox denies reads/writes under the owner’s real home directory (host-specific path omitted). The normal Foldmark app was not launched; its real profile/documents/drafts were not used. The review app quit normally. LaunchServices unregister was attempted afterward; it returned “failed to scan … -10814 from spotlight”, so successful deregistration is not claimed.

Host: Apple Silicon, macOS 26.7.3 (25G342). Branch `review/m4-mixed-long-document` starts from clean/aligned `cd6bf39`; the immediately required `pnpm --dir frontend audit:dependencies` passed with no known vulnerabilities or exceptions. The existing Node 24.22.3 versus pinned 24.19.0 engine warning remains; pnpm 11.25.0.

## Disposable workload

- 1,000 numbered procedure headings, bold service names and two unchecked tasks per section.
- 16 local images and 16 GFM tables, at sections 0001, 0065, …, 0961. Each table has left/right column alignment and one station row.
- Original source: 120,029 UTF-8 bytes, BOM and 7,100 CRLF sequences. No lone LF.
- Eight PNG and eight JPEG panels, each 1280×720; 654,530 encoded bytes total (44,236,800 nominal RGB pixel bytes across all images, not measured memory use). They contain only synthetic station labels/diagrams.

The old temporary image fixtures were absent; panels were regenerated for this session. This reuses the established workload shape and prior focused evidence, not the old image bytes or old PDF result. Generator, originals, expected/saved source, asset manifest and validation JSON are retained in the temporary session directory; no personal content is involved.

## Native actions and independent result

1. Opened the disposable runbook in Visual. Image 01 and the adjacent table rendered.
2. Opened row 2/column 2 of the first table, changed `Pending` to `Verified` and applied. Undo restored `Pending`; Redo restored the edit.
3. Used Visual Find/Replace to change `Procedure 0900` to `Procedure 0900 reviewed`. Undo/Redo retained the cell edit and restored the heading edit. Saved through the native command.
4. Switched to Markdown and back to Visual. Find located the reviewed heading; Next navigated to Procedure 0961. Scrolling showed image 16 and its table.
5. Created a blank document, reopened the saved runbook through the native chooser and found both `Verified` (table preview) and the reviewed heading. Quit normally.

An independent byte comparison of the saved file against the original with **only** those two substitutions passed:

| Check | Observed result |
| --- | --- |
| Saved length | 120,039 bytes (+10: heading +9, cell +1) |
| Saved SHA-256 | `2f488250357745639be710256186130983849109d569e32953eef1aa8222654c` |
| BOM/endings | BOM retained, 7,100 CRLF, no lone LF |
| Images | All 16 SHA-256 values match the pre-session asset manifest |
| Archive preservation | Original alpha.20 and clean alpha.21 ZIP hashes unchanged |

No latency, peak memory, maximum supported size or benchmark score was measured. Search, edits and native saves completed during this session; tool-call timing is not application latency. No new automated suite, app coverage, vulnerability scan, PDF export, recovery/conflict test or release build is claimed. Existing focused tests and earlier PDF/recovery evidence retain their actual identities.

## Real native captures

![Reopened mixed runbook with first image and edited cell](screenshots/m4-mixed-runbook-reopened-native-2026-12-01.jpg)

*1 December 2026, macOS 26.7.3; alpha.21/build 21, `d9fec8e-table-feedback-isolated-dirty`. Reopened disposable runbook, first panel and `Verified` cell.*

![Last panel and adjacent table in the long document](screenshots/m4-mixed-runbook-panel16-native-2026-12-01.jpg)

*Same isolated build/session before reopen; panel 16 at Procedure 0961 and its unchanged table. Captures certify these visible positions, not rendering every image simultaneously.*

## Scope and next gates

M4 now has a combined long-document/image/table session alongside the separate long-runbook and image/PDF sessions. Broader workloads and a normal week of real writing feedback remain open; the formal benchmark stays last on the stable candidate. No owner native acceptance or clean/downloaded-package acceptance is inferred from this review binary.

SECURITY.md, dependency inventory, known limitations, version metadata, README badges, changelog and site source were reviewed. No runtime, policy, dependency, user-facing feature, version, coverage metric or site claim changed; existing labels remain. Only evidence and roadmap references are updated. CI was not run; Actions remains disabled. No issue/message update, artifact delivery, signing/Apple submission, public deployment or publication occurred.
