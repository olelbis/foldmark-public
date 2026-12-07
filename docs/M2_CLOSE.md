# M2 step 3 — Unsaved changes before replacement and close

Merged through PR #5 as `13a0e27` after editor, desktop and site CI passed. Some native-dialog acceptance checks remain pending. This is a development build, not an application release.

## Behavior

- New and Open ask **Save / Discard / Cancel** when the current buffer differs from its last opened or saved source. A successful Save acknowledges the exact source before the replacement command proceeds. Cancel, a cancelled Save dialog, or a save error keeps the current document and undo history. If saving succeeds but the following Open dialog is cancelled, the current document stays open and is correctly marked saved.
- The macOS close/Quit callback blocks shutdown and asks through the same native dialog. A clean document closes without a prompt. Cancel or save failure keeps the window and edits. An approved close is scoped to one pending native request and expires if native Quit does not complete; repeated close attempts while a dialog is open cannot open a second dialog.
- The browser prototype retains its browser unload warning and import/download workflow. Native close approval suppresses that warning only for the approved shutdown.
- Existing exact-source, UTF-8/BOM/newline, atomic replacement and external-change refusal policies remain in [step 2](M2_FILES.md).

## Local evidence

- 94 frontend tests pass: 99.0% line coverage, 94.61% branch coverage. The native controller covers Save/Discard/Cancel, cancellation, failed saves, replacement after save, close events, busy operations and the browser unload guard.
- Go race/production tests pass: 90.2% overall statement coverage, 100.0% desktop and 95.7% document service. The native close callback is covered, including startup delivery, duplicate requests, cancellation, one-use approval and smoke bypass.
- Strict TypeScript build, all 20 production-browser smoke tests and packaged macOS webview smoke pass. The smoke exercises the actual Go bridge and disposable file roundtrip plus the native unsaved-choice bridge. The packaged smoke exits through Wails' close callback without a user file.
- Local ad-hoc signing is for development and the chosen zero-cost alpha path, which requires clear Gatekeeper guidance before public distribution. Save-to-temporary-file, cancelled Save chooser, Cmd+Q with Cancel, and red-button close with Save were manually checked on the current Mac; remaining chooser/shortcut paths and other macOS versions remain unverified. PR #5 remote CI passed. The frontend bundle remains about 523 kB minified; its optimization remains on the alpha checklist.
- Three real captures from this local macOS build show Visual mode, Markdown source and the native unsaved-changes dialog. They use disposable sample text and appear in the README and website source. A capture verifies appearance, not every Save/Discard/Cancel or Quit outcome.

## Remaining native acceptance checks

Use disposable Markdown files. Test on the rebuilt app with `make desktop` and `open build/bin/Foldmark.app`; quit any earlier build first.

1. Edit an untitled document and choose **New**. Try Cancel, then Save with a cancelled filename chooser, then Save to a temporary file. The first two keep text/undo; the last creates a blank new document and leaves the saved file intact.
2. Edit an opened file and choose **Open**. Try Discard and Save, including cancelling the following Open chooser. After a successful save with cancelled Open, the original remains open and clean.
3. Edit an existing file externally before selecting Save in the prompt. Save must not overwrite it silently; the current build offers [explicit conflict choices](M2_CONFLICTS.md).
4. Edit a document, then close using the window button and Cmd+Q separately. Cancel keeps the app open. Discard closes without changing the file. Save writes successfully before close. Cancelled chooser or write error keeps the app and edits open.
5. Verify clean documents close without a prompt. Repeat close while a save/chooser is pending; no second dialog or content loss should occur.
6. Review the build-labeled native captures in the README and website source for appearance and privacy before publication. The step 3 unsaved-dialog capture remains in this repository; the public preview now shows the step 4 conflict dialog.

## Limits and next work

This step alone did not cover forced quit, process crash or operating-system shutdown. Step 4 adds [external-conflict choices](M2_CONFLICTS.md); step 5 adds [private crash-draft recovery](M2_RECOVERY.md). Filesystem-race guarantees, extended metadata preservation and broader platform validation remain future work. Optional autosave is in the post-stable backlog and is not a prerequisite for the first alpha. No public site deployment or release is authorized by this local implementation.
