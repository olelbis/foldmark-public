# Architecture decisions

Use short numbered entries for significant technical choices. Record context, alternatives, choice, consequences, validation evidence, and the superseding entry if the decision changes.

## ADR-001 — Minimize and review dependencies

**Status:** owner requirement recorded, 2026-10-23.

**Context:** Foldmark should reduce its attack surface while remaining readable and maintainable.

**Decision:** prefer standard facilities and existing components; justify direct additions and review transitive/build-time impact. Keep an inventory, pinned versions, lockfiles, and vulnerability checks. Avoid recreating complex or security-sensitive libraries just to reduce a count.

**Consequence:** dependency introductions need a short review record; runtime and development dependencies are both considered. This decision by itself did not select an application dependency.

## ADR-002 — Quality gates from the first runnable slice

**Status:** owner requirement recorded on 2026-10-23; the first runnable M1 slice implemented the tooling and CI gates.

**Decision:** readable structure and function/API comments, coverage, smoke tests, static analysis, and vulnerability checks accompany executable application work from the beginning. [ENGINEERING.md](ENGINEERING.md) defines the initial measurable gates and exception process.

**Consequence:** the feasibility milestone includes real test/analysis infrastructure rather than deferring it until the alpha. The prototype now implements local checks and a CI workflow; execution evidence is tracked in M1.md and WORK_LOG.md.

## ADR-003 — GPLv3 before public application source

**Status:** historical GPL migration, superseded for the current revision by ADR-013 proprietary private evaluation. Earlier grants remain valid.

**Context:** the owner wants Foldmark to remain free to use while avoiding the broad proprietary-reuse permissions of MIT when opening the source.

**Decision:** use `GPL-3.0-only` for project code before opening the application repository. Review rights and dependency compatibility before implementation. That historical migrated tree used the GPL-3.0-only license and badge, with source SPDX identifiers. The repository remains private pending the separate publication gate.

**Consequences:** GPLv3 still permits commercial use and redistribution subject to its terms; it is not a noncommercial restriction. Previously granted rights and third-party licenses must be respected. Branding has separate [terms](../assets/brand/TERMS.md) and provenance; release notices and contributor rights still need confirmation. The earlier same-repository publication plan in ADR-010 was superseded by the private-repository direction in ADR-012.

**Remaining gate:** follow the distribution and artifact checklist in [ROADMAP.md](../ROADMAP.md). A future license change or publication needs explicit owner authorization. See the [publication audit](PUBLICATION_AUDIT.md) for reviewed scope and remaining checks.

## Pending architectural decisions

## ADR-004 — Source-first M1 editor

**Status:** source-first engine accepted for M2 integration after M1 owner/browser checks; broader syntax and native input compatibility remain milestone work.

**Context:** preserving untouched Markdown, mixed line endings, BOM and unknown constructs is a document-safety requirement. The same fixtures exercise raw-source retention and ProseMirror Markdown parse/serialize. The default rich-text cycle rewrites setext headings/underscore emphasis; it cannot satisfy the no-op contract without further preservation machinery.

**Decision:** use CodeMirror 6 with a raw-source state field and an LF-normalized visual projection. Apply only mapped transaction edits; retain source snapshots in undo effects. Hide supported punctuation while active, use atomic cursor ranges, and retain unknown syntax literally. Use ProseMirror only as a development comparison dependency.

**Consequences:** no second Go Markdown parser, no imported HTML execution, and no document serialization cycle. Widget selection/cursor ergonomics, multiline formatting, paste/IME and rich constructs require further validation; this is not a claim of Typora-level behavior. Wails integration is deferred to M2.

**Evidence:** fixtures, command/history regressions, real browser import/download and keyboard checks in [M1.md](M1.md). Upstream CodeMirror and ProseMirror moved their development repositories to code.haverbeke.berlin; GitHub archives do not imply abandoned packages.


## ADR-005 — Native shell and isolated build tooling

