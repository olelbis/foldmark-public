# Go dependency inventory

**6 December 2026 licensing review:** original project code is GPL-3.0-only, integrated in [PR #107](https://github.com/olelbis/foldmark/pull/107). This inventory retains its historical observation dates and is not relabeled as a new graph measurement. Dependency locks are unchanged; the latest retained 36-group binary/runtime notices were reviewed during [the migration](GPL_MIGRATION.md). Recheck exact component sources/notices for the next GPL package.

November 2026 advisory follow-up: the root and Wails CLI module graphs now select `github.com/labstack/echo/v4` v4.16.5 and `github.com/mattn/go-colorable` v0.1.15. Echo is imported by Wails's development-server source, but not by the packaged production app or the built CLI import closure. The CLI graph also records Echo's two required template modules. See [the Echo advisory review](GO_SECURITY_2026-11.md). The historical inventory below otherwise describes the October snapshot; `go.mod` and `tools/wails/go.mod` remain authoritative for exact selected versions.

Observed on darwin/arm64, 2026-10-24; the `golang.org/x/*` versions below were refreshed on 2026-10-28 after new `x/net/html` advisories. Runtime imports and tooling imports are distinguished below; go.mod/go.sum in each module pin the full selected graph, including platform/test-only modules. Wails is MIT. License labels are checked against each module's included license text; distribution must preserve upstream notices. See [security validation](GO_SECURITY_2026-10.md).

| Module | Version | Scope | License |
| --- | --- | --- | --- |
| `atomicgo.dev/cursor` | v0.2.0 | CLI only | MIT |
| `atomicgo.dev/keyboard` | v0.2.9 | CLI only | MIT |
| `atomicgo.dev/schedule` | v0.1.0 | CLI only | MIT |
| `dario.cat/mergo` | v1.0.0 | CLI only | BSD-3-Clause |
| `github.com/Masterminds/semver` | v1.5.0 | CLI only | MIT |
| `github.com/ProtonMail/go-crypto` | v1.1.6 | CLI only | BSD-3-Clause |
| `github.com/acarl005/stripansi` | v0.0.0-20180116102854-5a71ef0e047d | CLI only | MIT |
| `github.com/alecthomas/chroma/v2` | v2.14.0 | CLI only | MIT |
| `github.com/aymanbagabas/go-osc52/v2` | v2.0.1 | CLI only | MIT |
| `github.com/aymerick/douceur` | v0.2.0 | CLI only | MIT |
| `github.com/charmbracelet/glamour` | v0.8.0 | CLI only | MIT |
| `github.com/charmbracelet/lipgloss` | v0.12.1 | CLI only | MIT |
| `github.com/charmbracelet/x/ansi` | v0.1.4 | CLI only | MIT |
| `github.com/cloudflare/circl` | v1.6.3 | CLI only | BSD-3-Clause |
| `github.com/containerd/console` | v1.0.3 | CLI only | Apache-2.0 |
| `github.com/cyphar/filepath-securejoin` | v0.6.1 | CLI only | BSD-3-Clause |
| `github.com/dlclark/regexp2` | v1.11.0 | CLI only | MIT |
| `github.com/emirpasic/gods` | v1.18.1 | CLI only | BSD-2-Clause |
| `github.com/flytam/filenamify` | v1.2.0 | CLI only | MIT |
| `github.com/fsnotify/fsnotify` | v1.9.0 | CLI only | BSD-3-Clause |
| `github.com/gabriel-vasile/mimetype` | v1.4.16 | App | MIT |
| `github.com/go-git/gcfg` | v1.5.1-0.20230307220236-3a3c6141e376 | CLI only | BSD-3-Clause |
| `github.com/go-git/go-billy/v5` | v5.9.0 | CLI only | Apache-2.0 |
| `github.com/go-git/go-git/v5` | v5.19.2 | CLI only | Apache-2.0 |
| `github.com/golang/groupcache` | v0.0.0-20241129210726-2c02b8208cf8 | CLI only | Apache-2.0 |
| `github.com/google/shlex` | v0.0.0-20191202100458-e7afc7fbc510 | CLI only | Apache-2.0 |
| `github.com/gookit/color` | v1.5.4 | CLI only | MIT |
| `github.com/gorilla/css` | v1.0.1 | CLI only | BSD-3-Clause |
| `github.com/jackmordaunt/icns` | v1.0.0 | CLI only | MIT |
| `github.com/jaypipes/ghw` | v0.21.3 | CLI only | Apache-2.0 |
| `github.com/jaypipes/pcidb` | v1.1.1 | CLI only | Apache-2.0 |
| `github.com/jbenet/go-context` | v0.0.0-20150711004518-d14ea06fba99 | CLI only | MIT |
| `github.com/kevinburke/ssh_config` | v1.2.0 | CLI only | MIT |
| `github.com/klauspost/cpuid/v2` | v2.3.0 | CLI only | MIT |
| `github.com/labstack/gommon` | v0.5.0 | CLI only | MIT |
| `github.com/leaanthony/clir` | v1.3.0 | CLI only | MIT |
| `github.com/leaanthony/debme` | v1.2.1 | CLI only | MIT |
| `github.com/leaanthony/go-ansi-parser` | v1.6.1 | App | MIT |
| `github.com/leaanthony/gosod` | v1.0.4 | CLI only | MIT |
| `github.com/leaanthony/slicer` | v1.6.0 | App + CLI | MIT |
| `github.com/leaanthony/u` | v1.1.1 | App | MIT |
| `github.com/leaanthony/winicon` | v1.0.0 | CLI only | MIT |
| `github.com/lithammer/fuzzysearch` | v1.1.8 | CLI only | MIT |
| `github.com/lucasb-eyer/go-colorful` | v1.2.0 | CLI only | MIT |
| `github.com/mattn/go-colorable` | v0.1.14 | CLI only | MIT |
| `github.com/mattn/go-isatty` | v0.0.22 | CLI only | MIT |
| `github.com/mattn/go-runewidth` | v0.0.16 | CLI only | MIT |
| `github.com/microcosm-cc/bluemonday` | v1.0.27 | CLI only | BSD-3-Clause |
| `github.com/muesli/reflow` | v0.3.0 | CLI only | MIT |
| `github.com/muesli/termenv` | v0.15.3-0.20240618155329-98d742f6907a | CLI only | MIT |
| `github.com/nfnt/resize` | v0.0.0-20180221191011-83c6a9932646 | CLI only | ISC |
| `github.com/pjbgf/sha1cd` | v0.6.0 | CLI only | Apache-2.0 |
| `github.com/pkg/browser` | v0.0.0-20240102092130-5ac0b6a4141c | App + CLI | BSD-2-Clause |
| `github.com/pkg/errors` | v0.9.1 | App + CLI | BSD-2-Clause |
| `github.com/pterm/pterm` | v0.12.80 | CLI only | MIT |
| `github.com/rivo/uniseg` | v0.4.7 | App + CLI | MIT |
| `github.com/sabhiram/go-gitignore` | v0.0.0-20210923224102-525f6e181f06 | CLI only | MIT |
| `github.com/samber/lo` | v1.49.1 | App + CLI | MIT |
| `github.com/sergi/go-diff` | v1.3.2-0.20230802210424-5b0b94c5c0d3 | CLI only | MIT |
| `github.com/skeema/knownhosts` | v1.3.1 | CLI only | Apache-2.0 |
| `github.com/tc-hib/winres` | v0.3.1 | CLI only | ISC |
| `github.com/tidwall/gjson` | v1.14.2 | CLI only | MIT |
| `github.com/tidwall/match` | v1.1.1 | CLI only | MIT |
| `github.com/tidwall/pretty` | v1.2.0 | CLI only | MIT |
| `github.com/tidwall/sjson` | v1.2.5 | CLI only | MIT |
| `github.com/tkrajina/go-reflector` | v0.5.8 | App | Apache-2.0 |
| `github.com/wailsapp/wails/v2` | v2.17.0 | App + CLI | MIT |
| `github.com/wzshiming/ctc` | v1.2.3 | CLI only | MIT |
| `github.com/wzshiming/winseq` | v0.0.0-20200112104235-db357dc107ae | CLI only | MIT |
| `github.com/xanzy/ssh-agent` | v0.3.3 | CLI only | Apache-2.0 |
| `github.com/xo/terminfo` | v0.0.0-20220910002029-abceb7e1c41e | CLI only | MIT |
| `github.com/yuin/goldmark` | v1.7.17 | CLI only | MIT |
| `github.com/yuin/goldmark-emoji` | v1.0.3 | CLI only | MIT |
| `golang.org/x/crypto` | v0.58.0 | CLI only | BSD-3-Clause |
| `golang.org/x/image` | v0.45.0 | CLI only | BSD-3-Clause |
| `golang.org/x/mod` | v0.41.0 | CLI only | BSD-3-Clause |
| `golang.org/x/net` | v0.62.0 | App + CLI | BSD-3-Clause |
| `golang.org/x/sync` | v0.24.0 | CLI only | BSD-3-Clause |
| `golang.org/x/sys` | v0.49.0 | CLI only | BSD-3-Clause |
| `golang.org/x/term` | v0.47.0 | CLI only | BSD-3-Clause |
| `golang.org/x/text` | v0.43.0 | App + CLI | BSD-3-Clause |
| `golang.org/x/tools` | v0.51.0 | CLI only | BSD-3-Clause |
| `gopkg.in/warnings.v0` | v0.1.2 | CLI only | BSD-2-Clause |
| `gopkg.in/yaml.v3` | v3.0.1 | CLI only | MIT |
| `howett.net/plist` | v1.0.2-0.20250314012144-ee69052608d9 | CLI only | BSD-3-Clause |

Observed import closure: **12 external modules in the native app**, **81 in the CLI binary**. The full module graph is larger; it is not the shipped runtime inventory. No additional frontend package was added.

## Security patch rationale

Wails v2.17.0 defaults required updates to x/net, x/text and x/crypto. The app selects x/net v0.60.0, x/text v0.42.0, x/crypto v0.57.0 and compatible x/sys. The CLI module also selects goldmark v1.7.17, x/image v0.45.0 and compatible x/mod/x/tools. See the exact selected versions in tools/wails/go.mod. The CLI is built from this module, not with an unpatched global `go install ...@version`.

Final source scanning reports no app vulnerabilities. The patched CLI has no vulnerable imported packages or symbols. Module-only GO-2026-5932 refers to the unmaintained `golang.org/x/crypto/openpgp` packages; neither the app nor CLI imports them. It remains visible in verbose scan output, with no suppression or exception to a reachable finding. Upstream advisory: https://pkg.go.dev/vuln/GO-2026-5932.

The CLI has a much wider graph than the native runtime (template generation, icons, Git and terminal tooling). It is isolated in tools/wails and does not ship in Foldmark.app. No arbitrary external template is used. Build output, native CLI binaries and generated JavaScript bindings are ignored; the icon/plist build inputs remain tracked.
