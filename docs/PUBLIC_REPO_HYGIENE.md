# Public repository hygiene review

This maintenance changes archive-link presentation, Go module/import/build identity and missing SPDX comments. It changes no editing or user-data behavior, product version, beta.2 tag or release artifact.

## Archive links

All 492 historical archive links were converted to their original label followed by `(private archive)`. Historical entries and LICENSING.md prose are otherwise preserved. The requested notice was added to CHANGELOG.md, ROADMAP.md and the documentation index.

| File | Converted links |
| --- | ---: |
| `CHANGELOG.md` | 71 |
| `LICENSING.md` | 1 |
| `ROADMAP.md` | 98 |
| `docs/ACTIONS_REVIEW.md` | 2 |
| `docs/COMPATIBILITY.md` | 12 |
| `docs/DECISIONS.md` | 5 |
| `docs/DEPENDENCIES.md` | 1 |
| `docs/DEPENDENCY_LICENSES.md` | 1 |
| `docs/GETTING_STARTED.md` | 1 |
| `docs/GO_DEPENDENCIES.md` | 1 |
| `docs/GO_SECURITY_2026-10.md` | 3 |
| `docs/GO_SECURITY_2026-11.md` | 1 |
| `docs/GPL_MIGRATION.md` | 1 |
| `docs/M1.md` | 3 |
| `docs/M2_LAYOUT.md` | 2 |
| `docs/M2_RECOVERY.md` | 1 |
| `docs/M2_SANDBOX.md` | 2 |
| `docs/M2_VERSION.md` | 15 |
| `docs/M3_AUTOLINKS.md` | 3 |
| `docs/M3_BLOCK_POINTER.md` | 3 |
| `docs/M3_BOM_EXPORT.md` | 3 |
| `docs/M3_CODE.md` | 4 |
| `docs/M3_CONTROLS.md` | 1 |
| `docs/M3_COPY_CODE.md` | 1 |
| `docs/M3_DOCUMENT_SAFETY_REVIEW.md` | 8 |
| `docs/M3_EMAIL_AUTOLINKS.md` | 3 |
| `docs/M3_FILE_WORKFLOW.md` | 2 |
| `docs/M3_FIND_REPLACE.md` | 5 |
| `docs/M3_FORMATTED_COPY.md` | 2 |
| `docs/M3_GFM.md` | 3 |
| `docs/M3_HTML.md` | 13 |
| `docs/M3_IMAGES.md` | 5 |
| `docs/M3_INDENTED_CODE_EXPORT.md` | 3 |
| `docs/M3_INLINE_MODEL.md` | 2 |
| `docs/M3_INSERT_MENU.md` | 6 |
| `docs/M3_LINE_BREAKS.md` | 1 |
| `docs/M3_LISTS.md` | 2 |
| `docs/M3_LIST_INDENT.md` | 1 |
| `docs/M3_MIXED_BLOCKS.md` | 1 |
| `docs/M3_MIXED_ENTER.md` | 1 |
| `docs/M3_NATIVE_THEMES.md` | 3 |
| `docs/M3_NESTED_LIST_LINKS.md` | 3 |
| `docs/M3_NESTED_ORDERED_LINKS.md` | 3 |
| `docs/M3_NESTED_QUOTES_LINKS.md` | 2 |
| `docs/M3_PDF.md` | 3 |
| `docs/M3_PDF_LINKS.md` | 3 |
| `docs/M3_PRESERVATION_FIXTURES.md` | 3 |
| `docs/M3_REFERENCE_LINKS.md` | 3 |
| `docs/M3_RULES.md` | 12 |
| `docs/M3_STRIKETHROUGH.md` | 4 |
| `docs/M3_TABLES.md` | 6 |
| `docs/M3_TASKS.md` | 7 |
| `docs/M3_TEMPLATES.md` | 3 |
| `docs/M4_APP_MENUS.md` | 3 |
| `docs/M4_KEYBOARD.md` | 1 |
| `docs/M4_MIXED_DOCUMENT.md` | 1 |
| `docs/M4_OUTLINE.md` | 4 |
| `docs/M4_POINTER_SELECTION.md` | 1 |
| `docs/M4_TABLES.md` | 4 |
| `docs/M4_UNSUPPORTED_PRESERVATION.md` | 3 |
| `docs/M5_BETA1_CANDIDATE.md` | 1 |
| `docs/M5_BETA_ENTRY.md` | 3 |
| `docs/M5_BETA_STABLE_PACKAGING.md` | 2 |
| `docs/M5_EXPERIMENTAL_BETA2_LAUNCH.md` | 4 |
| `docs/M5_PRIVATE_INSTALLATION.md` | 3 |
| `docs/M5_PRIVATE_UPDATES.md` | 1 |
| `docs/M5_PUBLIC_BETA2_CANDIDATE.md` | 1 |
| `docs/MARKDOWN_SUPPORT.md` | 2 |
| `docs/PICOMATCH_EXCEPTION.md` | 7 |
| `docs/PRIVATE_PACKAGING.md` | 13 |
| `docs/PUBLICATION_AUDIT.md` | 1 |
| `docs/PUBLIC_BETA_PUBLICATION.md` | 3 |
| `docs/RELEASES.md` | 16 |
| `docs/SHORTCUTS.md` | 3 |
| `docs/SITE.md` | 10 |
| `docs/SPIKE_VISUAL_REVEAL.md` | 3 |
| `docs/WORK_LOG.md` | 53 |
| **Total** | **492** |