**Status:** accepted in M2 step 1; owner native checks and CI passed, merged through PR #3.

**Decision:** use stable Wails 2.17.0 with the existing TypeScript/CodeMirror editor. Keep the macOS root entry thin and reusable shell configuration in `internal/desktop`. The `desktop || bindings` constraint supports both packaged execution and Wails binding generation. Native file services are deliberately deferred to the next M2 step.

**Rationale:** reuse the accepted source model without a second editor or Markdown parser. Stable Wails 2 avoids adopting a beta desktop framework. No additional npm runtime dependency is needed. Embed the branded icon and frontend; expose only readiness/smoke methods initially.

**Tooling:** build the Wails CLI from a separate pinned Go module with security-patched transitive dependencies; a global version-only install would omit those overrides. Review the [Go dependency inventory](GO_DEPENDENCIES.md). M2 step 1 initially kept the macOS build minimum at 13 while compatibility remained to be tested. The owner later selected 26.7.1 as the first-alpha minimum, encoded in the local build and bundle. Native smoke supplements browser regression tests; it does not replace owner input/menu checks.


## ADR-006 — Chooser-bound native file commands

**Status:** merged through PR #4 in M2 step 2; owner reports the remaining native dialog/menu/shortcut checks acceptable on 2026-10-24.

**Decision:** keep file paths in Go, selected only through native dialogs. Expose New/Open/Save operations returning basename, exact source and cancellation status. Serialize commands and disable user editing during modal operations; preserve undo on Save and reset it on successful New/Open. Acknowledge a captured source snapshot, never implicitly mark a newer buffer saved.

**Safety prerequisite:** bring temporary-sibling writes into this point instead of introducing a destructive truncate/write stage. Standard-library file operations add no dependencies. Validate UTF-8 and the 2 MiB bound, retain BOM/newlines verbatim, reject file symlinks, preserve existing mode bits and use private new-file permissions. Refuse detected external changes to the selected original; complete conflict UI and concurrent-filesystem guarantees remain separate work.

**Limits:** Step 2 introduced a basic Cancel/Discard prompt. Later M2 steps added Save/Discard/Cancel, conflict choices and crash recovery; extended metadata support and stronger filesystem-race/power-loss guarantees remain pending. The smoke replaces only chooser decisions with disposable paths, then invokes the same real Go bridge and filesystem service. Owner acceptance of chooser/menu/shortcut behavior is recorded separately from automated smoke evidence. See [step 2 evidence](M2_FILES.md).

## ADR-007 — Native close approval follows the editor's unsaved decision

**Status:** merged through PR #5 after remote CI passed; some native-dialog scenarios remain in the M2 alpha validation checklist.

**Context:** Wails' macOS `OnBeforeClose` callback returns synchronously, while a Save decision may require one or more asynchronous native dialogs and a filesystem commit. Letting the callback close immediately could drop unsaved edits; invoking a dialog inside it could block the native event loop.

**Decision:** the callback prevents shutdown and emits a fixed close request after the webview listener is ready. The frontend serializes it with file commands, locks editing, and resolves Save/Discard/Cancel. Go accepts only a pending native close request, then issues one short-lived approval and asks Wails to Quit again. The second callback consumes that approval; the backend waits for this acknowledgement and otherwise clears it after a timeout. New/Open use the same unsaved choice and save their exact source before replacement.

**Consequences:** cancel, chooser cancellation, write failure and detected external changes retain the current document. Saving before a cancelled Open leaves the current document clean and open. A forced quit/crash still bypasses this interaction; separate draft recovery remains required. The native dialog and close/shortcut behavior need owner testing on the packaged app. No additional dependency was added. See [step 3 evidence](M2_CLOSE.md).

## ADR-008 — Resolve detected external changes through explicit native choices

**Status:** merged in M2 step 4 through PR #6; CI passed and the owner reports completing the manual checklist.

