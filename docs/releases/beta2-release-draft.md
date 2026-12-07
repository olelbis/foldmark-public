# Foldmark v0.1.0-beta.2 / build25 — public prerelease draft

**DRAFT — not published; public source revision/assets/checksums are not frozen.** For the release editor: remove this draft banner only after the [publication checklist](../PUBLIC_BETA_PUBLICATION.md) is satisfied and the owner authorizes publication. Do not substitute historical private-candidate hashes below. This file is release copy, not a GitHub Release created by this preparation.

## Write naturally. Keep Markdown.

Foldmark is a local visual Markdown editor for Apple Silicon Macs. Write in Visual mode, switch to Markdown for the source, and keep ordinary local files. Core editing works offline without an account.

This beta brings together Visual editing, local Markdown open/save, external-edit conflict choices, crash-draft recovery, images and existing-cell table editing, Find/Replace, templates/snippets, formatted copying, and HTML/A4 PDF export. It includes the earlier File/Export mouse activation and visible code-selection corrections. Beta.2 uses **GPL-3.0-only code** with separate Foldmark/logo/Kori brand terms and preserved upstream licences; no NDA or expiry applies to GPL-covered software.

## Platform and installation

- Reference platform: **Apple Silicon, macOS 26.7.3**. Intel and older macOS versions are not certified by this release.
- This is a **technical beta requiring local signing of your own copy**. It has no Developer ID publisher identity or Apple notarization. Local signing does not make the download trusted or guarantee Gatekeeper opening.
- Verify the original ZIP checksum first, keep the original archive/manifest, then follow [recipient-local signing and installation](../PUBLIC_BETA_INSTALLATION.md). No paid Apple account/certificate is required for ad-hoc `codesign --sign -`.
- Save/quit and back up your documents/assets and whole user state before replacing only the app. Keep the previous app. One recovery draft is not document version history; arbitrary downgrades are not certified. Use the included UPDATE-RECOVERY.txt.

## Release assets — fill from the final verified record

| Asset | Final identity |
| --- | --- |
| Foldmark-0.1.0-beta.2-build25-arm64.zip | Pending clean public-source build; SHA-256 and bytes pending |
| Matching .zip.sha256 | Pending; must verify that exact ZIP |
| SOURCE-CODE.zip and SOURCE-RECORD.json | Pending; also included in app ZIP, matching the exact final source/36-component inventory |
| Installation guide | PUBLIC_BETA_INSTALLATION.md from the same selected source |
| Source commit / tag | Pending clean public root commit; proposed tag v0.1.0-beta.2 |

The automatically generated GitHub source archives do not replace the complete corresponding-source companion. Preserve the GPL and third-party notices when redistributing. Name/logo/Kori identity follow the separate brand terms; forks must not imply official project origin.

## Known limits and feedback

Use Markdown mode for adding/removing table rows/columns; the Visual cell form edits existing supported one-line cells and column alignment. Keep relative image assets with their Markdown document. Recovery is one unencrypted snapshot and can miss the latest keystrokes; save normal documents and keep backups. Formatted paste was checked in Outlook/Teams; SharePoint is outside scope. VoiceOver, formal contrast/text-scaling review, arbitrary syntax combinations/platforms and the final stable performance benchmark remain open. No stable-readiness claim.

Local candidate evidence includes reproducible packaging, exact-source reconstruction, isolated native smoke and an exact-binary vulnerability scan. The **final public package** must retain its own verification record. Downloaded second-Mac and co-creator/owner acceptance must be recorded or explicitly listed as open under an approved experimental-beta policy; no result is inferred here.

Questions and bug reports: **GitHub Issues on the approved public project only**. Include actual version/build/source, macOS version, precise steps and disposable content. For vulnerabilities use **Security → Report a vulnerability** with private reporting enabled; no public exploit details. No personal email, phone or messaging/contact form is offered. Public repository and download URLs will be filled only after the owner approves and creates the target; no private tracker is offered as public support.
