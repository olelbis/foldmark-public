# Dependency inventory

The alpha.20 local beta/stable packager adaptation adds no dependency. It uses the Python standard library plus existing macOS codesign, xcrun stapler validation and sandbox-exec for network-denied inspections. No signing/credential/submission tool action or install is added. [Contract and limits](M5_BETA_STABLE_PACKAGING.md).

The alpha.18 private packager adds no Python package or runtime dependency: it uses the Python standard library plus local Git/Go/codesign inspection. Reviewed runtime notice inputs remain tied to the selected binary; the tool checks integrity and declared entry consistency, not legal completeness or a reconstructed dependency closure. [Packaging procedure](PRIVATE_PACKAGING.md).

On 19 November 2026, the official GitHub API confirmed that [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) was withdrawn on 18 November at 15:38:56 UTC. npm latest remains `picomatch` 4.0.7; the advisory lists no patched version. The unchanged pinned graph is Vite 8.3.5 / Vitest 5.0.5 → `picomatch` 4.0.7, directly and through `tinyglobby` 0.2.17 / `fdir` 6.5.0. `pnpm list picomatch --prod --depth Infinity` reports no runtime path. The plain, unfiltered `pnpm --dir frontend audit --audit-level=high` and JSON audit report zero advisories across all severities. The [temporary exception is retired](PICOMATCH_EXCEPTION.md); `audit:dependencies` now invokes the standard audit directly, covering runtime and development dependencies and blocking all high/critical findings. No dependency, integrity hash, license or lockfile update is needed. Withdrawal is not evidence of a patched release or absence of every possible vulnerability.

The November 2026 Echo advisory review updates the Wails development-server module graph to Echo v4.16.5 in both Go modules. See [the advisory review](GO_SECURITY_2026-11.md) for the exact scope and validation.

The M2 shell adds Wails 2.17.0 (MIT). Its runtime and isolated build CLI graphs, licenses, security updates and advisory triage are recorded in [GO_DEPENDENCIES.md](GO_DEPENDENCIES.md), including the [October 2026 `x/net` fix](GO_SECURITY_2026-10.md). The CLI is a development tool and is not shipped in the application. Go **1.27.4** is pinned in both Go modules and CI after the standard-library advisory GO-2026-6859 surfaced on the PR #47 prototype scan; the [official release history](https://go.dev/doc/devel/release) lists the `net/http` security fix. Node **24.19.0** and pnpm **11.25.0** are pinned for the frontend. Lockfile versions and integrity hashes define the entire frontend graph. All entries below are exact pins.

| Dependency/version | Scope | Need and alternatives | Review |
| --- | --- | --- | --- |
| `@codemirror/state` 6.7.6 | Runtime | Transactions, source field and selection | MIT; shared editor core |
| `@codemirror/view` 6.43.15 | Runtime | Accessible editing surface, safe decorations and widgets | MIT; DOM only, no imported HTML rendering |
| `@codemirror/commands` 6.11.1 | Runtime | Undo/redo and standard navigation | MIT; avoids custom history/navigation |
| `@codemirror/language` 6.13.1 | Runtime | Incremental syntax tree and language state | MIT; shared incremental parser infrastructure |
| `@codemirror/lang-markdown` 6.5.2 | Runtime | Markdown syntax, list continuation and parsing | MIT; avoids a second handwritten Markdown parser |
| `typescript` 7.0.2 | Build | Strict static checks | Apache-2.0; no runtime framework |
| `vite` 8.3.5 | Build | TypeScript/CSS asset pipeline | MIT; native Rolldown optional package, explicit build |
| `vitest`, `@vitest/coverage-v8` 5.0.5 | Tests | Behavior tests and V8 coverage | MIT; includes all owned modules |
| `jsdom` 30.1.3 | Tests | Injectable DOM/file-boundary integration | MIT; not a substitute for browser smoke |
| `prosemirror-markdown` 1.13.9 | Research/tests | Compare default rich-text serialization on real fixtures | MIT; not bundled into production |
| `@playwright/test` 1.64.1 | Tests | Real browser/file/download regression tests | Apache-2.0; Chromium downloaded only by explicit test setup |
| `@types/node` 26.6.5 | Build | Node tool/test declarations | MIT; does not ship Node in the app |
| `golang.org/x/vuln/cmd/govulncheck` v1.9.0 | Security tooling | Go reachability and standard-library vulnerability scanning | BSD-3-Clause; executable tooling only, not in app module |