**Decision:** retain the byte-baseline check and use a native Cancel / Save Copy / Reload Disk / Replace Disk dialog when Save detects a changed original. For a missing original, substitute Recreate File for unavailable Reload Disk. The webview receives only basename, source and the reload outcome. Reload stops a pending document replacement or close. Before Replace/Recreate, re-read the version observed when the dialog opened; refuse another detected change.

**Consequences:** copying protects both versions, and destructive actions require an explicit choice. The recheck narrows but cannot eliminate the race with other writers between observation and atomic rename. Cross-process locking/monitoring, crash drafts and extended metadata remain separate work. No new dependency was added. See [step 4 evidence](M2_CONFLICTS.md).

## ADR-009 — One private crash draft for the single open document

**Status:** M2 step 5 merged through PR #7; the owner reports completing recovery acceptance.

**Decision:** write exact dirty source after a 500 ms idle delay to a versioned, checksummed draft in the user's private application configuration directory. Use a synced temporary sibling and atomic rename, owner-only permissions and bounded UTF-8 reads. Keep the original path out of the draft and the webview; Recover returns an untitled dirty document whose first Save requires a chooser. Clear only after acknowledged Save or deliberate discard, serialized after earlier writes. A damaged draft is preserved and surfaced as an error. No dependency was added.

**Consequences:** one draft matches the current one-document app, while avoiding silent original-file autosave. The last sub-second edits can be lost in a sudden crash, so UI status distinguishes pending and completed snapshots. The digest detects accidental damage but is not encryption or authentication. Multiple documents, optional autosave, power-loss guarantees, and cross-platform recovery validation remain separate work. See [step 5 evidence](M2_RECOVERY.md).

## ADR-010 — Publish the first alpha from the application repository

**Status:** historical owner choice from 2026-10-24; superseded for repository visibility by the 2026-10-25 private-repository direction in ADR-012. No visibility change, release or site deployment occurred.

**Decision:** use the existing `olelbis/foldmark` repository for public source, GitHub Releases downloads and GitHub Pages at the first alpha. Limit the initial binary to Apple Silicon (`arm64`). Before opening the repository, complete the [GPL-3.0-only migration and publication audit](PUBLICATION_AUDIT.md), including separate brand terms and GitHub-side review. Test the packaged, downloaded app on another Apple Silicon Mac.

**Consequences:** no separate distribution repository is needed. A public repository exposes its existing history, including older MIT-licensed commits; changing the current license does not retract rights already granted. The Pages workflow and download links become usable only after publication. The separate [M2 bundle review](M2_BUNDLE.md) measured 527,012 bytes of minified JavaScript and found no duplicated editor/parser module. A much smaller bundle would give up existing HTML editing behavior; the owner chose to keep it for M2. The warning remains visible.

## ADR-011 — Identify native builds before the first alpha tag

**Status:** implemented for the M2 alpha candidate; release tag and publication pending.

**Decision:** show the planned `v0.0.2-alpha.1` version and source commit SHA in native About before packaging. Keep the macOS bundle's numeric `0.0.2` metadata and align the private frontend package version. Use the existing Wails `-ldflags` build option and Go tests, without a new dependency or an early release tag. The build label does not depend on tags.

**Consequences:** testers can report the exact source build they opened, including a dirty local checkout. A candidate built before tagging keeps its commit identifier when the same ZIP is later published. The tag must identify that commit, and a changed ZIP must be tested again. See [versioning evidence](M2_VERSION.md).

## ADR-012 — Private source and one feature set across distribution channels

**Status:** application repository remains private by owner direction, 2026-10-25. The single-edition channel model is proposed and awaits co-creator confirmation; license and public host remain undecided.

**Context:** Foldmark is aimed at quick operational documents: runbooks, checklists, procedures and minutes. The `.md` document is authoritative; SharePoint, email and PDF copies would be generated. The earlier Free/Full plan would have delayed useful export and templates and created feature differences between installers. ADR-010 records the earlier public-repository plan, which is superseded for visibility.

