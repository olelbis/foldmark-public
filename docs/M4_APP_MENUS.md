# Compact application menus and Kori About

Alpha.23/build23 corrects the [reported pointer activation and code-selection visibility defects](M4_POINTER_SELECTION.md), merged in [PR #104](https://github.com/olelbis/foldmark/pull/104). Earlier packaged builds retain their original scope.

**Status:** [PR #90](https://github.com/olelbis/foldmark/pull/90) merged as `8d47f63`, implementation `232620c`, alpha.17/build 17; owner confirmed merge on 26 November 2026. Branch started from clean main `237d94e`; real native captures identify `237d94ed84eb-dirty`, macOS 26.7.3 (25G342), Apple Silicon. A private alpha.17 ZIP was rebuilt from clean merge commit `8d47f63133f3a46e1beaa70e89996edba200575d`, independently extracted and verified. [Issue #12](https://github.com/olelbis/foldmark/issues/12) identifies its checksum and outstanding second-Mac check. No public release; the prior alpha.16 ZIP remains unchanged.

## Header commands

The top row exposes **File**, **Export** and **Copy formatted**. The writing toolbar stays separate.

- File contains New, New from template…, Open…, Save and Save As… in the native app. The browser preview keeps its own Open Markdown and Download .md commands in File; it does not acquire native file access.
- Export contains HTML… and PDF… in the native app. Copy formatted stays directly available.
- Existing native File menu commands and shortcuts still use the same controller. The compact menus are presentation; document/save identity, source, Undo, export content and unsaved/recovery/conflict rules are unchanged.

Enter/Space opens a header menu; Down/Up opens at the first/last available item. Arrows and Home/End navigate visible enabled commands. Escape restores the trigger. Shift-Tab closes to the trigger; Tab advances to the next header control, or Paragraph style after the last. Outside click/focus, another menu, document/mode transitions and pending native file operations close the appropriate menu. Native macOS Option-Tab behavior remains as described in [shortcuts](SHORTCUTS.md).

![Native alpha.17 File menu](screenshots/m4-file-menu-native-2026-11-26.jpg)

[Native Export menu](screenshots/m4-export-menu-native-2026-11-26.jpg). Both show a real disposable saved document, not a mockup. The same File capture is the current README/site primary image; no public deployment is authorized.

## About and the small secret

**Foldmark → About Foldmark** now opens a modal panel inside the app, with the same slogan, version/build/revision and co-creator credits. The host supplies build identity as plain text. Escape or Close dismisses it and restores the previous focus. The native application menu retains Hide, Hide Others, Show All and guarded Quit. Quit uses Wails' existing OnBeforeClose path, rather than bypassing unsaved-change consent.

Three Kori activations in a short sequence reveal a brief silent hop/tilt and a small line of text. Mouse clicks or Enter/Space on the Kori button work. Reuse the existing PNG; no generated artwork, dependency, sound, network request or saved preference. The animation is finite and removed after completion. With Reduce Motion, the secret text still appears and movement is suppressed. Closing/reopening resets the interaction.

[Real native About capture with alpha.17 identity](screenshots/m4-about-native-2026-11-26.jpg). This internal review documents the trigger; the public-site preview does not advertise the secret.

## Local validation

- Immediate branch-start `pnpm --dir frontend audit:dependencies` passes unfiltered: no known findings/exceptions, no dependency/lockfile change. Official Node 24.19.0 is on PATH for child build/tests; pnpm retains its existing embedded-Node warning.
- Strict TypeScript/Vite build passes. `vitest run --coverage --maxWorkers=2`: **557 tests pass**, one existing diagnostic skipped. Lines 97.90% (3045/3110), statements 94.22% (3718/3946), branches 88.50% (2956/3340), functions 94.55% (469/496). Existing source/download tests now open the real File menu; no Markdown preservation assertion was relaxed.
- Full production Chromium: **172/172 pass**. Checks include native-like header geometry/focus at 760, 1000 and 1200 px in both appearances, template Save/HTML/PDF/copy routing, actual modal Escape/focus/source preservation and reduced-motion behavior. JSDOM lacks native dialog methods; only the unit fixture supplies them. Production browser/native checks use the real modal.
- `go test -race -tags 'desktop production' -coverprofile=... ./...`, matching `go vet`, and root/tool `go mod verify` pass. Owned Go coverage: 1066/1259 overall statements (84.67%), 1047/1159 critical statements (90.34%). The application-menu unit test checks fixed About/visibility routing and injected Quit without affecting other apps.
- `make desktop-private` passes. Native agent review at 1200×872 in dark appearance: File→Tab→Export and arrow navigation work; native About shows the correct identity and reveals Kori's secret. Quit with a disposable unsaved document prompts; Cancel retains its text. File→Save As writes all **116 expected UTF-8 bytes** unchanged. HTML/PDF entries open the correct native choosers; cancellation returns to the unchanged clean document.
- The actual native bundle passes its disposable `-smoke` and strict ad-hoc signature verification. App-tagged source and exact app-binary govulncheck scans find no vulnerabilities. The CLI scan retains only the documented required-module-only GO-2026-5932, with no affected symbols/imported packages and no suppression. Existing Vite large-chunk and duplicate `-lobjc` warnings remain. No untested native Hide Others action is presented as a manual pass; its fixed dispatch is unit-checked and uses public AppKit commands.
- Final site/allowlist/link checks apply to the updated copy and primary capture. SECURITY.md, known limits, dependencies and architecture were reviewed: the app adds no file/network permission, stored data or reporting-policy change. This is a UI interaction change with the existing private distribution policy.

**CI is not run:** Actions remains disabled under the owner's spending freeze through 7 December inclusive. README coverage badges identify these local alpha.17 measurements, not a new CI run. The owner confirmed merge and requested an updated private package/issue on 26 November 2026. No tag, public release or deployment is authorized.
