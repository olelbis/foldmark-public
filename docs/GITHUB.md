# GitHub setup

**Current public-beta policy, 7 December 2026:** [Current release, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

## Public repository

Use [foldmark-public](https://github.com/olelbis/foldmark-public) for current development and reporting, [GitHub Releases](RELEASE_STATUS.md) for the current prerelease, and [GitHub Pages](SITE.md) for the site workflow.

## Initial repository

The following setup and planning notes describe the historical private archive and the period before the public launch.

- Working repository name: `foldmark`.
- Visibility: **private permanently under the current owner decision**; the first public alpha needs a separate distribution location.
- Default branch: `main`.
- Description: `A free visual Markdown desktop editor. Write naturally. Keep Markdown.`
- Documentation language: English.
- Project code and original documentation: `GPL-3.0-only` in the migrated tree; earlier MIT grants remain in history. Name and graphics: separate [brand terms](../assets/brand/TERMS.md). See the [publication audit](PUBLICATION_AUDIT.md).

Keep the existing local directory name `mdep`; it does not need to match the repository name.

## Recommended next setup

1. Create issues for the editor feasibility prototype, file lifecycle, and application scaffold using the roadmap's acceptance criteria.
2. Use milestones M1 and M2 before creating a detailed backlog for later work.
3. Add a small set of labels: `bug`, `enhancement`, `documentation`, `research`, and `good first issue` when suitable.
4. Add CI once there are actual application checks to execute.
5. Enable branch protection and required checks once the workflow and repository plan support them.
6. Store signing credentials only in GitHub Actions secrets or an appropriate credential store.

No signing credentials, personal documents, access tokens, or local editor settings belong in this repository.

## Before a public release

Before publishing a binary or site, complete the license and contributor-rights review and remaining publication audit in the [roadmap](../ROADMAP.md). Choose a separate public host for allowlisted site files and verified downloads. Do not expose this application's repository or its Git history as part of that distribution.

Review naming availability, dependency licenses, asset provenance, known limitations, accessibility, installation steps, release notes, signing/notarization, and the project's support expectations. Public distribution requires separate owner approval; the application repository remains private.

## Release convention

Maintain an `Unreleased` changelog section. Create version tags only for runnable application releases. The initial documentation commit is not a `v0.1.0` application release.

## Website and release status

About now has the project description and topics. The homepage remains unset until publication. The website is a local preview using the existing brand palette, and its public launch is deferred until the first working alpha.

Pages configuration for this private repository returned HTTP 422 because the current plan does not support it. No site was enabled or deployed. Select and validate a separate public site/download location before the alpha; a public distribution repository or another host is still undecided. See [SITE.md](SITE.md) and the [release policy](RELEASES.md#macos-development-and-distribution).

Release notes are drafted locally in [alpha-release-draft.md](releases/alpha-release-draft.md). No documentation-only application release or tag is created.