**Alternatives considered:** feature-limited free Homebrew and paid Full Store editions; one application with the same features in both channels; opening the application repository at the first alpha. The owner chose to keep the repository private and proposes the one-feature-set channel model.

**Proposed decision:** distribute the same app with identical features through free Homebrew and a Mac App Store listing at a small support price that offers Store installation and updates. Do not gate editing, file safety, templates or export by channel. Use a separate public location for the allowlisted site and verified downloads after license and release review; its host is not selected here.

**Consequences:** keep one document and recovery format, identify the channel/build in About, and verify feature parity from the same recorded source revision. A private repository alone does not change rights already granted or remove source obligations of GPL/MPL binaries. At that decision, the GPL tree, Store terms and co-creator rights remained separate gates; ADR-013 later chose proprietary private evaluation. Store distribution, dependency rights and App Sandbox file access remain separate gates. The post-M2 alpha sandbox spike precedes M3 file-related features.

**Validation before adoption:** obtain co-creator confirmation, resolve license/Store terms and public host, pass the sandbox spike, and test the same document and feature set in both channel builds. No Store sale, source publication or license migration is approved by this proposal.

## ADR-013 — GFM parser base before new visual syntax

**Status:** merged through PR #18 after the owner's native check and green CI; duckbreast's requested review remained pending at merge.

**Context:** M3 tables, task lists and strikethrough require one explicit Markdown dialect before visual handling or export is built. The current CodeMirror package already provides both strict CommonMark and a GFM-derived language.

**Decision:** select `markdownLanguage` as the base for the existing source-first editor. Keep unimplemented GFM nodes literal in Visual mode until each construct has its own editing and preservation tests. Do not add a second parser or change Markdown serialization.

**Consequences:** the parser recognizes additional syntax, including upstream subscript, superscript and emoji extensions, but recognition alone is not a user-facing support claim. Parser-only parity checks cover the existing fixtures; later GFM features need separate controls, rendering, round-trip and security tests. No dependency or license changes. See [validation](M3_GFM.md).

## ADR-014 — One inert HTML renderer before export controls

**Status:** renderer foundation merged through PR #20; native image access through [PR #48](https://github.com/olelbis/foldmark/pull/48); standalone HTML export through [PR #52](https://github.com/olelbis/foldmark/pull/52); formatted copy through [PR #53](https://github.com/olelbis/foldmark/pull/53); PDF export through [PR #56](https://github.com/olelbis/foldmark/pull/56). Each merged export passed its final CI checks.

**Context:** formatted copy and HTML/PDF export need a common read-only representation while the editor still preserves exact Markdown source. Store App Sandbox behavior remains a separate release check.

**Decision:** render from the existing GFM parse tree into an escaped HTML fragment. Keep Markdown as the only editable source. Report unsupported or blocked constructs, and accept local image bytes only through an explicit resolver that validates paths at the document boundary. Embed only inert raster formats. Reuse this renderer for formatted copy and HTML/PDF output.

**Rationale:** this reuses the pinned parser without another runtime dependency or a second Markdown interpretation. Raw document HTML and unsafe URLs never become active markup. Separating image byte access from rendering keeps native file permissions and App Sandbox choices outside the pure editor module.

**Alternative considered:** a second Markdown renderer package would add another parsing model and dependency graph; direct HTML from the Visual editor DOM would conflate presentation with authoritative source and omit unsupported syntax.

**Limits:** standalone HTML is written through a native chooser with explicit replacement consent and a 48 MiB output bound. Formatted copy and PDF have separate native flows and validation; the owner subsequently removed SharePoint from paste acceptance, and Store App Sandbox access remains open. The HTML fragment alone does not validate those flows.

## ADR-015 — Reveal active Markdown syntax in Visual mode

**Status:** adopted through PR #29 after owner acceptance and three passing CI checks; unreleased. Duckbreast was requested as reviewer, but no formal review was recorded before merge.