## Module and release boundary

The application module is `github.com/olelbis/foldmark-public`; the separate tools/wails module follows that prefix. All nine affected Go source/test files and the Makefile linker assignment use the same path. No dependency versions or sums, bundle identifier, app name, user-data/recovery paths or version counters change. See [next-release source obligations](GPL_DISTRIBUTION.md#next-release-source-identity-after-the-public-module-rename).

Go-install limitation: a remote version query selecting the unchanged beta.2 tag still receives its original module declaration. The current checkout requires the documented frontend build before Go embedding; `go install` does not run Vite. This maintenance fixes module identity for new source commits, not the immutable published tag or a one-command GUI installer.

Existing published beta.2 sources/recipe intentionally retain their original module because they are frozen release artifacts. New source companions need the new module-aware linker invocation, a fresh clean-source revision/archive/receipt and canonical guide; they cannot reuse the old archive/receipt.

## SPDX review

Added the GPL-3.0-only header to tests/test_site_tools.py and all four owned workflow YAML files. All other owned files in the requested extensions already had a header. Brand/generated/third-party files were excluded and unchanged.

## Validation

| Check | Result |
| --- | --- |
| Immediate dependency audit | No known vulnerabilities, no exceptions |
| gofmt | All owned Go files clean |
| go build ./... | Pass |
| go vet ./... | Pass |
| go test ./... | Pass |
| go mod verify (root and tools/wails) | All modules verified |
| Frontend build | Pass, pinned child Node24.19.0 |
| Frontend unit tests | 564 passed; one existing skipped test |
| python3 -m unittest discover -s tests | 42 passed |
| make desktop-private | Pass on Apple Silicon/macOS26.7.3 |
| Native -smoke | Pass in temporary Foundation/HOME profile, real home denied |
| Native identity | New module/linker path; original bundle ID/name/build; precommit dirty source marker |
| Source/packaging | Existing archive/receipt/revision guards pass; next-release helper/material updates listed above |

Native output is a disposable local review build, not a regenerated beta.2 package. Wails build info omits linker/VCS settings; the module is inspected there, while actual build log and binary source marker establish the injected review identity. No downloaded second-Mac, clean release, new coverage or production artifact result is inferred.

Final searches, immutable asset/tag comparison, source-header/history invariants and local diff are recorded in [the work log](WORK_LOG.md#2026-12-07---public-repository-hygiene). No workflow is dispatched/rerun or site deployed. Full diff/check evidence is provided locally before push and PR approval.
