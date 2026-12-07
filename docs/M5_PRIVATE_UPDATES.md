# M5 — Private package updates, recovery and rollback

Merged in PR #91 (private archive) as `47a3e0c` on 27 November 2026. The owner confirmed integration. The November evidence is tied to the original alpha.16/17 packages. Actions was disabled for that PR.

This bounded M5 slice prepares manual maintenance of private macOS packages while real alpha use continues. It does not close the stable installation/signing gate, second-Mac acceptance, real-writing feedback or co-creator syntax review. Performance benchmarking remains the final stable-candidate task. No app code, dependency, document format or product version changes.

## User instructions and package contract

[UPDATE-RECOVERY.txt](private-package/UPDATE-RECOVERY.txt) is the canonical standalone user guide. It covers app-only replacement, documents/assets and user-state backups, pending-draft recovery, conservative rollback and snapshot restoration. [Private packaging](PRIVATE_PACKAGING.md#update-and-recovery-instructions-in-every-future-zip) requires this exact file in future ZIPs and their manifests, plus a pointer from the per-build README. Existing ZIPs remain unchanged and do not retrospectively contain the guide.

Replacing the app is separate from restoring a snapshot. The recommended transition recovers and saves pending text with its producing build first. Restoring old state can lose later unsaved edits; retain both snapshots and latest saved documents. A rejected draft is diagnosis material, not permission to rewrite JSON or drop unknown fields. Recovery is one unencrypted snapshot, not autosave of originals or document version history.

## Storage and compatibility audit

| State | Current representation / behavior | Compatibility implication |
| --- | --- | --- |
| Documents and assets | Ordinary UTF-8 Markdown, optional BOM and original line endings; paths chosen by the user. Local images remain separate. Native bound: 2 MiB. | No app-version migration envelope. Rendering/edit support and preservation still require evidence for the selected pair; keep folders/assets together. |
| Crash draft | `~/Library/Application Support/Foldmark/recovery/draft.json`; JSON fields `version`, `name`, `source`, `digest`; version exactly 1. SHA-256 of basename + NUL + UTF-8 source; basename only, no original path. Directory 0700, file 0600. | Unknown fields, another version, trailing JSON, invalid source/name/digest, symlinks and unsafe access are rejected. A shared version number alone is insufficient evidence. The app preserves a rejected draft and blocks its replacement by new edits. |
| Recent files | `~/Library/Application Support/Foldmark/recent.json`, JSON array of up to ten paths on load. | Not document copies. No versioned migration; copying the app does not move referenced documents. |
| Sidebar | WebKit `localStorage`, key `foldmark.sidebar`, JSON `view` (`recent`/`outline`) and `collapsed` boolean. | Native observation places it under `~/Library/WebKit/io.github.olelbis.foldmark/`. Nested database paths are platform-managed; preserve the whole folder after quit, not an individual SQLite main file. |
| Other presentation | Visual/Markdown mode starts in Visual; appearance follows system CSS. Wails uses default WebKit storage and sets native automatic quote substitution off. | Do not call editor mode a lost saved setting or promise preservation of every native chooser/window preference. |

Audited `internal/recovery/store.go`, `internal/documents/session.go`, `internal/desktop/recent.go`, recovery/close flows in `files.go` and frontend `desktop.ts`, `sidebar.ts`, and pinned Wails v2.17.0 macOS webview configuration. Between the exact alpha.16 and alpha.17 source revisions below, the store, document service and sidebar representation are unchanged. Bridge differences are menu/About wiring, not a recovery migration. Source inspection supports, but does not replace, the native results below.

## Native transition evidence — 27 November 2026

Platform: macOS 26.7.3 (25G342), Apple Silicon. Used the original private ZIP bytes, independently checksum-verified before extraction into `/private/tmp/foldmark-m5-check`; no rebuilt app, re-signing or changed bundle identifier.

| Package | Clean source | ZIP SHA-256 |
| --- | --- | --- |
| Alpha.16 / build 16 | `237d94ed84eb0fa8a5ce35573326a867104e079c` | `581fed4ed10926376f682e4b45bb2683d40ec5ce3c80500bfe039f073e004af6` |
| Alpha.17 / build 17 | `8d47f63133f3a46e1beaa70e89996edba200575d` | `46391d8bce0b36dc258b818ecdf3ae0cbd7cb37fcfa33ac3f5d40dcf99268d7f` |

Isolation: separate process home for Go's `os.UserConfigDir`, `CFFIXED_USER_HOME` for Foundation/WebKit, disposable temp directory, and an inherited `sandbox-exec` profile denying file reads/writes under the real user home. A compiled Foundation probe resolved both Library and Application Support under the temporary profile before launch. Actual draft, recent JSON and WebKit database creation were observed there. No real documents or recovery drafts were read or modified. Native OS chooser chrome can still expose shared system locations/history; it is not evidence of a separate macOS account or of full OS-preference isolation.

| Step | Observed result |
| --- | --- |
| Alpha.16 creates a draft | In Markdown, entered `# Passaggio alpha16 🦊`, blank line and `日本 **bozza**`; selected Outline/collapsed sidebar. Private version-1 draft contained exact UTF-8 source. Killed only this known disposable process after the completed write. |
| Alpha.17 opens the same profile | Real Recover dialog appeared. Recover restored dirty untitled work; Outline/collapsed persisted. Save opened a filename chooser; Cancel retained work. Appended `Creato con alpha17.` and observed a completed new draft. Killed only that test process. |
| Alpha.16 reads alpha.17 draft | Real Recover dialog restored all text, including the alpha.17 addition. Save required a chooser. Saved rescue bytes equaled the alpha.17 draft source exactly; the successful save removed the draft. |
| Saved document, 16 → 17 → 16 | Opened a disposable BOM/CRLF fixture with Japanese, fox, bold, relative `images/pixel.png` and an HTML comment. Each version rendered the image and saved only the intended appended text. Final comparison retained the original 96 bytes plus `alpha16-alpha17-back16`, 118 bytes total, seven CRLF pairs and BOM. |
| Recent list and sidebar | Alpha.17 opened the alpha.16 fixture via Recent; returning alpha.16 showed the new Recent/expanded preference chosen in alpha.17 and reopened the same fixture. No draft remained after the final save. |

During the run, a save-panel field interpreted a pasted full path as a colon-containing basename under the temporary directory; that disposable rescue file was byte-verified and moved into the test folder. Subsequent fixture selection used the native Go to Folder sheet. One verification assertion initially expected eight CRLF pairs; the fixture actually defines seven, and the corrected exact-byte comparison passed. A rapid Quit after Save left alpha.17 active; its known test process was terminated before retrying alpha.16. No concurrent normal instances were treated as a completed transition. UI-session errors/timeouts were retried; they are not application regression evidence.

Final fixture SHA-256: `4b33046b27fde5506c741eb73387cbb953c7714521ffe2b0f4a6f76bf5e9ba72`. Recovered UTF-8 text SHA-256: `91fe24ff5e674147734c3a62e2b0812568077e6476a523d01fe1dd55be3fd183`. Image SHA-256: `461997b0750ee52b80433e247b14470f91669b93e7eb299678f21c704bf9883b`. Fixture and operational evidence are disposable local material, not personal documents or a new shipped test harness.

## Public beta.2 and beta.3 transition evidence

On 7–8 December 2026, the published ZIPs were downloaded and checked against their published SHA-256 files before extraction. Both extracted bundles passed strict local signature verification. The native exercise ran on Apple Silicon, macOS 26.7.3 (25G342).

| Package | Clean source | Published ZIP SHA-256 |
| --- | --- | --- |
| [Beta.2 / build 25](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.2) | `f86ce951f5242c1f84a746357cb49710655e6e50` | `65e17d71914a96979d5fc1283613a48630cf87f48ed2d74d36665d476f55f774` |
| [Beta.3 / build 26](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.3) | `6e15424eb1b42d0f7dc0633455e6ad0da337196a` | `bbe9960b79e83f5381d3fac643d281b95ef2129bb922f657b3c7f411b7ec4ce3` |

Both builds used the same disposable process home, Application Support and WebKit profile, with a sandbox denying access to the owner's home. Foundation ignored `TMPDIR` for the native single-instance lock, so the test used a temporary runtime shim that redirected only `NSTemporaryDirectory()`. The Foundation probe and each process's lock descriptor confirmed isolation. The downloaded binaries and their signatures were unchanged. The native file chooser can share system history. The test only selected disposable paths in it.

The recovery store, document model, Recent file storage and sidebar preference code matched after normalizing the Go module rename. Native results covered both directions:

| Step | Observed result |
| --- | --- |
| Prepare in beta.2 | Opened a disposable UTF-8 BOM/CRLF document with Japanese text, emoji, bold, an HTML comment and a relative image link. Saved one intended text change. Set Outline/collapsed and created a separate untitled draft. Checked its version-1 JSON, digest and owner-only file mode before terminating the disposable process to simulate a crash. |
| Update to beta.3 | The native Recover dialog opened the beta.2 draft as unsaved, untitled text. Saved it to a new Markdown file and compared its exact UTF-8 bytes with the original snapshot. Outline/collapsed persisted. Recent reopened the saved document and beta.3 saved its own text change. Set Recent/expanded, created a beta.3 draft and checked its bytes before simulating another exit. |
| Roll back to beta.2 | The native Recover dialog opened the beta.3 draft. The separate Markdown rescue file matched its exact bytes. Recent/expanded and the original Recent entries persisted. The new rescue file also appeared in Recent after save. Beta.2 reopened the beta.3-edited document and saved the intended rollback edit. The final document retained its BOM, all seven CRLF line endings and the original relative path. The recovery file was cleared after save. |
| Confirm the relative asset | The first image fixture had an invalid PNG checksum. Repeated the relevant open, render and save checks in beta.3 and beta.2 with a valid PNG. Both displayed the asset and both saves left its exact bytes intact. |

Final document SHA-256 `e3d338149bae70a5ef65408a7d1e5f39026da62d578f2ef085e45451aa6d0c5d`. Valid relative image SHA-256 `c3b15dac49849f5e510ccde9c0ca51c1a0f6672401be69776bc3723c73715139`. The app in use and real documents, settings and drafts were outside the exercise.

### Rollback guidance for this pair

1. Recover and save any pending work to a new Markdown file with the build that produced it. Quit every Foldmark copy.
2. Keep the latest documents and assets, a separate backup of user state, and both verified app packages. Replace only the app. Avoid restoring an older user-state snapshot over newer work.
3. Reopen a copy of the saved document and verify text, local assets and save/reopen before returning to normal use. If anything is missing or rejected, quit, retain both backups and return to the producing build.

The result applies to this exact beta.2/build 25 and beta.3/build 26 pair, the exercised profile data and the stated Mac. Clean-machine Gatekeeper acceptance, the second Mac, signer changes and full backup restoration remain open. The standalone guide inside the published ZIPs retains its original bytes and historical alpha evidence.

## Evidence reused and limits

Reuse [M2 recovery](M2_RECOVERY.md), [document safety / single-instance evidence](M3_DOCUMENT_SAFETY_REVIEW.md) and existing recovery/document/frontend regressions. This slice adds one bounded cross-version native exercise, not another general acceptance suite. Relevant existing tests and content/package checks are recorded in the work log.

The November result establishes the tested alpha.16/17 pair and scenarios only. It does not certify arbitrary downgrades, future schema changes, earlier licensing builds, every Markdown construct, corrupt-draft repair, a downloaded package on a second Mac, or a full Time Machine/user-profile restoration. Whole-folder backup restoration is a conservative procedure, not a claim that every macOS storage layout has been independently restored. Keep the producing build and seek diagnosis when uncertain. Previous builds do not become maintained security releases through this rollback check.

Future package owners must review format changes and update this guide's supported pair/evidence before claiming another transition. Never infer downgrade safety from SemVer or identical JSON version numbers.
