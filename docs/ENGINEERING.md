# Engineering standards

**Current public-beta policy, 7 December 2026:** [Current release, download/signing, open checks and owner-only review bypass](RELEASE_STATUS.md). Publication is owner-authorized; the canonical development/feedback repository is foldmark-public and the previous foldmark repository is a private historical archive. Earlier dated plans, build identities, restricted CI links and “private/not published” statements below describe their original evidence, not current availability. No historical test/package result is relabeled.

These standards apply from the first runnable code, including prototypes that may become part of the app. They express the owner's requirements, not a claim that tooling is already installed or enforced.

## Readability and structure

Keep the desktop bridge thin. Separate document/file services, preferences, editor transactions, and presentation concerns. Prefer explicit data flow and small modules to frameworks or abstractions without a present need. Use descriptive names and errors that explain the failed operation while retaining the underlying cause.

Every hand-written function/method and exported type/API needs a concise comment describing its purpose and contract. Include important inputs, side effects, error cases, and invariants where relevant. Inline comments explain non-obvious decisions, boundary cases, and safety-sensitive behavior. Update comments with implementation changes; generated and third-party code do not need manual comment retrofits.

## Dependency policy

Prefer the Go standard library and browser/platform facilities when they adequately solve the problem. Before adding or replacing a dependency, record:

- The concrete capability needed and why existing code or standard facilities are insufficient.
- Whether it is shipped at runtime or used only for development/building.
- Direct and transitive additions, maintenance status, license, and known advisories.
- Relevant permissions, install scripts, native components, and network behavior.
- The version, lockfile change, update strategy, and reasonable alternatives.

Keep one solution per responsibility. Remove unused packages. Pin the toolchain and tooling versions, commit the appropriate lockfiles, and use deterministic installs. Audit both runtime and development dependencies: build tooling can also affect the supply chain. A vetted parser or security library may be safer than a home-grown replacement; fewer dependencies is a means to reduce attack surface, not an absolute count target.

Maintain an inventory in [DEPENDENCIES.md](DEPENDENCIES.md). It records the installed prototype graph, exact direct pins and declared licenses.

## Test and coverage gates

Use behavior-focused tests for document preservation, editor commands, file operations, recovery, and conflicts. Cover failure paths as well as success paths. Avoid tests that merely repeat implementation or exist to inflate a metric.

Initial coverage gates for owned application logic:

| Scope | Go statements | TypeScript lines |
| --- | --- | --- |
| Overall measured application logic | At least 80% | At least 80% |
| Critical document preservation, save/conflict/recovery, and serialization logic | At least 90% | At least 90% where present |

Report the two languages separately rather than combining incompatible metrics. Also publish frontend branch coverage and test error/boundary branches in critical code; a line percentage alone is not evidence of safety. If a scope has no code, report it as not applicable rather than 100%.

Include all owned executable source in the coverage configuration, including files not imported by tests. Generated bindings, dependencies, and build output may be excluded explicitly; document exclusions. Do not exclude difficult owned modules or lower thresholds to make a check pass. Coverage is required but never substitutes for the document-safety acceptance scenarios. Any exception requires owner approval, a reason, and a tracked removal condition.

## Smoke tests

From the first integrated runnable slice, automate the shortest supported end-to-end workflow: launch, create/open a temporary document, edit, save, reopen, verify content, and close. Extend it as formatting and source mode become available. Tests must use disposable fixtures rather than personal files.

A browser-only editor smoke test is useful but does not replace checking the desktop bridge and webview. Run a desktop smoke test on macOS when the shell exists. If platform automation is temporarily unavailable, record a reproducible manual run with the build identifier and platform; the missing automation remains an open task.

Before shipping a binary, also smoke-test the packaged artifact, installation path, and supported OS. Exercise unsaved prompts, external-change conflicts, and recovery as integration/regression checks in addition to the quick smoke path.

## Static checks and vulnerability checks

The first code PR must introduce real commands and CI jobs for the applicable stack. Start with built-in tooling and add narrowly scoped tools only for demonstrated gaps.

| Area | Baseline |
| --- | --- |
| Go formatting and static analysis | `gofmt` consistency, `go vet`, build checks |
| Go tests | Unit/integration tests with coverage; race detection on a supported runner |
| Go dependencies/toolchain | Pinned `govulncheck` scan and module integrity verification |
| Frontend | Strict TypeScript type checking, formatting/lint checks, production build |
| Frontend tests | Unit/integration coverage plus browser/editor smoke tests |
| Dependency security | Audit the selected package manager's locked runtime and development graph |
| Desktop behavior | macOS bridge/webview smoke test; packaged-app smoke test for releases |