**Alternatives and attack surface:** a textarea would not provide reliable formatted transactions/history; custom contenteditable and parsing would recreate complex state handling. A complete rich-text runtime would add serialization concerns demonstrated by the fixtures. Five related CodeMirror modules provide one editor solution. No UI framework, Go parser, sanitizer, analytics client or runtime network integration is added.

**Transitive review:** pnpm audit covers runtime and development dependencies; the reviewed lock graph reports 22 runtime, 146 development and 47 optional entries (categories overlap), 168 total; 125 packages were installed for this host before inventory generation. See [declared licenses](DEPENDENCY_LICENSES.md). Native platform variants remain in the lockfile. Install uses `--frozen-lockfile --ignore-scripts`; no package lifecycle scripts were run. CI explicitly installs Chromium for test execution. Go vulnerability-tool dependencies are tooling-only and pinned through its version.

**Maintenance:** CodeMirror/ProseMirror upstream development moved from archived GitHub mirrors to [CodeMirror upstream](https://code.haverbeke.berlin/codemirror) and [ProseMirror upstream](https://code.haverbeke.berlin/prosemirror). The archived mirrors alone are not abandonment evidence. Recheck maintenance, licenses and audit results on every update. The runtime has no intended external network requests; scanner/package-manager/browser-install steps need upstream network access during development.

**CI additions:** official `actions/setup-node` (`949feb2413d6458794dcd2491c4babbbce0c15c1`, v7.1.0), `actions/setup-go` (`b7ad1dad31e06c5925ef5d2fc7ad053ef454303e`, v7.0.0), and `actions/upload-artifact` (`cf430e030ddbb5b0abf93d22962f4752f3646cd9`, v7.0.2) are immutable-pinned, build-only dependencies. Credentials are not persisted; workflow permissions are read-only. Pins do not replace upstream/security review. Coverage artifacts are retained seven days in the private repository.

Follow [engineering standards](ENGINEERING.md), [ADR-004](DECISIONS.md#adr-004--source-first-m1-editor) and [M1 evidence](M1.md). Original project code is GPL-3.0-only, integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107); the reviewed MIT/BSD/Apache-2.0 runtime licences are compatible when their notices and applicable source obligations are preserved; upstream packages retain the licenses recorded in the inventories. Recheck the shipped graph and preserve notices for each release.

## Static website tooling

The static site has no runtime JavaScript or third-party Python packages. Its staging/validation/smoke tooling uses the Python standard library. Three official GitHub Actions are proposed for CI/deployment, pinned to commits resolved from their upstream tags:

| Component | Scope | Purpose | Pin |
| --- | --- | --- | --- |
| `actions/checkout` | CI only | Read the reviewed repository; credentials are not persisted | `fbc6f3992d24b796d5a048ff273f7fcc4a7b6c09` (`v5`, Node 24) |
| `actions/upload-pages-artifact` | Deployment only | Package the allowlisted public artifact | `56afc609e74202658d3ffba0e8f6dda462b719fa` (`v3`) |
| `actions/deploy-pages` | Deployment only | Publish through Pages using job-scoped permissions | `d6db90164ac5ed86f2b6aed7e0febac5b3c0c03e` (`v4`) |

These are development/deployment supply-chain dependencies, not shipped app packages. Source pins reduce unexpected upstream changes but are not evidence of a complete vulnerability audit. Re-review changes before updating pins. Site checks have run on GitHub; deployment remains manual and has not published the site.

README badges use static Shields.io images; there are no unverified coverage/security-success badges. The public website itself does not request Shields.io assets.
