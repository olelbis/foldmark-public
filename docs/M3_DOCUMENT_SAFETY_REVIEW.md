# Document safety review

**Historical build evidence:** the [6 December GPL migration](../LICENSING.md) changes new source/packages only. Proprietary/NDA statements below describe their exact old artifacts; they are not current GPL conditions. No package/result or screenshot build identity is relabeled.

An external source review of the private `3559bff` snapshot identified several file, image and recovery defects. PR #46 (private archive) merged the confirmed fixes while keeping the existing Reload Disk choice and exact-source save behavior. It did not change release packaging or publication.

## Corrected behavior

- If a document's original folder disappears, **Save Copy…** or **Save As** can save its exact Markdown to a new filename in another folder, even when it has relative images. Foldmark warns that the images may need to be moved separately. A still-accessible original folder retains the existing cross-folder protection. The rescue path refuses an already existing destination to avoid replacing a moved original.
- Cross-folder Save As no longer treats remote image URLs, image examples in code, or stray `![` text as local assets. Local inline and reference-style image destinations remain protected.
- Edits that would take the Markdown beyond 2 MiB of UTF-8 are rejected before they enter the buffer, with a visible notice. Smaller edits remain possible, and save and recovery retain their shared size limit.
- If the startup recovery choice fails, new edits cannot replace the unresolved previous draft. The recovery indicator shows an error until the draft can be resolved; this session's new edits have no crash draft while the older one is protected.
- Native Open/Save filesystem errors sent to the webview no longer include selected absolute file paths.
- Local image previews accept leading `./` and percent-encoded spaces. Encoded traversal, separators and symlink escape remain rejected.

## Evidence and limits

Regression tests cover folder moves, rescue copies, cross-folder false positives, draft preservation, oversized Unicode input, path redaction and image-path normalization. The existing Reload Disk behavior remains deliberate: confirming it discards the current edits, undo history and draft. This choice is stated in the native dialog.

On macOS 26.7.1, a disposable `.app` build opened a Markdown file with a local Kori image. After the containing folder was renamed, Save As created `rescue.md` beside the moved original, retained the edited Markdown and showed the relative-image warning. The moved original remained unchanged; the prior path was not recreated. The owner saw the warning in the native app and accepted its wording on 2026-11-10. Automated checks on this branch: 362 frontend tests with 97.71% line coverage, 83 production Chromium smoke tests, Go race tests with 90.4% critical desktop coverage, Go vet, packaged native smoke and 10 site tests. Go module integrity passed; `govulncheck` and the frontend dependency audit found no known vulnerabilities.

The owner supplied a [window-only native capture](screenshots/m3-document-rescue-2026-11-10.png) of the rescue warning and visible Kori image from the disposable `3559bff-dirty` build on macOS 26.7.1. It contains no personal document or path.

All three PR #46 checks (private archive) passed before merge. Editor CI (private archive) measured 89.8% Go statement coverage and 97.71% frontend line coverage; the README badges link to that run. The native review was of a local branch build, not a downloaded package.

The reviewer also listed checks that need real target environments: first Save on exFAT/SMB, save behavior in synced folders, two app instances sharing the one draft, and startup failure before the close bridge is ready. The two-instance case is addressed below; the others remain unverified, not established defects from the source review. Test or scope them before claiming support for those environments. The existing macOS CI runner does not prove that a bundle declaring macOS 26.7.1 starts through Finder on that version. Package creation, signing, quarantine and second-Mac testing are separate distribution work and are not part of this fix.

## Follow-up: two launches

PR #47 (private archive) merged the follow-up. The normal app requests Wails' macOS single-instance lock under its bundle identifier and brings the existing window forward on a second launch. This avoids two normal processes sharing `Foldmark/recovery/draft.json`. The separate smoke mode retains a temporary store and does not acquire the normal lock. Unit configuration tests, desktop/recovery race tests, the full Go suite and `go vet` passed locally.

On macOS 26.7.1, a separately built app ran with a disposable home directory. After entering unsaved text and seeing **Recovery draft saved**, a second `open -n` launch left one process and the same first window. The temporary draft's SHA-256 digest, size and modification time stayed unchanged. The test draft was discarded when the first app closed. At this PR #47 review point, a file passed to a second launch was not forwarded to the first window; [PR #55](M3_FILE_WORKFLOW.md) later added Finder file opening. Other macOS versions and Sandbox packaging have not been checked for this lock.

The first PR #47 CI run exposed two separate gates: the untested activation callback reduced critical Go coverage below 90%, and `govulncheck` found GO-2026-6859 in Go 1.27.3's `net/http`. A callback test now covers notifications before and after Wails startup. Both Go modules, both CI workflows and current build instructions use Go 1.27.4, which contains the [official `net/http` security fix](https://go.dev/doc/devel/release). With that toolchain, local desktop race tests reported 90.2% package statement coverage and the CI's combined critical calculation reported 90.41%. The Wails-built macOS bundle compiled and its signature verified locally; that rebuilt bundle was not launched locally. Final macOS CI (private archive) passed Go race, coverage and vet, module verification, source and Wails CLI binary vulnerability scans, and packaged native smoke. It measured 85.7% overall Go statement coverage. Final Editor CI (private archive) passed 362 frontend tests at 97.71% line coverage, 89.7% prototype Go statement coverage and its vulnerability scan. No release includes this change yet.


## 27 November follow-up: wrapped image Save As

The owner supplied a peer-review report and `image_references_wrapped_test.go`. Reproduced both reported failures on clean main `b29877b` using the actual Wails module (no stub): the line-at-a-time Go guard missed an inline image with a wrapped label or a destination starting on the next line. The shared HTML renderer resolves both to `images/net.png`. Cross-folder Save As could therefore write unchanged Markdown into a folder without its assets, without the intended refusal.

