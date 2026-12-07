# M2 step 2 — Native file commands

Merged through PR #4 as 6bcb7f2; still a development build, not a release. New, Open, Save and Save As use the File menu and toolbar. Native window titles show the filename and a dirty marker; saving retains undo history. The browser preview keeps its existing import/download workflow.

## Build and run

Use the toolchain and prerequisites in [shell setup](M2_SHELL.md):

```sh
make desktop-smoke
open build/bin/Foldmark.app
```

Quit an earlier running build before opening the rebuilt bundle. Step 3 added Save/Discard/Cancel on normal close. The step 2 build documented here predated crash recovery; the current step 5 implementation is described in [M2_RECOVERY.md](M2_RECOVERY.md), including its 500 ms draft-delay limit.

## File policy

- Open/Save paths stay in Go and come from native dialogs, not the webview. Errors and cancellations retain the current buffer, saved baseline and file identity.
- UTF-8 documents up to 2 MiB preserve original bytes, including BOM, mixed LF/CRLF/CR newlines and unknown Markdown. New line breaks follow the editor's existing newline policy. UTF-16, malformed UTF-8, directories, special files and file symlinks are rejected.
- Save writes and syncs a sibling temporary file before replacing an existing file; an exclusive hard link commits a new destination without clobbering a concurrent creator. A supported local filesystem is required. No-op saves leave the original inode untouched.
- Existing Unix mode bits are retained; new documents use 0600. Extended metadata, ACLs, ownership and hard-link identity are not preserved by replacement. This is a development build for disposable Markdown files; broader filesystem compatibility is still an alpha gate.
- In step 2, Save refused an original that disappeared or whose bytes differed from the last acknowledged version. Step 4 adds [native conflict choices](M2_CONFLICTS.md). Neither step provides filesystem-wide locking: changes racing after inspection remain outside its guarantees. Directory entries are not separately synced, so no power-loss durability guarantee is claimed.
- New/Open ask Cancel or Discard when the current buffer has edits. Step 3 locally adds Save/Discard/Cancel on replacement and native close; see [step 3](M2_CLOSE.md). No draft recovery is available yet.

## Owner checks

Use disposable files in a temporary folder, not an important original.

1. New (Cmd+N): type `Café 🦊 Привет 日本語 中文 العربية`, add bold/italic, and check the dirty marker in the window title/status bar.
2. Save (Cmd+S): choose a new filename; verify the title updates and the dirty marker clears. Edit and Save again: it should reuse the file without another chooser.
3. New, then Open (Cmd+O): reopen that file and verify the text and formatting. Switch Visual/Source and use Undo/Redo after editing and saving; saving must not erase editing history.
4. Save As (Cmd+Shift+S): select a second filename. Subsequent Save must update the second file and leave the first intact.
5. Cancel Open and Save As, including with edits present: source, identity and dirty status must remain unchanged. On New/Open's discard prompt, Cancel must preserve the current document.
6. Open a read-only or invalid-UTF-8 fixture, or choose an unavailable destination: confirm a visible error and retained edits. If the native chooser disallows selection, record that rather than forcing the operation.
7. Modify an opened fixture externally and try Save: the original must never be silently overwritten. The step 4 native dialog now offers [explicit choices](M2_CONFLICTS.md).
8. Check all four commands through both toolbar and native File menu. Quit only after saving and reopen the saved file; automatic session recovery is not expected.

The owner later reported the remaining native chooser, menu and shortcut checks acceptable on the current Mac; exact results for every scenario above were not retained. Programmatic smoke does not simulate operating-system dialogs or physical keyboard input, and this report does not establish another macOS version or a downloaded package.

## Local evidence

- 88 frontend tests pass: 99.14% line coverage and 95.72% branches. Native adapter has 100% line coverage; explicit critical coverage gates include native adapter and workspace.
- Go native production/race tests pass: 90.9% overall statements, 100% desktop and 95.7% document service. No owned entry-point code is excluded from coverage.
- Strict TypeScript build, Go vet, module integrity, native source vulnerability scan and frontend dependency audit pass. No new dependencies were added.
- Packaged webview smoke passes on macOS 26.7.1 arm64: mounted/visible editor, Unicode/format/modes/history plus New → Save As → reopen → edit/Save → reopen → Save As to a separate path, confined to a temporary directory removed on exit.
- Desktop, editor and site CI passed on PR #4 before merge. Local ad-hoc signing is not notarized distribution. At that merge, other macOS versions/architectures and physical native dialog checks remained unverified; the owner's later local report is noted above and does not establish downloaded-package acceptance.
- Frontend bundle warning remains visible: approximately 522 kB minified. Optimization is tracked before distributed alpha.
