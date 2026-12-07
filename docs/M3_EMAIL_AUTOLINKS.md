# M3 email autolink destinations

**Current follow-up:** the original PDF annotation, BOM heading and indented-code findings recorded below were later resolved in [PR #68](M3_PDF_LINKS.md), [PR #66](M3_BOM_EXPORT.md) and [PR #67](M3_INDENTED_CODE_EXPORT.md). The dated PR #64 observations remain historical evidence; bare email still stays plain text.

## Merged correction

Merged [PR #64](https://github.com/olelbis/foldmark/pull/64), integrated with `main` `e6ec126`, uses **`v0.1.0-alpha.2`, build `2`** and corrects the shared rich-output renderer. Previously `<reader@example.com>` produced an anchor whose `href` was the relative string `reader@example.com`. A parser-recognized Autolink without a URI scheme now receives `mailto:` before the existing destination safety check. The displayed address stays unchanged.

This applies to HTML export, formatted copying and the HTML supplied to native PDF rendering. It does not add Visual link navigation or controls. Explicit mailto links keep their scheme once, web URLs containing `@` remain web URLs, and explicitly relative inline links keep their relative destination. Bare email remains plain text: this is the selected scope, not complete GFM email-autolink support. Active/file schemes remain blocked. The [CommonMark autolink reference](https://spec.commonmark.org/0.31.2/#autolinks) informs the angle-email behavior; the existing parser decides which nodes are Autolinks, rather than a second email parser in Foldmark.

No dependency, Objective-C, CSS, persistence or license change; integration updates Go/version metadata only. Export/copy preserves the source, dirty state and history; BOM/CRLF preservation is tested independently of how the output renders its first heading.

## Original validation on 16 November 2026

- Eight new tests cover three email spellings (including plus, case, apostrophe and ampersand), explicit mailto/web/relative/bare cases, unsafe schemes, and all three native frontend export/copy commands. Seven failed against the unchanged renderer before the fix; the explicit-scheme/relative guard already passed.
- Full frontend: **447 passed**, one existing diagnostic skipped. Coverage: **97.83% lines**, 94.18% statements, 88.45% branches and 94.23% functions. Renderer: 98.63% lines, 95.43% statements, 77.73% branches. Existing gates remain unchanged. Integration assertions parse actual anchor attributes, check clipboard text and verify exact BOM/CRLF source and Undo after export.
- All **151 Chromium production smoke tests** pass. TypeScript/Vite build and locked frontend audit pass. The first audit attempt could not resolve the registry inside the sandbox; the network-enabled retry succeeds with no known vulnerabilities. Application and Wails binary vulnerability scans report no reachable findings; the CLI retains the previously triaged module-only advisory.
- `make desktop-smoke BUILD_REVISION=b881528-email1` and strict signature verification pass. Native build **`b881528-email1-dirty`** opens the disposable sample, exports HTML/PDF and acknowledges Copy formatted. The real HTML file contains exactly the expected email/mailto/web anchor destinations; the original 205-byte BOM/CRLF Markdown is unchanged. No mail client is opened and no message is sent.
- Native PDF extraction and rendered-page inspection show the addresses and provenance on one unclipped page. **The PDF has no link annotations**, including the explicit mailto and web anchors. The current native page-composition path redraws page content without transferring link annotations; preserving them is a separate roadmap item. Correct HTML supplied to PDF is not a claim of clickable PDF mail links. Destination-app clipboard behavior is covered only by existing acceptance records, not a new Outlook/Teams paste test here.
- Documentation/site: all 10 site-tool tests, allowlisted staging/reference checks, local HTTP smoke, 231 local Markdown link targets (literal code examples excluded) and `git diff --check` pass.
- Local Node 24.22.1 differs from pinned 24.19.0; pnpm 11.25.0 and Go 1.27.4 match the project. The engine and existing >500 kB bundle warnings remain. That initial frontend-only check did not rerun Go coverage and used PR #62 badges. The integrated Go/frontend checks and current PR #64 badge provenance are recorded below.

Commands: `pnpm --dir frontend coverage`, `build`, `audit:dependencies`, `smoke`; application `govulncheck -tags 'desktop,production' ./...` with macOS 13.0 CGO deployment flags and `govulncheck -mode binary build/bin/wails`; native smoke as above and `codesign --verify --deep --strict build/bin/Foldmark.app`.

## Remaining limits and status

The native sample also exposes a separate existing renderer issue: a BOM directly before an ATX heading without recognized front matter causes the exported heading marker to remain ordinary paragraph text. Source preservation still passes. This, the PDF annotation gap and the earlier indented-code blank-line defect have separate M3 roadmap acceptance criteria; they are not changed here. The [support matrix](MARKDOWN_SUPPORT.md) distinguishes these limitations from Visual and raw-source behavior.

The owner approved the current scope and authorized implementation commit/push, PR creation and a review request to duckbreast on 16 November 2026. The owner merged as `e1609c1` with final head `09a8737` after both final-head CI checks passed. The native checks above were agent-run, not an owner acceptance report. No public site deployment or release is included. Existing dated app screenshots remain representative because the controls and their appearance do not change.


## Integration after PR #65

The owner requested aligning the existing PR with current main and the newly adopted numbering policy. Integrated `e6ec126` without rewriting published history; documentation conflicts retain both the merged versioning policy/evidence and the email correction plus its open PDF/BOM follow-ups. Product `0.1.0` stays unchanged; Go/frontend prerelease becomes `0.1.0-alpha.2` and the positive native build counter becomes `2`. Final integrated validation passes: 447 frontend tests (one existing diagnostic skipped), 97.83% lines/94.18% statements/88.45% branches; all 151 Chromium smoke tests; strict build and locked audit; production-tag Go race/vet and both module-integrity checks, with 85.3% overall statements (1,052/1,233) and 90.3% critical (1,033/1,144). Application/Wails scans have no reachable findings; the documented CLI module-only advisory remains. Existing Node-engine and bundle-size warnings remain visible.

`make desktop-smoke BUILD_REVISION=ddf1d82-alpha2` and strict signature verification pass. Packaged plist reports product `0.1.0`, build `2`. Real native About shows `v0.1.0-alpha.2`, `Build 2 (ddf1d82-alpha2-dirty)`; the real HTML copy has the expected email/mailto/web hrefs and alpha.2/build-2 provenance, while the original 205-byte BOM/CRLF sample remains unchanged. The original PDF annotation/BOM-heading findings remain separate; no repeat PDF or destination-app acceptance is claimed. README badges now identify completed PR #64 reports: [Editor](https://github.com/olelbis/foldmark/actions/runs/43917045970) confirms 447 tests, 151 Chromium checks, 97.83% lines and 88.45% branches; [desktop artifact](https://github.com/olelbis/foldmark/actions/runs/43917046074) confirms 85.3% overall and 90.3% critical Go statements (1,033/1,144). Earlier native/CI labels above remain historical evidence; Both final checks passed and the owner merged the updated head. No tag, release or deployment.


![Native About for the integrated email correction](screenshots/internal-alpha2-about-2026-11-16.jpg)

*Real native capture on macOS 26.7.1, 16 November 2026, uncommitted review build `ddf1d82-alpha2-dirty`. Version `v0.1.0-alpha.2`, build `2`; no tag or release.*


The BOM-before-heading defect recorded during this email audit has a merged [alpha.3 correction](M3_BOM_EXPORT.md) in PR #66, and the [indented-code layout correction](M3_INDENTED_CODE_EXPORT.md) merged as alpha.4 in PR #67. The earlier native result above remains historical evidence. PDF web/mail annotations merged in [alpha.5](M3_PDF_LINKS.md), PR #68.