Alpha.19/build 19, merged in PR #96 (private archive) as `5ca6573`, scans non-fenced paragraphs across soft line breaks. Blank lines and fences separate scan blocks; code spans, escapes and remote destinations retain their exceptions. CRLF/CR normalization belongs only to the guard's in-memory scan projection; no saved Markdown is normalized or rewritten. This is a bounded guard correction, not a new CommonMark parser or portable-project copying feature.

The supplied regression first failed on both samples and now passes. Added real Shell Save As regressions require refusal across folders without changing the original path/bytes or creating a destination, then a same-folder copy with exact bytes. Boundary cases cover wrapped remote/code examples, paragraph/fence separation and CRLF/CR. Two renderer cases verify the actual local-asset resolver requests. Existing rescue-copy, conflict, recovery and document tests remain part of the passing Go suite.

Local checks on macOS 26.7.3 arm64, Go 1.27.4, Node 24.22.3 and pnpm 11.25.0:

- `CGO_CFLAGS="-mmacosx-version-min=26.7.1" CGO_LDFLAGS="-mmacosx-version-min=26.7.1 -framework UniformTypeIdentifiers" go test -race -tags desktop,production -coverprofile=/private/tmp/foldmark-wrapped-go-coverage.out ./...`: pass; overall 1,075/1,268 statements (84.78%), critical appserver/desktop/documents/recovery 1,056/1,168 (90.41%). All owned executable Go sources are included under the existing production-tag coverage policy; no new exclusion.
- Same native flags with `go vet -tags desktop,production ./...`, `go mod verify` and installed `govulncheck -tags desktop,production ./...`: pass; no vulnerabilities found. No dependency changes or new exceptions.
- `pnpm --dir frontend test src/editor/html.test.ts`: 31 passed, including both wrapped-image resolver cases; `pnpm --dir frontend build`: typecheck/build pass. No frontend runtime code changed, so earlier frontend coverage/browser evidence is reused under its actual alpha.17 label rather than reported as a fresh full run.
- Mandatory immediate branch-opening `pnpm --dir frontend audit:dependencies`: no known vulnerabilities. Node engine mismatch against pinned 24.19.0 remains visible. The first renderer invocation under the app runtime failed to load the Rolldown native binding; repeating with the existing primary Node runtime succeeded without dependency installation or lock changes. Existing bundle-size/Wails deprecation/linker warnings remain.

A local Wails arm64 build `b29877b-wrapped-images-dirty` reports plist product 0.1.0/build 19; strict ad-hoc signature verification and native `-smoke` pass on an independently copied app under `/private/tmp/foldmark-wrapped-native-xppkpnoc`, with separate HOME/Foundation/WebKit paths and a sandbox denying access to the real user home. Exact executable SHA-256: `76917ea2f57c2ea594c4ff8385ff389742b11d77b55ff52d2ac5a3823235648a`. This is a disposable local development app, not a clean record/create/verify ZIP, native Save As UI acceptance or a Developer ID/notarized build. No existing evaluation artifact was re-signed or changed. The initial Python plist read could not parse the generated plist directly; native `plutil` parsing succeeded without modifying it.

### Other review observations and boundaries

The report's test/coverage counts, six-seed runs and stubbed-desktop results are reviewer-provided evidence, not local results relabeled here. No new randomized CI job is authorized: Actions remains disabled through 7 December inclusive with no automatic re-enable afterward.

- Issue #12 downloaded second-Mac acceptance remains an existing release gate; no handoff is performed by this correction. The alpha.18 ZIP remains immutable and lacks this later fix. A clean alpha.19 package from `67f9639` is now [locally prepared and verified](PRIVATE_PACKAGING.md#clean-alpha19-local-preparation), with updated reference legal identity and isolated extracted smoke. Any future handoff still requires recipient/legal authorization; do not deliver alpha.18 as if it included alpha.19.
- Workflow source confirms macOS-15 with a 13.0 CGo test target, versus the app's technical 26.7.1 deployment target and supported 26.7.3 baseline. That is limited build/test evidence, not installation acceptance. Track future alignment under M5; no workflow is edited, enabled or run here.
- Protected Visual table-source deletion is an existing source-protection limit; structural changes remain in Markdown. No broad selection/delete redesign is included.
- The new generative seeds/deletion descriptions are triage input, not locally reproduced application defects or complete reproducible action traces. Preserve exact seed/sequence/expected source before deciding a fix; do not treat Markdown syntax becoming active as automatic content loss. No generic fuzz campaign is added here.
- The GPL/MPL Store wording is already under an explicit historical/superseded heading; it is not the current proprietary licensing decision. `tests/test_site_tools.py` does lack an SPDX header; this metadata-only follow-up can be folded into coherent future maintenance, without changing license or expanding this document-safety patch.
- The cross-page PDF-link observation needs actual packaged native reproduction before a defect claim; current PDF behavior/limits are not broadened by this patch. No extra platform/filesystem/IME/accessibility campaign is opened from unverified report items.

The fix has no new visible UI/control, dependency, credential, permission or license change. SECURITY.md remains accurate; site source and existing build-labeled captures need no update. No owner-performed native Save As trial, downloaded-artifact acceptance, new ZIP, arbitrary downgrade compatibility, delivery or publication is claimed. The owner authorized commit/push/PR and confirmed PR #96 (private archive) merged; no formal reviewer acceptance or CI result is recorded. The original local results above are not relabeled as new merge-commit tests.
