# Contributing

Foldmark is preparing an experimental beta; the selected source repository is [foldmark-public](https://github.com/olelbis/foldmark-public), currently private until owner-approved launch. After launch development and contributions move there; the old foldmark repository remains a private historical archive. Report a bug or propose a change with a concrete writing task, expected behavior and reproducible example. Keep repository content in English and use a focused branch for substantial work.

## Public-beta contact policy

Public-beta preparation uses GitHub only: ordinary Issues for disposable bug reports/questions and private vulnerability reporting for sensitive security reports once enabled. Do not offer personal email, phone, messaging accounts or external forms. The [publication plan](docs/PUBLIC_BETA_PUBLICATION.md) keeps the old history private and records the independent snapshot staged privately in foldmark-public; no public visibility or deployment is activated by these instructions.

## Propose a change or report a bug

For the planned public beta, use the approved public repository’s **Issues** for questions, reproducible bugs and feature proposals. The selected foldmark-public destination exists privately; public access and launch are not yet activated. Search existing issues first. Describe the writing task, expected/actual result, version/build/source and macOS version. Use a minimal disposable Markdown example; keep images relative and remove personal paths, document text and credentials. Discuss larger features before implementation so they fit the roadmap.

Security reports belong in **Security → Report a vulnerability** once private reporting is enabled, never a public issue with exploit details. See [SECURITY.md](SECURITY.md). Project contact is GitHub only; no personal email, phone, messaging account or external form.

## Submit a contribution

1. Work on a topic branch in your own fork/checkout. Keep one coherent problem per PR and preserve other contributors’ work. Do not push directly to upstream main.
2. Offer original contributions under **GPL-3.0-only**, retaining required third-party notices and separate Foldmark/logo/Kori brand terms. Identify any copied/adapted source and its licence. Do not claim rights you cannot grant or put project headers on third-party files.
3. Preserve original Markdown bytes outside the intended edit, including unknown syntax, BOM/line endings, relative assets, undo and save/recovery behavior. Use disposable fixtures. Add a focused regression only for a reproduced defect or changed behavior; reuse existing relevant evidence.
4. Run the required branch-opening dependency audit below, then applicable local checks from README. Keep dependencies minimal. Include exact commands/results and explicitly mark checks not run. The owner explicitly authorized Actions reactivation on the old private development repository on 7 December 2026; the foldmark-public staging repository remains disabled until separately approved CI activation. CI operation remains owner-controlled. Do not dispatch/rerun workflows without that authorization, incur paid usage or describe unavailable CI as passing.
5. Update affected docs, supported limits and release notes in the same PR. Explain the problem, resulting behavior and validation using the PR template. Keep product-version and real screenshot/coverage labels accurate; ordinary documentation work does not bump the app version.
6. Request review, resolve discussion and wait for a maintainer’s merge decision. Review/green checks do not authorize a merge, tag, release, site deployment, paid action or repository-setting change. Agent-authored maintainer PRs request duckbreast; the owner reviews duckbreast’s changes and controls integration.

### Protected main

The public destination must protect main before accepting contributions: PR required; at least one approving review from another reviewer, stale approvals dismissed and the latest push approved by someone other than its pusher; all conversations resolved; administrators included; force pushes and branch deletion blocked. Merge commits remain allowed. Required CI statuses are selected only after the owner validates the actual checks; enabling Actions does not automatically make checks required. Local validation remains mandatory; disabling required CI does not waive review.

The reviewable [.github/public-main-protection.json](.github/public-main-protection.json) records the policy already applied and read back on the private foldmark-public destination: one independent review, latest-push review, stale approval dismissal, resolved conversations, administrators included and force/deletion blocked. It is not a workflow; recheck effective enforcement at public activation. The private development repository is not reconfigured by this change. Verify actual public-repository enforcement before launch; no paid plan or protection bypass is authorized. Maintainers retain only necessary write access and owner-controlled merge policy; branch protection alone does not turn every collaborator into a read-only user.

## Implementation

Preserve original Markdown, including unknown syntax, BOM and line endings. Keep editing available offline and avoid new dependencies without a documented need. Follow the [engineering standards](docs/ENGINEERING.md) for readable, commented code, meaningful tests, coverage, smoke, static and vulnerability checks. Review dependency and license changes in the [inventory](docs/DEPENDENCIES.md). Contributions must be offered under GPL-3.0-only by a contributor entitled to make that grant, under [the licensing policy](LICENSING.md); no proprietary-use permission or copyright assignment is required. Brand graphics and identity follow separate [terms](assets/brand/TERMS.md).

Use disposable Markdown fixtures. Never include personal documents, credentials or sensitive screenshots in issues, commits or tests. Record exact validation and limitations; do not describe skipped checks as passing. See the [README](README.md) for local build/test commands and the [roadmap](ROADMAP.md) for milestone gates.

## Internal versioning

Number each significant application change even while the project remains private and unreleased. Starting with the internal-versioning adoption, use `0.1.0-alpha.1`, then increment the current `alpha.N` or `beta.N` and the positive macOS build counter for each new coherent, significant change approved for integration. Features, material bug fixes, safety/compatibility changes and substantial workflow changes qualify. Routine documentation/site upkeep, intermediate commits and rebuilds of the same change do not need another product-version bump; the Git revision and `-dirty` label still identify their source.

Include the version bump before asking for approval of the significant change, alongside its code, evidence and affected documentation. Keep About, export provenance, frontend package and macOS metadata aligned using the procedure in [RELEASES.md](docs/RELEASES.md#internal-development-versions). If a change grows into another significant scope, reassess its version before approval. Version numbering does not authorize commits, tags, release assets, deployment or publication; the owner-controlled Git workflow below still applies.

## Documentation and review

Every implementation PR must contain all affected documentation before merge: concise README status/setup, measured coverage badges, roadmap, changelog, guides, architecture decisions, validation evidence and website/Pages copy as applicable. Review [SECURITY.md](SECURITY.md) and known limitations for every PR; update them when the supported versions, reporting route, security behavior or user-facing limits change, and record a no-change decision in the PR otherwise. Verify links, values, build labels and limitations against the final change. Visible desktop changes need real, non-sensitive native screenshots labeled with the captured build; old browser images and concept illustrations must remain clearly identified. Do not postpone these corrections to a later PR.

The [PR template](.github/pull_request_template.md) records scope, dependencies, results, documentation and owner approval. The public website remains a separate deployment decision.

## Owner-controlled Git workflow

These approval steps govern maintainer/agent operations in the upstream repository and shared owner workspaces. External contributors may prepare commits in their own forks; that does not authorize protected-upstream changes, CI, merge or publication.

**Get explicit owner confirmation before implementation commits/pushes, merges, release tags and publication.** Present the concrete branch, files, validation and intended operation. Do not enable auto-merge. CI review and merge decisions belong to the owner.

**At the start of every new topic branch**, run `pnpm --dir frontend audit:dependencies` against the locked runtime and development graph and record the date, result and next action in the branch's work log or dependency review. This command runs the plain audit at the high-severity threshold without exceptions. The [picomatch exception was retired](docs/PICOMATCH_EXCEPTION.md) after the official advisory withdrawal and clean unfiltered audit on 19 November 2026. For any future finding, verify the official advisory, published fixes and compatibility with the pinned dependency graph; apply a compatible fix and validate the plain audit before requesting implementation commit/push approval. Do not suppress findings or introduce exceptions without explicit owner approval.

**Standing owner authorization, 2026-11-16:** after each merge reported by the owner, complete this maintenance sequence without asking again:

1. Verify the PR is merged and its commit is on remote `main`; inspect local changes and fast-forward the clean `main` checkout. Preserve unrelated and unmerged work.
2. Review README, roadmap, changelog, SECURITY.md, known limitations, affected guides, website source and screenshot/build labels against the merged result. Read the completed CI reports to update measured coverage badges and evidence links; never invent values or describe missing checks as passing. This does not authorize dispatching, rerunning or managing CI.
3. Make the necessary documentation/site-source corrections, run applicable content/link/site checks, then commit and push those maintenance changes to `main`. This standing authorization covers these maintenance commits and pushes only; if no correction is needed, do not create an empty commit. Editing website source does not authorize public deployment.
4. Verify the topic branch is merged and its worktree is clean, then remove only that merged topic worktree and its local/remote branch. Check for later unmerged branch commits before deleting anything; retain dirty or unrelated worktrees. An already absent remote branch needs no action.
5. Report the result and propose the next focused roadmap task. Wait for the owner's go-ahead before starting that task or preparing its branch.

All other commit/push operations, merges, releases, license changes and publication still require their applicable explicit owner authorization. A green check or a review is not merge approval.
