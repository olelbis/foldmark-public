# October 2026 Go dependency advisories

## Finding and scope

The M3 parser PR #18 hit two reachable `govulncheck` findings in the existing macOS build gate: [GO-2026-6866](https://pkg.go.dev/vuln/GO-2026-6866) in `golang.org/x/net/html.Render` and [GO-2026-6860](https://pkg.go.dev/vuln/GO-2026-6860) in `golang.org/x/net/html.Parse`. Both advisories were published on 2026-10-27, after the previously green `main` CI on 2026-10-26. The parser change did not add the vulnerable dependency; both `main` Go modules pinned `x/net` v0.60.0. The Go vulnerability database identifies v0.62.0 as the fixed version.

This focused branch, `fix/go-net-2026-advisories`, upgrades `x/net` in the application and isolated Wails CLI modules. Go's minimal version selection also upgrades related `x/crypto`, `x/sys`, `x/text`, `x/sync`, `x/term` and `x/tools` versions as recorded in the [inventory](GO_DEPENDENCIES.md). `go.mod` and `go.sum` remain separate for the two modules. No application source, frontend package, license, site copy or asset changes.

The M2 alpha candidate in [issue #12](https://github.com/olelbis/foldmark/issues/12) must be built from a revision containing this fix. If duckbreast has already started a candidate branch, its dependency graph and package need revalidation after integration. The M3 parser PR is independent of the code change here, but its macOS CI needs a new run against the fixed dependency graph after this update is integrated.

## Validation

Local macOS 26.7.1 Apple Silicon, 2026-10-28, before commit:

- Application: `govulncheck -tags 'desktop,production' ./...` reported no vulnerabilities.
- Rebuilt the pinned Wails CLI from `tools/wails`; `govulncheck -mode binary build/bin/wails` reported zero reachable or imported-package vulnerabilities. Verbose output reports GO-2026-5932 for the unmaintained `x/crypto/openpgp` package only at module level; this CLI build does not import or call it, and the advisory has no fixed version.
- `go test ./...` and `go test -race -tags 'desktop production' -coverprofile=/private/tmp/foldmark-go-net-desktop-coverage.out ./...` passed. Go statement coverage remains 86.4% overall; critical package coverage is 93.7% in the desktop run.
- `go vet -tags 'desktop production' ./...` passed with one upstream Wails deprecation warning from the macOS SDK.
- `go mod verify` and `go -C tools/wails mod verify` both passed. `go mod tidy` removed stale checksums for superseded versions.

Both [PR #19 CI checks](https://github.com/olelbis/foldmark/pull/19) passed on 2026-10-28. The [macOS job](https://github.com/olelbis/foldmark/actions/runs/40685978408) rebuilt and smoke-tested the packaged app, reported no vulnerabilities for the application or Wails CLI, and measured 86.4% Go statement coverage. PR #19 merged into `main` as `518851b`; integration into duckbreast's alpha candidate remains open. The local app bundle was not overwritten while the owner was trying the M3 parser build. This is not a release or publication approval.
