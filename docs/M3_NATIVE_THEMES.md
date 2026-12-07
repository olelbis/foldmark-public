# Native light and dark appearance review

**Status:** [PR #83](https://github.com/olelbis/foldmark/pull/83) merged as `2f01be1`, with implementation `87f0b86`, alpha.12/build 12. The owner accepted the appearance captures on 25 November 2026. Native captures retain their actual pre-commit identity, `585ccd27b242-dirty`. Both final-head CI jobs passed. No release or deployment.

## Reproduced defects and correction

On the clean alpha.11 build from `585ccd27b242`, a 760×600 native window clipped the file-action row, including Export PDF. Insert opened past the editor’s right edge and was clipped. After opening Insert and pressing Down, the accessibility tree reported a different focused menu item while its visible focus border was absent. Both appearances reproduced these defects.

The CSS correction lets the header and file actions wrap, keeps each button label together, and anchors Insert’s right edge to its trigger. Menu items use a theme-aware `:focus` outline so WebKit’s programmatic arrow-key focus stays visible even when `:focus-visible` does not match. No editor transaction, Markdown serialization, dependency or preference changes are involved. Significant usability fixes advance the internal version to alpha.12 and the bundle counter to 12.

## Native evidence

Platform: Apple Silicon, macOS **26.7.3** (`25G342`). The bundle still declares macOS 26.7.1 minimum; this review does not retest that older OS. About identifies [alpha.12/build 12 and the dirty revision](screenshots/m3-theme-about-native-2026-11-25.jpg). The 2× captures below show a **760×600** window, not a 1520×1200 point window.

| Appearance | Agent result |
| --- | --- |
| [Light, minimum window](screenshots/m3-theme-light-native-2026-11-25.jpg) | Logo and wordmark readable; all seven file actions visible; Insert contained inside the editor; the focused item has a teal border and the disabled line-break item remains distinct. |
| [Dark, minimum window](screenshots/m3-theme-dark-native-2026-11-25.jpg) | Same checks pass; Down moves the visible border from Indent list item to Code block; Escape closes Insert and returns focus to its trigger. |
| Normal 1200×872 window, both appearances | Logo, toolbar, selected Visual/Markdown controls and document text remain readable. The paragraph-style popup was readable in the dark alpha.11 baseline and light alpha.12 candidate; Find has a visible focus border, with Markdown source retained after mode switching. |

The disposable document contained a heading, emphasis, a link, two list items and a quote. No personal document was opened or saved. Its unsaved draft was explicitly discarded after the review. The original macOS dark appearance was restored. Native File menu commands were inspected through the accessibility tree; the image captures cover the app’s Insert and paragraph-style menus. Full keyboard-only navigation remains M4 work.

## Automated validation

- Branch-start `pnpm --dir frontend audit:dependencies`: no known vulnerabilities, no exceptions, unchanged lockfile. The first sandboxed attempt could not resolve npm; the network-enabled rerun passed.
- `make desktop`: strict TypeScript/Vite build and signed arm64 bundle pass. The first attempt using the app’s embedded Node failed to load Rolldown because of library-validation Team IDs. Retried with the official Node 24.19.0 directory first in PATH, verified against Node’s SHA-256 manifest. The pnpm launcher still reports its embedded Node 24.22.3; pnpm is 11.25.0 and Go is 1.27.4. Existing Vite >500 kB and duplicate `-lobjc` warnings remain.
- `vitest run --coverage`: 527 tests pass, one existing diagnostic skipped; lines 97.76% (2,578/2,637), branches 88.47% (2,571/2,906).
- `playwright test`, from `frontend`: **161 Chromium checks pass**. The two new appearance regressions failed on the original CSS and pass after correction at widths 760, 1000 and 1200, checking desktop actions, menu geometry, focus and Escape. A first full invocation from the repository root failed four fixture reads; the rerun from the documented working directory passed.
- `go test -race -tags 'desktop production' -coverprofile=… ./...` and native `go vet` pass. Overall Go coverage is 84.78% (1,053/1,242); critical statements 90.23% (1,034/1,146). Root and tooling module integrity checks pass.
- Packaged `Foldmark -smoke`, strict code-signature verification and generated plist checks pass; bundle build is 12 and product version is 0.1.0.
- Ten site-tool tests, allowlisted staging/localhost HTTP smoke, 228 local Markdown targets across the affected documents, `gofmt` and `git diff --check` pass. The screenshot-format check caught JPEG captures initially saved with a PNG suffix; their extensions now match the original bytes. Sandboxed HTTP checks required a network-enabled rerun.
- Pinned `govulncheck` v1.9.0 reports no reachable app/CLI vulnerabilities; the CLI retains one required-module-only finding without a reachable call.

Completed [PR #83 Editor CI](https://github.com/olelbis/foldmark/actions/runs/45591839863) confirms 527 frontend tests (one existing diagnostic skipped), 161 Chromium checks, 97.76% frontend lines (2,578/2,637) and 88.47% branches (2,571/2,906), with a clean plain audit. [Desktop CI](https://github.com/olelbis/foldmark/actions/runs/45591839709) passed native smoke and vulnerability scans; its coverage artifact measures 84.78% overall Go statements (1,053/1,242) and 90.23% critical statements (1,034/1,146). README badges now cite these completed runs. No CI run was dispatched or managed during merge maintenance.

## Scope and owner review

The owner accepted the light/dark appearance captures on 25 November 2026 and authorized commit, push and PR creation. This is owner review of the captures, alongside the agent’s native interaction checks above; it does not claim an additional owner-operated native session. The roadmap appearance review is complete and PR #83 is merged.

`SECURITY.md`, syntax support and known document limitations were reviewed: this presentation correction changes no reporting route, supported syntax or file-safety behavior. VoiceOver, measured contrast and enlarged text remain deferred. Site copy is version-neutral and its older screenshots retain their labels; the new review captures are linked from README and this guide, outside the existing public-site allowlist. No public distribution or second-Mac acceptance is claimed.
