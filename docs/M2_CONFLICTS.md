# M2 step 4 — External file conflict choices

Merged through PR #6 as `d6906e9` after editor, macOS shell and site checks passed. The owner reports all step 4 manual checks passed on 2026-10-24. No application release is published.

## Behavior

When Save finds that the selected file differs from its last acknowledged bytes, a native dialog offers **Cancel**, **Save Copy…**, **Reload Disk**, and **Replace Disk**. Cancel preserves the local buffer. Save Copy chooses a new filename and keeps the changed original untouched. Reload Disk explicitly discards local edits, loads the external version, and stops a pending New, Open or Close so the writer can review it. Replace Disk explicitly writes the local version to the original filename.

If the selected file disappeared, the dialog offers Cancel, Save Copy… and **Recreate File**. Reload is unavailable. A replacement or recreation checks that the path still holds the version shown at the prompt; another detected change refuses the write and leaves the local edits available. File paths remain entirely in the native Go service. The browser prototype has no direct filesystem overwrite.

The recheck does not lock the filesystem against another process changing a file immediately afterward. Existing-file replacement still uses an atomic rename; it can replace a concurrent write that occurs between the recheck and rename. Keep another editor closed during a deliberate Replace Disk action. Stronger coordination and filesystem monitoring remain future work. Crash recovery is implemented in the [private draft store](M2_RECOVERY.md).

The integrated [alpha.22 correction](M2_LIFECYCLE_SAFETY.md) recognizes the selected file through a parent-directory symlink, including a missing original. Save As keeps conflict consent and Save Copy refuses that original alias. PR #103 is merged; the alpha.21 ZIP does not contain this correction.

## Local evidence

- Go document-service tests cover changed and missing files, all valid resolution paths, refused same-path copies and a second external change. Native-shell tests check every dialog result and its effect on the original file.
- Frontend regression checks that Reload Disk resets the document, stops the pending New and rejects Close. All 95 tests pass with 99.01% line coverage and 94.64% branch coverage. Go race/production tests pass at 87.1% overall statement coverage (97.7% desktop; 93.7% document service).
- Strict TypeScript/native build, 20 production-browser smoke cases, packaged macOS webview smoke, Go vet/module integrity, frontend dependency audit, native vulnerability scan, nine site tests and allowlisted HTTP smoke pass. The local app signature verifies. The existing 523.62 kB minified frontend chunk warning remains tracked in the roadmap.
- The real macOS development app opened a disposable file, made local edits, observed a separate disk edit, displayed all four native choices, then loaded the external version through Reload Disk. The dialog capture appears in README and website source. The owner subsequently reports completing all manual checks below successfully; individual test artifacts were not supplied.

## Owner acceptance

**Owner report, 2026-10-24:** all checks below passed. This is owner-provided acceptance, distinct from the automated results and the agent's Reload Disk observation above.

1. Open a file, edit in Foldmark and change its disk bytes in another editor. Save; Cancel must retain both versions unchanged. Save Copy must write the local version to a different filename and preserve the original external version.
2. Trigger the same conflict while choosing New, Open or Close, then select Reload Disk. The external text should appear clean and the pending action should stop.
3. On another disposable file, choose Replace Disk and confirm that the local text becomes the file content. Repeat after deleting the open file; Recreate File should restore it and Reload Disk should not appear.
4. Change the file a second time while the conflict dialog is open, then choose Replace Disk. Foldmark should refuse the replacement, show an error and preserve the local edits.

Do not use important documents for this acceptance pass; draft recovery is the next M2 point.
