# Contributing

Foldmark's experimental beta source, Issues and PRs live in [foldmark-public](https://github.com/olelbis/foldmark-public). The old development repository is a private historical archive. Keep repository content in English, use disposable examples and discuss substantial changes before implementation.

## Contact and contribution

Use [GitHub Issues](https://github.com/olelbis/foldmark-public/issues) for questions, reproducible bugs and proposals; include version/build/source, macOS version and expected/actual behavior. Remove personal data and credentials. Use [private vulnerability reporting](https://github.com/olelbis/foldmark-public/security/advisories/new) for security reports, never public exploit details. Contact is GitHub only, with no personal email/phone/forms.

Work in a topic branch/fork and open a focused PR. Offer contributions under GPL-3.0-only while preserving upstream notices and the separate brand terms. Run the mandatory branch-opening audit below immediately, then pertinent existing checks. Preserve Markdown bytes, line endings, relative assets, undo/save/recovery behavior. Add a regression for a reproduced defect, not speculative coverage. Update affected docs and record actual results. Product changes follow internal versioning; documentation-only work does not bump the app.

## Protected main and review

Main requires a PR. Contributors need one independent approval, stale approvals dismissed, latest-push approval and resolved conversations. Only owner **olelbis** has a permanent **PR-only review bypass**, explicitly authorized on 7 December 2026. Other administrators are not automatically exempt. This is merge permission, not self-review. Force pushes and deletion stay blocked for everyone; classic protection remains enforced for administrators. Merge commits are allowed. Required CI statuses are selected only after the owner validates actual checks.

The active configuration combines [.github/public-main-review-ruleset.json](.github/public-main-review-ruleset.json) with [.github/public-main-protection.json](.github/public-main-protection.json). Apply/read back the review ruleset before removing any duplicate classic review requirement. Do not silently restore the earlier all-admin-review policy after a merge. Agents still request duckbreast review when possible; the owner controls integration, subject to explicit per-task delegation. Review/CI success never authorizes release or site publication by itself.

Actions uses reviewed standard public hosted runners, full-SHA action references and a read-default token. Approval is required for external-fork workflows; no secrets or write-token privileges are granted to untrusted PRs. No paid overage, larger runners, unapproved dispatch/rerun or automatic publication. Pages deployments require the owner's environment approval. See [current policy](docs/RELEASE_STATUS.md).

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
