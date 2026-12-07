# App Sandbox feasibility spike

**Status:** initial feasibility spike merged in [PR #36](https://github.com/olelbis/foldmark/pull/36) on 2026-11-05. Store-specific access, recovery and image checks remain open. This is not an App Store build or an alpha release.

## Build and entitlements

- Base source: `3ff4d35bee3c` on `main`; PR #36 added a focused native folder-grant retry and regression tests.
- Built an arm64 macOS 26.7.1 app with the pinned Wails CLI and existing frontend lockfile. The local Node runtime was 24.22.1 rather than the project's pinned 24.19.0, so this is a feasibility build rather than a reproducible release candidate.
- `make desktop-sandbox-spike` copies the normal development bundle to a distinct `io.github.olelbis.foldmark.sandboxspike` identity and signs it ad hoc with the tracked `build/darwin/sandbox-spike.entitlements.plist`: App Sandbox, user-selected file read/write, and network client. Strict signature verification passed. The generated copy stays ignored under `build/sandbox/`.
- Without network client access, the packaged webview smoke did not complete. With it, the native smoke passed: webview mount, Unicode editing, mode switching, undo/redo, disposable file save/reopen, and unsaved-choice bridge. The test used the app container's temporary directory. This does not prove that every network entitlement is necessary in a future Store build.

## Native file test

The first sandboxed app opened a Markdown file selected through the native Open dialog outside its container. Editing worked in memory, but saving failed with:

```text
save document: open <selected-folder>/.foldmark-*: operation not permitted
```

The original file remained unchanged. Foldmark's atomic save creates a temporary sibling beside the selected file. The Open dialog granted access to the selected file, but not to create its sibling. The app showed the error and kept the unsaved edit.

The merged fix recognizes only a permission denial at sibling creation. The native host asks the user to select that document's containing folder, verifies the selected folder is the same filesystem directory, and retries the unchanged atomic save once. Cancel, another folder, or a second failure leave the original and in-memory edits intact. No in-place write or broader filesystem entitlement was added.

In the rebuilt sandboxed `.app`, Open loaded an external disposable Markdown file. The first Save displayed the folder chooser; selecting its containing folder saved the edit. A second Save in the same process needed no chooser. Reading the file afterward confirmed both edits, and no `.foldmark-*` sibling remained. Save As created a separate copy without changing the original. After a full app restart, Open restored that copy and the next Save requested its containing folder again; selecting it saved successfully. An external edit raised the conflict dialog; Cancel retained the in-memory edit, and an explicit Replace Disk saved it. The file on disk matched the chosen result, with no temporary sibling left. The UI reported a private recovery draft while the conflicted edit was pending; the full crash-recovery flow was not repeated in this build.

The packaged sandbox smoke passed with container-local temporary files. Focused Go regressions cover grant, cancel, wrong-folder rejection and denied-write recovery. Full Go race tests and `go vet` passed. [PR #36 CI](https://github.com/olelbis/foldmark/actions/runs/41940699304) passed macOS and Linux checks: desktop Go coverage 86.6% of statements, Linux prototype Go coverage 92.5%, frontend coverage 97.86% of lines, 79 browser smoke tests, native smoke and vulnerability checks. The normal direct-download app still uses the original atomic write path without a new folder dialog. The website copy is unchanged because this experimental Sandbox path is not a released feature.

## Next design and validation

1. Decide whether choosing the containing folder again after every app restart is acceptable for the Store channel. Persistent access would need a separately reviewed security-scoped bookmark design; the current build does not save such a bookmark.
2. Repeat the full crash-recovery flow inside the sandbox container and check relative image access when the native image feature exists.
3. Decide whether the folder chooser is acceptable for the Store channel, or whether native coordinated writing would give a simpler flow without weakening atomic-save guarantees.
4. Re-run the packaged Sandbox and direct-download regressions for the exact Store candidate. This local, ad-hoc-signed build is not Store submission evidence.

Apple's [App Sandbox file-access guidance](https://developer.apple.com/documentation/security/accessing-files-from-the-macos-app-sandbox) describes user-selected URLs, folder scope and persistent bookmarks. The original save blocker is fixed in `main`; the remaining checks above keep the full Sandbox roadmap item open.
