# Experimental beta.2 launch decision and handoff

**Current public-beta policy, 7 December 2026:** [beta.2/build25, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

**7 December 2026 — materials only; no publication authorization.** The owner explicitly approves beta.2/build25 as an experimental beta with the checks below still open. Commit, push, PR, public visibility, release/tag/assets and Pages each retain their required owner authorization. No workflow is dispatched by this preparation.

**Integrated:** [PR #111](https://github.com/olelbis/foldmark/pull/111) merged on 7 December 2026 as `15fad9243b9e1acaee0009a5ae990af2c7f2bc0d`, containing head `bca501b` with identical file tree. Final launch texts and the Linux/macOS test-navigation correction are integrated in the private development repository; the independent destination still has the original frozen root and awaits a separately authorized documentation/test PR. No public visibility, release or site publication.

## Narrow experimental exception

Downloaded second-Mac opening/quarantine/local signing/edit/save/reopen/conflict/recovery, owner normal-use acceptance of the exact candidate and co-creator Markdown-marker/syntax review are openly deferred for beta.2. Do not mark any of them passed or close their evidence records. Existing source/code rights and GPL/brand boundaries, no known reproduced data-loss blocker, package integrity and security reporting remain required. Stable acceptance and final performance benchmark are not waived.

## Exact launch targets and immutable package

- Source/development: https://github.com/olelbis/foldmark-public
- Issues: https://github.com/olelbis/foldmark-public/issues
- Private security form after enabling: https://github.com/olelbis/foldmark-public/security/advisories/new
- Prerelease: https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.2
- Site: https://olelbis.github.io/foldmark-public/

The repository exists privately; release/tag/downloads/Pages do not exist yet. Staged links identify the agreed destinations; HTTP public availability is checked only after authorized activation. GitHub-only contact, no personal address/form.

[Exact source and hashes](M5_PUBLIC_BETA2_CANDIDATE.md): retain f86ce951f5242c1f84a746357cb49710655e6e50 and the existing app/source archives byte for byte. Proposed tag v0.1.0-beta.2 must point to that packaged commit, not a later documentation commit. No product-version bump or rebuild for these launch texts. Source archive preserves its dated preparation text; current release notes and installation sidecar explain the later experimental decision. No rewriting the signed app or nested sources to refresh prose.

[Release copy](releases/beta2-release-draft.md), [public root README template](publication/README-public.md) and [installation sidecar](PUBLIC_BETA_INSTALLATION.md) use the actual identity. Final site copy is in site/index.html with a truthful not-published banner; remove that banner only as part of the approved launch. Historical captures keep their original build labels. Local launch overlays are separate from the frozen source and are not automatically uploaded. Regenerate the release-asset index for the approved sidecars at launch; preserve the old local index as the original verification record.

## Private destination settings verified during preparation

Main protection is applied: one independent PR review, dismiss stale approvals, latest-push approval, conversation resolution, administrators included, no force/deletion. No required CI status until owner validates actual checks. Actions is disabled, token read-only, PR approval disabled, deployment workflow additionally disabled_manually. Issues on; wiki/projects/Discussions/auto-merge off. Duckbreast Write invitation was sent; acceptance must be confirmed before review of protected-main changes.

GitHub rejects private vulnerability reporting and external-fork approval while private. Required deployment reviewers are unavailable on the current private plan; the empty environment left by the failed configuration was removed. Selected-actions policy cannot be set while Actions is disabled; SHA enforcement was not retained despite an API success response. Do not describe those settings as applied, purchase a plan or briefly enable Actions to bypass these limits.

## Owner-controlled activation sequence

1. Review local changes, authorize commit/push/PR and obtain review; no imported private Git history in the independent destination. Apply only the reviewed documentation/site overlay via its own protected-main process, preserving the packaged source commit and tag binding. An old-private-repo merge is not a source-history merge into foldmark-public.
2. Obtain explicit owner authorization for public visibility. Recheck main protection immediately after visibility changes. Enable/read back private vulnerability reporting before downloads; configure external-contributor approval before workflows can run on those contributions.
3. Keep Actions off unless explicitly authorized. At CI activation set/read back official-action allowlist/full SHA policy and reviewed fork permissions. Use only reviewed standard hosted runners and check artifact/cache costs; no paid overage. No implicit dispatch/rerun or deploy. Keep site-deploy disabled until its separate publication authorization. Required CI statuses are a later owner selection based on actual validated checks.
4. Obtain explicit release approval for tag v0.1.0-beta.2 at f86ce951f524 and the exact allowlisted assets. Publish as a prerelease, never latest stable. Check actual downloaded app/source/receipt/checksum bytes. This download-integrity check does not imply second-Mac acceptance. Publish final notes with the experimental/open-check statement intact.
5. Before separately approved Pages activation, configure/read back a github-pages environment with owner review, protected-main deployment and no admin bypass; choose a single Pages source. Recommended: existing reviewed manual Actions workflow after approval, because it enforces that environment. If branch-source Pages is chosen instead, verify that it does not bypass the intended owner deployment control; .nojekyll is not an approval gate. Validate only the allowlisted static output, real release links and GitHub-only contacts, remove staging labels when true, then deploy once authorized.
6. After launch use foldmark-public for development, Issues and PRs. Retain foldmark privately as historical archive; do not mirror private history/discussions. Review/migrate only necessary open tasks and retarget the local development checkout under explicit authorization. Do not archive the old repository before the cutover is verified. Preserve unrelated worktrees and the owner's app/data.

## Validation and scope

Reuse package/native/reconstruction/vulnerability evidence at its recorded scope. Only relevant link, staging/site, privacy and sidecar hash checks are needed here. No new application test campaign, coverage, benchmark, downloaded second-Mac claim or release execution.

## CI evidence for PR 111

These runs validate reviewed head bca501b, whose file tree matches merge15fad92; they are not new acceptance of the unchanged packaged source f86ce951f524 or of downloaded/quarantined bytes.

| Scope | Measured result | Evidence |
| --- | --- | --- |
| Editor browser smoke on hosted Linux | All179 pass, including both code-selection theme cases; frontend build/static/audit, Go/race/static/integrity and govulncheck pass | [Editor run](https://github.com/olelbis/foldmark/actions/runs/47858825449) |
| Frontend V8 coverage | Lines3054/3119=97.91%; statements3729/3957=94.23%; functions472/499=94.58%; branches2965/3351=88.48% | Same editor run, prototype-checks coverage-summary.json |
| Hosted native Go coverage | All owned statements1086/1279=84.91%; critical appserver/desktop/documents/recovery1067/1179=90.50% | [Native run](https://github.com/olelbis/foldmark/actions/runs/47858825528), desktop-shell-evidence coverage profile |
| Hosted native build/smoke | Production bundle build, native webview/disposable file smoke and application/tool vulnerability scans pass | Same native run; hosted macos-26 is not a second-Mac download test |
| Site/tool checks on merge | All42 tests; site-tool executable lines97.3%; allowlisted build/HTTP smoke pass | [Merge-site run](https://github.com/olelbis/foldmark/actions/runs/47860746989) |

Editor Go coverage has a different scope:1086/1197=90.73% overall and279/296=94.26% for its appserver/documents/recovery critical subset; it does not include native desktop in that subset. README uses the native critical90.50% and frontend line97.91% measures with explicit CI/build scope. No test exclusion or coverage threshold was changed. Raw downloaded profiles/logs remain local evidence, not release assets. No workflow was dispatched/rerun by post-merge maintenance.