**Context:** hiding every delimiter even at the caret made mixed formatting and link boundaries difficult to understand and repair. The owner compared a separate reveal-at-caret prototype with the merged editor and preferred the former. Source preservation, exact Undo and local offline editing remain mandatory.

**Proposal:** keep Markdown as the authoritative CodeMirror document and its existing parser as the syntax source. Reveal the complete inline construct touched by the caret or selection, including a link destination, and hide that construct when editing moves away. Cache the base visual projection so a selection-only move does not reparse the document. Keep source mode exact and preserve the established clipboard, list, quote and fence guards until their replacements have equivalent evidence.

**Alternatives:** retain always-hidden markers with additional boundary-specific repairs; use a separate rich-text document model. The first preserves the owner-reported usability problem. The second would require a new source round-trip design and is outside this focused review.

**Consequences and limits:** active text can expand and change wrapping, especially for long link URLs. Selection, copy/paste, drag, adjacent styles, quote joins and code boundaries need native regression checks. The owner verified Japanese Romaji candidate conversion in the native app on 25 November 2026 ([PR #82](https://github.com/olelbis/foldmark/pull/82)). Document edits still rebuild whole-document decorations; formal performance sign-off is deferred to the final stable-release gate, while alpha builds still require usable responsiveness and content safety. No runtime dependency or Markdown serialization change is proposed.

**Evidence:** [local review and measurements](SPIKE_VISUAL_REVEAL.md), 243 passing frontend tests, 69/69 local production Chromium smoke checks, 97.74% local frontend line coverage, native disposable-file checks and the owner's native formatted-drag confirmation. PR #29 then passed the Linux editor, macOS shell and site checks. This entry supersedes the active-marker visibility part of ADR-004; ADR-004 remains the historical M1 choice.


## ADR-013 - Proprietary private evaluation

**Superseded for new source/packages on 6 December 2026 by ADR-016; retained as historical evidence.**

**Decision (25 November 2026):** at the owner's explicit request, use a proprietary source notice and separate limited private binary-evaluation/NDA terms. The owner confirmed duckbreast's authorization for proprietary use of its contributions and authorized commit, push and direct merge after preparation. Retain underlying consent privately; this entry is not an independent determination of all rights.

**Consequences:** update owned SPDX identifiers to LicenseRef-Foldmark-Proprietary and private frontend metadata to UNLICENSED. Preserve third-party notices and earlier MIT/GPL grants; do not rewrite history or apply the new restrictions retroactively. The repository stays private. A prepared ZIP is not publication approval and an unsigned NDA is not acceptance. Supersedes ADR-003's current-license choice and ADR-012's unresolved GPL/MPL alternatives; their historical reasoning remains intact. Alpha.15/build 15 identifies this significant distribution-policy change.


## ADR-016 — GPL-3.0-only code and separate brand identity

**Decision (6 December 2026):** at the owner's reported joint decision, open original application/website code, tests, scripts and original documentation under GPL-3.0-only; retain Foldmark/logo/Kori identity rights separately, without restricting GPL code use or claiming unestablished registrations/AI copyright. [Policy](../LICENSING.md).

**Consequences:** beta.2/build25 identifies this substantial licence/packaging change. New schema 3 derives GPL from selected source, includes matching corresponding source/receipt and canonical GPL/brand/upstream notices, and never requires a software NDA, time limit or proprietary stable-use grant. Existing old SPDX/agreements/ZIPs and licence grants remain historical, not rewritten. Private repository status and no-publication/Actions instructions are project workflow controls, not extra conditions on recipient GPL freedoms.

**Acceptance:** owned SPDX/package metadata/docs/site copy aligned, actual dependency graph/notices reviewed, new GPL/refusal and existing legacy tests plus pertinent local build/content checks. No new GPL archive or clean-source handoff is certified before the owner-authorized source freeze and actual source/binary preparation/review. Commit/push/PR require approval; no visibility change or publication. Source hashes alone do not prove legal completeness.
