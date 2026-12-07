## Problem and resulting behavior

Link the issue or work-log entry. State the scope and concrete before/after behavior.

## Design and dependency review

Explain important choices, boundaries, and comments. List direct/transitive dependency changes, alternatives, licenses, and security impact; update the inventory/decision record when needed.

## Validation evidence

List exact commands, environment/build, and actual results. Mark unavailable or inapplicable checks explicitly.

- Unit/integration tests and regression scenarios:
- Coverage by language and critical scope (report/exclusions):
- Smoke test, including desktop/package scope where applicable:
- Formatting, static analysis, type checks, and build:
- Vulnerability scans, findings, and approved exceptions:
- Markdown preservation, undo, recovery, and save conflicts when affected:

For a significant application change, record its internal version/build bump (or explain why the existing numbered scope still applies) under [the versioning rule](../CONTRIBUTING.md#internal-versioning). Ordinary documentation upkeep does not require a product-version bump.

## Documentation and presentation before merge

- [ ] README status, setup and the small badge set match this change; badge targets work. Coverage badges reflect this PR’s passing Go/frontend reports and name their measured scope/build.
- [ ] Website/Pages source describes the same implemented scope and limitations, with the established brand palette. Public deployment remains a separate decision.
- [ ] Real application screenshots affected by visible changes are captured, dated/build-labeled and updated in README; any website screenshot uses the same verified capture. Older browser images and concepts are clearly labeled.
- [ ] All affected documentation (roadmap, changelog, guides, decisions and detailed evidence) is current; links work and no pending CI result is described as passed.
- [ ] `SECURITY.md` and known limitations were reviewed for this PR; update any affected text here and explain when neither needs a change.

## Traceability and limitations

Link relevant roadmap, changelog, and decision updates. Describe remaining risks and user impact.

## Owner approval

Record the specific commit, push, and merge operations authorized by the owner. Passing checks or approving the design does not authorize these operations by itself.
