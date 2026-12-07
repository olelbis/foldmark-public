# Foldmark

**Experimental beta.3 / build 26.** [Release and downloads](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.3) · [website](https://olelbis.github.io/foldmark-public/) · [Issues](https://github.com/olelbis/foldmark-public/issues) · [documentation](docs/README.md). Local signing is required; this is not a stable release.

The packaged source is `6e15424eb1b42d0f7dc0633455e6ad0da337196a`. Later documentation commits do not change the beta.3 binary or its corresponding-source archive.

Write naturally. Keep Markdown.

Foldmark is a local visual Markdown editor for Apple Silicon Macs. Write in Visual mode, switch to Markdown for the source, and keep ordinary files. Core editing works offline without an account.

- Visual formatting, Find/Replace and Undo/Redo.
- Native Markdown open/save, external-edit conflict choices and one crash-recovery draft.
- Local images, existing-cell table editing, templates and snippets.
- Formatted copy and HTML/A4 PDF export.

Reference platform: **Apple Silicon / macOS 26.7.3**. This is an experimental beta. Downloaded second-Mac opening/signing/edit/save/conflict/recovery, owner normal use of this exact candidate and co-creator Markdown-marker/syntax review remain open by explicit owner decision. Stable readiness, broader compatibility, accessibility review and the final stable performance benchmark remain separate. Use disposable files first and keep backups.

## Install and sign your local copy

Read [the installation guide](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/PUBLIC_BETA_INSTALLATION.md). Verify the release ZIP checksum, keep the original archive/source companion, and sign a separate local app copy. No Developer ID publisher identity or Apple notarization is provided. Local ad-hoc signing needs no paid certificate, but does not authenticate the publisher or guarantee Gatekeeper opening. Do not disable system security or strip quarantine.

Save/quit, back up documents/assets and user state, retain the previous app and try disposable files first. The included [update/recovery guide](docs/private-package/UPDATE-RECOVERY.txt) explains the single-draft limit and version-specific rollback evidence; arbitrary downgrades are not certified.

## Source and licences

Original code/documentation is [GPL-3.0-only](LICENSE). You may run, study, modify and redistribute it, including commercially, under that licence. Preserve third-party licences/notices. Foldmark, the logo and Kori follow separate [brand terms](assets/brand/TERMS.md); do not imply that a derivative is an official project release.

The full corresponding-source ZIP and receipt accompany each binary release. GitHub’s automatically generated archives do not include all corresponding third-party sources and do not replace that companion. See [source/build instructions](docs/GPL_DISTRIBUTION.md) and the [support matrix](docs/MARKDOWN_SUPPORT.md). The source companion’s tested reconstruction recipe uses pinned Go/Node/pnpm and does not require the project’s private repository or signing secrets.

## Development

Use Go 1.27.4, Node 24.19.0, pnpm 11.25.0 and Xcode Command Line Tools on the supported Mac. Work in a separate source checkout: native build output is build/bin/Foldmark.app and must not overwrite your working app.

```sh
pnpm --dir frontend audit:dependencies
pnpm --dir frontend install --frozen-lockfile --ignore-scripts
pnpm --dir frontend build
pnpm --dir frontend test
go test ./...
go vet ./...
go mod verify
python3 -m unittest discover -s tests
make desktop-private
```

Build from a checkout using the commands above: Go installation does not run the frontend asset build, and the published beta.2 tag/source archive intentionally keeps its original module identity. The public-module rename applies to new source commits; it does not make the unchanged beta.2 tag (or a version query selecting it) a new-module Go-install target.

The first command is mandatory immediately after creating each topic branch. Run only pertinent existing checks for your change; add a regression for a reproduced defect. Read the source guide and Makefile for native tags, deployment flags and the complete reconstruction recipe. Local results do not imply a CI pass or supported-Mac acceptance of a downloaded release.

## Contribute and contact

In beta.3 and later, choose **Help → Report a Problem** to open the bug report form. Find your version and build in **Foldmark → About Foldmark**.

Use [GitHub Issues](https://github.com/olelbis/foldmark-public/issues) for questions, reproducible bugs and feature proposals. Read [CONTRIBUTING.md](CONTRIBUTING.md) before sending a PR: topic branches, GPL-compatible contributions, relevant local checks and review are required; main is protected with review required for contributors and a permanent PR-only review bypass for owner olelbis. Force pushes/deletion stay blocked for everyone, including the owner. CI is maintainer-controlled; do not dispatch/rerun workflows without approval, incur paid usage or claim checks passed without results.

For vulnerabilities use [Security → Report a vulnerability](https://github.com/olelbis/foldmark-public/security/advisories/new); read [SECURITY.md](SECURITY.md). No public exploit details, personal documents, drafts or credentials. Project contacts use GitHub only: no personal email, phone, messaging account or external contact form.

Co-created by [olelbis](https://github.com/olelbis) and [duckbreast](https://github.com/duckbreast). Public source uses a clean snapshot; private development history, issues, PRs and logs are not included.