Record the exact tool versions, commands, coverage artifacts, results, and scope. Scanner failure, unavailable vulnerability data, or an untested platform must be visible, not treated as a clean scan. Evaluate Go toolchain/standard-library findings as well as third-party packages. See [Go vulnerability management](https://go.dev/doc/security/vuln/) for the official `govulncheck` model.

Triage every reported advisory for applicability. Reachable vulnerabilities, applicable high/critical findings, and unknown applicability in critical document handling block release/merge until fixed or explicitly accepted by the owner with rationale, mitigation, and a review date. Do not blindly apply breaking automatic fixes or silently suppress findings. An automated scan cannot establish that code has no vulnerabilities.

## CI and supply chain

Run relevant build, test/coverage, smoke, static, and vulnerability jobs for application changes and dependency changes. Do not skip relevant checks for a prototype intended for integration. Documentation-only changes require link/content checks; they do not create fictitious application coverage.

Keep CI permissions minimal, pin third-party actions to reviewed commit identifiers, and keep credentials out of source and untrusted pull request execution. Keep runtime dependency additions separate from test tooling in reviews. Branch protection and required checks will be configured once real jobs exist and the repository plan supports them; they do not replace owner approval.

## Workflow execution

Editor and desktop validation run on pull requests that change application, build, test or workflow files. Documentation- and site-only pull requests skip these costly jobs; site checks keep their existing path filters. New commits to one pull request cancel superseded editor and desktop runs. Application checks do not repeat automatically on the merge push to `main`: the reviewed pull request must pass before merge. For an exceptional direct application push to `main`, dispatch both workflows manually and record their results. Site checks still run for matching pull requests and `main` pushes. The editor workflow keeps its existing filename/job identifier for stable references while displaying “Editor checks”. No tests, coverage thresholds or vulnerability gates are removed. Public site deployment remains manual and separately authorized.

## Definition of done for a substantial change

1. A dedicated branch and a written problem/scope exist.
2. The code is readable, structured, and commented; dependency changes are justified.
3. Applicable tests, coverage, smoke, static, and vulnerability checks have results attached.
4. Limitations, security findings, and exceptions are explicit and resolved or approved.
5. Changelog, roadmap, and architecture decisions are updated where relevant.
6. Before merge approval, review and update every affected document in the same PR: README, changelog, roadmap, SECURITY.md, known limitations, guides, architecture decisions, validation evidence and website/Pages copy as applicable. Record in the PR when SECURITY.md or limitations need no change. Check badge values/targets, links, version/build labels, limitations and real screenshots against the final implementation. Visible desktop changes need a current, build-labeled capture; old browser captures and concepts retain explicit labels.
7. The owner is shown the concrete change and asked to approve implementation commit/push/merge operations as needed. After an owner-reported merge, complete the standing documentation/site-source maintenance, validated commit/push and safe merged-branch cleanup in [CONTRIBUTING.md](../CONTRIBUTING.md#owner-controlled-git-workflow), then propose the next task and wait for the owner before starting it.

## Traceability

Use a focused issue when appropriate, a descriptive branch, and a PR with linked evidence. Keep [WORK_LOG.md](WORK_LOG.md) for local or cross-cutting changes that do not yet have a PR, and [DECISIONS.md](DECISIONS.md) for architectural choices. Record what changed and why; do not copy secrets or full noisy command logs into the repository. Preserve validation artifacts in CI once available. Planned work belongs in the roadmap, completed user-facing changes in the changelog.


## Roadmap upkeep and screenshot evidence

Classify each newly discovered requirement or material risk in the roadmap as it emerges: target milestone/backlog slot, priority/rationale, dependencies, and acceptance evidence. An issue or ADR can hold the detail, but the roadmap must point to it. Keep planned scope distinct from completed behavior.

With the first runnable alphas, add 2–3 real application screenshots to the README and identify the version/build and any relevant limitations. Use non-sensitive sample content, capture light/dark modes when available, and store images under `docs/screenshots/` when they actually exist. Refresh screenshots after meaningful UI changes. Existing website illustrations remain labeled concepts; they do not establish working application behavior.
