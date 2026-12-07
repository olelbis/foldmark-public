# M2 step 5 — Recover a private crash draft

The local development build from `feat/m2-crash-recovery` was merged through PR #7. The owner confirmed completing the acceptance checklist on 2026-10-25; individual test artifacts were not supplied. No application release is published.

For manual app replacement, backup and a verified private-package rollback pair, use the [standalone update/recovery guide](private-package/UPDATE-RECOVERY.txt) and [M5 transition evidence](M5_PRIVATE_UPDATES.md). Replacing the app and restoring an older user-data snapshot are separate operations; a generic downgrade is not established here.

## Behavior

Foldmark keeps one crash draft for its single open document in the user's private application configuration directory (`Foldmark/recovery/draft.json`). It stores exact UTF-8 Markdown, including BOM and line endings, and a display-only basename. It never stores the original path in the draft or writes unsaved edits to the original file. The directory and file use owner-only permissions (`0700` and `0600`); the data is **not encrypted**. A version and SHA-256 digest detect damaged content, but the digest is not an authentication mechanism against someone who can edit the user's files.

While a document is dirty, edits are coalesced for 500 ms before a temporary, synced draft replaces the previous snapshot. The status bar says **Draft pending**, **Recovery draft saved**, or **Draft save failed**. A crash before the delay or during a write can lose the newest keystrokes; recovery offers the latest *completed* draft, not a guarantee of every edit. Storage errors are shown and leave the editor open. A malformed or unexpectedly exposed draft is rejected and kept for diagnosis rather than silently overwritten.

After an unexpected exit, the native dialog offers **Recover** or **Discard Draft**. Recover opens the draft as an unsaved document without selecting the original path; its first Save uses the native filename chooser. Discard removes only the draft. A successful Save, deliberate Discard on New/Open/Close, or clean document replacement clears the draft in order after pending writes. Cancelled Save and Cancelled close keep it. The browser prototype still uses its download workflow and does not access this native draft store.

The integrated [alpha.22 correction](M2_LIFECYCLE_SAFETY.md) fixes the JSON envelope bound for accepted Markdown whose escapes expand its stored bytes. The decoded 2 MiB limit and schema version 1 are unchanged; earlier builds can still reject such large expanded envelopes. PR #103 is merged; no alpha.22 downgrade pair or package is certified.

## Local evidence

- Go store tests cover exact Unicode/BOM/newline roundtrips, private permissions, bounds, corruption, symlinks, prior-draft preservation and injected write failures. Native-shell tests cover recover/discard choices and verify that saving recovered text cannot overwrite an original without a chooser.
- Frontend tests cover dirty recovered state, saved/cleared draft sequencing, rejected-draft preservation and restart smoke plumbing. Local results: 98 frontend tests, 98.39% line / 93.5% branch coverage; Go race tests reach 86.4% statements overall and 91.7% in recovery. Go vet and module verification, frontend dependency audit, source vulnerability scan, 20 browser smoke tests and nine site tests pass. PR #7 was merged; this report does not claim an independently rechecked CI result.
- On the current arm64 Mac, the packaged app saved a disposable Unicode draft, was forcibly terminated through Activity Monitor, then offered the real recovery dialog on restart. Recover restored the text and showed it as unsaved; Save opened a native filename chooser. Cancelling Save retained the draft. A normal close with Discard removed it, and the following launch showed no recovery prompt. The real dialog capture appears in README and website source.

## Owner acceptance

The owner reports completing the checks below successfully. This is owner-provided manual acceptance; the exact test files, macOS build and individual results were not recorded.

Build the current branch with `make desktop`, use only disposable text, and do not test with an important document.

1. Type a few lines in an untitled document. Wait until **Recovery draft saved** appears, then force-quit Foldmark. Reopen it and choose **Recover**. Check text, Unicode, dirty status and that Save asks for a filename.
2. Cancel that Save chooser and close with **Cancel**: the document and draft should remain. Close again with **Discard** and reopen: no recovery prompt should appear.
3. Repeat with a disposable existing `.md` file. After a forced exit, Recover must not change that original; Save requires a chooser, even if the original file still exists.
4. Confirm that a normal Save clears the draft. Record any storage error shown in the app. Do not deliberately edit the private draft by hand for this acceptance pass.

Only one draft is retained because the app edits one document at a time. The 500 ms delay, lack of encryption, power-loss behavior outside completed syncs, and other macOS versions remain explicit limitations. This is draft recovery, not optional autosave of original files; that separate feature is in the post-stable backlog.

[PR #47](https://github.com/olelbis/foldmark/pull/47) configures the normal macOS app as a single instance. If it is already running, a second launch brings the first window forward instead of starting another process that could write or clear the same draft. The disposable `-smoke` run uses its own temporary draft store and does not take the normal app lock. This behavior passed a two-launch native check on macOS 26.7.1 and both final CI checks; it is not released yet. Opening a Finder-selected file into an already running app needs a separate file-open workflow.

If the startup recovery choice fails, Foldmark preserves the previous draft even if new text is typed. The recovery indicator shows an error; new edits cannot replace that draft and are not crash-protected until the earlier draft is resolved. See the [document safety review](M3_DOCUMENT_SAFETY_REVIEW.md).
