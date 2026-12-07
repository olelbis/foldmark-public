# M2 step 1 — Native shell

Merged through PR #3 as `da72886`, after CI passed on `094c235` and the owner completed the native checks; not a release. Wails 2.17.0 reuses the M1 editor in a native macOS webview. Native menus and a readiness bridge are implemented. Open/Save, unsaved prompts, recovery and conflict handling belong to subsequent M2 steps. The scratchpad is temporary: closing it discards changes.

This report describes the accepted step 1 baseline. For the later native file workflow, see [M2 step 2](M2_FILES.md).

## Build and run

Use Go 1.27.4, Node 24.19.0, pnpm 11.25.0 and Xcode Command Line Tools on macOS:

```sh
make desktop
open build/bin/Foldmark.app
make desktop-smoke
```

`make` builds the pinned, security-patched CLI from `tools/wails`, rather than installing a global Wails binary. It installs the frozen frontend dependencies without lifecycle scripts and builds the frontend before Wails generates Go bindings; this is required on a clean checkout. Wails then packages with `-s` to avoid building the same frontend twice. `build/bin` contains generated output and is ignored. `build/appicon.png` and `build/darwin/Info.plist` are source inputs. The bundle uses `assets/brand/app-icon-dock.png`, the project mascot on its teal palette background; About retains the original transparent PNG. Launch the `.app` bundle for normal Finder/Dock integration rather than its internal executable.

The root `main_desktop_darwin.go` is the small Wails application entry point. Window, bridge and lifecycle logic live in `internal/desktop`; the browser entry remains in `cmd/foldmark`. Wails generates bindings from its project directory, so the entry lives beside `wails.json`. The `desktop || bindings` build constraint supports production builds and Wails binding generation. `_darwin.go` limits this first shell to macOS.

For Go language tools, use gopls `buildFlags: ["-tags=desktop,production"]` in your editor settings. Otherwise the intentionally tagged root file may show “No packages found”. The local ignored `.vscode/settings.json` has this configuration; restart the Go language server if its diagnostics are cached. This setting does not modify CI builds.

## Owner checks in the native app

1. Open the bundle: check mascot in Dock/Finder and in Foldmark → About; check title and readable menus.
2. Resize the window, minimize/restore it, enter/leave fullscreen and switch to another app and back. The editor should remain usable and focused when clicked.
3. Type `Café 🦊 Привет 日本語 中文 العربية`; select a word, apply bold/italic, switch Visual/Source and back. Confirm source and formatting are preserved.
4. Use the native Edit menu for copy/paste and undo/redo. Check keyboard shortcuts as well. Repeat the earlier Space/Enter and drag tests briefly in this webview.
5. If available, test a real Japanese/Chinese input method by composing and choosing a candidate; plain paste is a different test.
6. Quit with Cmd+Q and reopen: a fresh temporary scratchpad is expected at this stage. Use disposable text, not an unsaved document you need to retain.

Report the step, expected/actual result and macOS version if anything fails. The browser tests remain useful regressions, but cannot validate native menus, webview input, window lifecycle or bundle integration.

## Evidence and limits

Local macOS 26.7.1 arm64: packaged webview smoke passes (mounted editor, visible layout, Unicode, formatting, mode switching, undo/redo). It checks editor/bridge behavior programmatically inside the actual webview; it does not simulate mouse/keyboard input or prove IME, accessibility, visual appearance or native menus.

78 frontend tests pass (98.98% lines, 94.62% branches). Native-tagged Go race tests pass, with 86.2% overall statement coverage and 100% for `internal/desktop`; the root entry remains included in coverage. Go vet and module verification pass. The macOS CI workflow passed on `094c235`, alongside the editor and site workflows, before PR #3 merged.

The app has local ad-hoc signing, not Developer ID signing or notarization. The owner selected macOS 26.7.1 as the first-alpha minimum. The local arm64 bundle declares 26.7.1 in `LSMinimumSystemVersion` and its Mach-O build version; the current Mac passed native smoke and signature verification. A branch-built app was reported to run on a collaborator's macOS 27.0.1 Mac; its exact build was not recorded. Other OS versions/architectures and a downloaded release artifact remain unverified. The owner confirmed the earlier manual checklist. README and site screenshots were refreshed from merged `main` at `adad8a7` on 2026-11-11; earlier captures in feature guides remain dated evidence.

Application vulnerability scanning reports no vulnerabilities. The built CLI has no vulnerable imported packages/symbols; its graph still mentions the unimported, unmaintained OpenPGP package advisory. See [Go dependency inventory](GO_DEPENDENCIES.md) for scope and triage.
