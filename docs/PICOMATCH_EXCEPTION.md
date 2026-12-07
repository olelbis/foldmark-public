# Retired picomatch audit exception

**Retired on 19 November 2026.** The official [GitHub advisory](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) and [API record](https://api.github.com/advisories/GHSA-fc5q-39xc-vjpf) confirm `withdrawn_at: 2026-11-18T15:38:56Z` (updated at 15:38:58 UTC). The record still lists no patched version. npm's latest published `picomatch` remains 4.0.7. This is an advisory withdrawal, not a package fix; no inference is made about the withdrawal rationale.

## Current gate and dependency graph

- `pnpm --dir frontend audit --audit-level=high` passed without an exception on 19 November; the unfiltered JSON report contained no advisories and zero info/low/moderate/high/critical findings (168 total dependency entries).
- `pnpm --dir frontend audit:dependencies` now runs `pnpm audit --audit-level=high` directly. CI already calls this command; all high/critical findings remain blocking and scanner/network failures remain failures. No ignore setting or severity threshold was added or relaxed.
- Removed the temporary exception script and its six exception-specific tests, including the special clean-registry path and latest-version watch. Ordinary advisory review and dependency maintenance continue under [CONTRIBUTING.md](../CONTRIBUTING.md#owner-controlled-git-workflow).
- Vite 8.3.5 and Vitest 5.0.5 still use `picomatch` 4.0.7 directly and through `tinyglobby` 0.2.17 / `fdir` 6.5.0; coverage tooling shares that graph. The production-only dependency listing has no `picomatch` path. It is development/test tooling, absent from the packaged editor runtime.
- No compatible patch upgrade is proposed: npm latest is already locked. Package versions, lockfile, integrity hashes and licenses are unchanged.

## Historical approval and evidence

The owner approved the temporary exception on 18 November 2026 for exactly GHSA-fc5q-39xc-vjpf in development-only `picomatch` 4.0.7, while no patched release was available. The guard inspected unfiltered audit JSON and allowed only the reviewed finding, rejecting unrelated high/critical findings, runtime paths, changed advisory data, new package releases and registry failures.

[PR #71](https://github.com/olelbis/foldmark/pull/71) introduced the exception; its [editor CI](https://github.com/olelbis/foldmark/actions/runs/44329352323) passed and printed it explicitly. [PR #72](https://github.com/olelbis/foldmark/pull/72) allowed the exact clean-registry result while retaining the release watch; its [editor CI](https://github.com/olelbis/foldmark/actions/runs/44379177918) passed. Those are historical results. [PR #73 editor CI](https://github.com/olelbis/foldmark/actions/runs/44545433418) and [macOS CI](https://github.com/olelbis/foldmark/actions/runs/44545433580) passed for the retirement commit `5b08b86`; the editor job ran the plain audit and reported no known vulnerabilities.

The original compatible-patch removal condition is superseded by the verified official withdrawal and clean plain audit. Local validation and limits are recorded in the [work log](WORK_LOG.md). The owner authorized implementation commit, push and PR, then merged [PR #73](https://github.com/olelbis/foldmark/pull/73) as `417c9d9`. CI and merge were owner-controlled.
