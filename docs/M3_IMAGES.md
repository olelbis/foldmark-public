# M3 local images

[Mixed long-document evidence, 1 December 2026](M4_MIXED_DOCUMENT.md): isolated alpha.21 session with 1,000 sections, 16 images and 16 tables; two edits survive native save/reopen exactly. This does not extend supported syntax or performance guarantees.

## Behavior and asset policy

The native **Insert → Local image…** command requires a saved Markdown document. A macOS chooser selects an existing PNG, JPEG, GIF or WebP file up to 8 MiB. Foldmark checks the file signature, copies its bytes into `images/` beside the `.md`, gives a colliding name a numeric suffix, and inserts `![label](images/name.ext)` as one undoable Markdown edit. The label comes from selected text or the image filename. The source image is never changed or deleted.

Visual mode shows an inert raster preview. If the referenced file is absent, invalid, over the limit, outside the document folder or reachable only through a symlink, it shows `[Image unavailable: label]`; Markdown mode retains the original source for repair. Existing document-relative raster images can preview without being recopied. Browser preview has no native file access and shows the unavailable placeholder.

Edit an image's alt text or destination in Markdown mode; the Visual preview is read-only.

Keep the Markdown file and its `images/` folder together when moving them. Save As to another filename in the same folder retains references. While the original folder is accessible, Save As to a different folder is refused for local image references, because copying and rewriting arbitrary relative references requires a separate portable-package workflow. Remote images and image examples in code do not trigger this guard. If the original folder disappears, Save As or Save Copy can rescue the exact Markdown to a **new filename** elsewhere; Foldmark warns that relative images may be missing there. A cancelled chooser and a failed copy leave the Markdown buffer unchanged. An imported asset remains on disk if the user later undoes its Markdown reference; automatic asset deletion could remove a file referenced elsewhere.

The native image result contains a relative reference rather than a selected absolute path; Open/Save errors redact selected paths. Resolution checks each path component and opens it through a rooted directory handle. Leading `./` and percent-encoded spaces are accepted, while encoded separators and traversal remain blocked. Only validated raster bytes become `data:image/...` preview URLs. SVG, remote images and path traversal are not loaded by this feature. Merged [PR #48](https://github.com/olelbis/foldmark/pull/48) adapts this native result to the HTML renderer's byte resolver; see [HTML scope and validation](M3_HTML.md).

Alpha.19/build 19, merged in [PR #96](https://github.com/olelbis/foldmark/pull/96), extends this Save As guard to image labels/destinations across soft line breaks, with blank-line/fence separation and unchanged source bytes. [Reproduced regression and checks](M3_DOCUMENT_SAFETY_REVIEW.md#27-november-follow-up-wrapped-image-save-as). The latest clean local evaluation ZIP is now alpha.20 from `ec876c1` and includes this correction; [package identity and isolated smoke](PRIVATE_PACKAGING.md#clean-alpha20-local-preparation). No downloaded second-Mac acceptance or delivery is implied.

## Validation and limits

The [real native Visual capture](screenshots/m3-local-images-visual-2026-11-10.jpg) shows a valid document-relative image and a missing-image placeholder in a disposable file on macOS 26.7.1. It is a local branch build, not a release.

Go tests cover unsaved documents, chooser copies and cancellation, filename collisions, moved folders, missing and unsupported files, oversized files, symlinks and traversal. Frontend tests cover source-preserving Visual preview, missing placeholders, insertion and chooser cancellation. Local checks: 357 frontend tests (97.78% lines), 83 Chromium smoke checks, Go race/vet, 10 site tests, native packaged smoke with a disposable image, and Go/frontend vulnerability audits passed. The native UI also displayed a valid and a missing image; a chooser import produced a relative reference and Undo removed it. The owner accepted the local-copy policy. [PR #45 Editor CI](https://github.com/olelbis/foldmark/actions/runs/42829086993) passed with 89.3% Go statement and 97.78% frontend line coverage; [desktop CI](https://github.com/olelbis/foldmark/actions/runs/42829087098) passed after the image safety tests raised critical Go coverage above its 90% gate. [PR #45](https://github.com/olelbis/foldmark/pull/45) merged after all three checks passed.

The first alpha's sandbox review still needs a separate check of importing into the selected document folder and resolving images after relaunch. Performance with many large images belongs to the stable-release review. Table cells remain read-only and do not render embedded images in this step.
