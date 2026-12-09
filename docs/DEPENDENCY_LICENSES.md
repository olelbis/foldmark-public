# Installed dependency license inventory

**6 December 2026 licensing review:** original project code is GPL-3.0-only, integrated in PR #107 (private archive). This inventory retains its historical observation dates and is not relabeled as a new graph measurement. Dependency locks are unchanged; the latest retained 36-group binary/runtime notices were reviewed during [the migration](GPL_MIGRATION.md). Recheck exact component sources/notices for the next GPL package.

## M5 review of published beta.3 materials

On 9 December 2026, checked [beta.3 / build 26](https://github.com/olelbis/foldmark-public/releases/tag/v0.1.0-beta.3), from tagged source `6e15424eb1b42d0f7dc0633455e6ad0da337196a`. Both archive sizes and SHA-256 values matched the published assets. The source ZIP and receipt inside the app ZIP matched the separately published companions. The existing packager verified the manifest, exact project tree, legal copies, source receipt and recovery guide.

| Material | Observed result |
| --- | --- |
| First-party terms | The GPL text, brand terms and source instructions match the tagged project files. All four in-app legal files match their copies at the ZIP root, including the third-party notices. The app package has no proprietary agreement or NDA in its delivery materials. |
| Go | All 12 production modules and their checksums match the actual executable's Go build information and tagged `go.sum`. After `go mod verify`, all 2,548 archived module files matched the corresponding local module ZIP entries. The legacy `pkg/errors` descriptor matches the cache and is supplied by the reconstruction recipe. Go 1.27.4 runtime version and notice files match the installed pinned toolchain. |
| Frontend | The 22 production entries match the transitive production graph in the tagged pnpm lockfile. The additional Vite 8.3.5 helper is recorded separately, with its source and notices. All 23 frontend published-code groups match the lockfile integrity metadata and the installed copies byte for byte. Each also includes recorded upstream provenance and unbundled source. |
| Notices and source groups | The inventory and source receipt match one-to-one across 36 groups: 12 Go modules, the Go runtime, 22 frontend production dependencies and the Vite helper. All 39 notice texts match the corresponding source-group files after trimming surrounding whitespace. The archive has 380 project files and 18,173 third-party files. |
| Foldmark, logos and Kori | Archived artwork, the origin/prompt record and brand terms match the tag and current tree. The transparent About icon is embedded in the binary and matches the frontend copy. The Dock master matches the Wails input. The two bundled ICNS resources are byte-identical; the decoded 1024-pixel icon matches the appearance of the archived master at that size. The bundle records the expected Foldmark name and icon. |

The inner GPL package README directs beta users to `project/docs/PUBLIC_BETA_INSTALLATION.md` in the source companion. In beta.3 that document still describes beta.2, including its checksum and build. The separate [published beta.3 guide](https://github.com/olelbis/foldmark-public/releases/download/v0.1.0-beta.3/PUBLIC_BETA_INSTALLATION.md) has the correct identity and hashes. Use that guide for beta.3. For the next package, verify each guide referenced from the ZIP against its version, signing policy and published checksum. Stable installation instructions should describe the Developer ID/notarized route and cover app-only update and recovery. Preserve the existing release assets.

The beta.3 runtime dependency pins and tracked brand inputs still match the reviewed `main`. Recheck the selected stable artifact and source companion before publication. This review traces the supplied artwork and recorded origins. Foldmark name clearance and enforceability of branding rights remain open under the [brand terms](../assets/brand/TERMS.md#provenance-and-limits).

## Historical installed graph inventory

Generated from `pnpm --dir frontend licenses list --json`, 2026-10-24. This lists the installed host graph; platform-optional packages for other systems remain pinned in the lockfile. Package metadata is evidence for review, not a replacement for preserving upstream notices when distributing.

| Package | Version | Declared license |
| --- | --- | --- |
| `@playwright/test` | 1.64.1 | Apache-2.0 |
| `@typescript/typescript-darwin-arm64` | 7.0.2 | Apache-2.0 |
| `detect-libc` | 2.1.2 | Apache-2.0 |
| `expect-type` | 1.4.0 | Apache-2.0 |
| `playwright` | 1.64.1 | Apache-2.0 |
| `playwright-core` | 1.64.1 | Apache-2.0 |
| `typescript` | 7.0.2 | Apache-2.0 |
| `xml-name-validator` | 5.0.0 | Apache-2.0 |
| `entities` | 4.5.0, 8.1.0 | BSD-2-Clause |
| `webidl-conversions` | 8.0.1 | BSD-2-Clause |
| `source-map-js` | 1.2.2 | BSD-3-Clause |
| `tough-cookie` | 6.0.2 | BSD-3-Clause |
| `lru-cache` | 11.5.3 | BlueOak-1.0.0 |
| `mdn-data` | 2.27.1 | CC0-1.0 |
| `picocolors` | 1.1.1 | ISC |
| `saxes` | 6.0.0 | ISC |
| `@asamuzakjp/css-color` | 7.1.7 | MIT |
| `@asamuzakjp/dom-selector` | 10.0.4 | MIT |
| `@babel/helper-string-parser` | 7.29.7 | MIT |
| `@babel/helper-validator-identifier` | 7.29.7 | MIT |
| `@babel/parser` | 7.29.9 | MIT |
| `@babel/types` | 7.29.8 | MIT |
| `@bcoe/v8-coverage` | 1.0.2 | MIT |
| `@bramus/specificity` | 2.4.3 | MIT |
| `@codemirror/autocomplete` | 6.20.4 | MIT |
| `@codemirror/commands` | 6.11.1 | MIT |
| `@codemirror/lang-css` | 6.3.1 | MIT |
| `@codemirror/lang-html` | 6.4.12 | MIT |
| `@codemirror/lang-javascript` | 6.2.5 | MIT |
| `@codemirror/lang-markdown` | 6.5.2 | MIT |
| `@codemirror/language` | 6.13.1 | MIT |
| `@codemirror/lint` | 6.9.7 | MIT |
| `@codemirror/state` | 6.7.6 | MIT |
| `@codemirror/streamparser` | 6.0.0 | MIT |
| `@codemirror/view` | 6.43.15 | MIT |
| `@csstools/css-calc` | 3.4.3 | MIT |
| `@csstools/css-color-parser` | 4.2.6 | MIT |
| `@csstools/css-parser-algorithms` | 4.0.2 | MIT |
| `@csstools/css-tokenizer` | 4.0.2 | MIT |
| `@exodus/bytes` | 1.16.0 | MIT |
| `@jridgewell/resolve-uri` | 3.1.2 | MIT |
| `@jridgewell/sourcemap-codec` | 1.6.0 | MIT |
| `@jridgewell/trace-mapping` | 0.3.31 | MIT |
| `@lezer/common` | 1.5.4 | MIT |
| `@lezer/css` | 1.3.9 | MIT |
| `@lezer/highlight` | 1.2.5 | MIT |
| `@lezer/html` | 1.3.13 | MIT |
| `@lezer/javascript` | 1.5.6 | MIT |
| `@lezer/lr` | 1.4.11 | MIT |
| `@lezer/markdown` | 1.8.1 | MIT |
| `@marijn/find-cluster-break` | 1.0.4 | MIT |
| `@oxc-project/types` | 0.155.0 | MIT |
| `@rolldown/binding-darwin-arm64` | 1.2.15 | MIT |
| `@rolldown/pluginutils` | 1.0.1 | MIT |
| `@types/chai` | 5.2.3 | MIT |
| `@types/deep-eql` | 4.0.2 | MIT |
| `@types/estree` | 1.0.9 | MIT |
| `@types/linkify-it` | 5.0.0 | MIT |
| `@types/markdown-it` | 14.2.0 | MIT |
| `@types/mdurl` | 2.0.0 | MIT |
| `@types/node` | 26.6.5 | MIT |
| `@vitest/coverage-v8` | 5.0.5 | MIT |
| `@vitest/istanbul-lib-coverage` | 1.0.2 | MIT |
| `@vitest/istanbul-lib-report` | 1.0.2 | MIT |
| `@vitest/mocker` | 5.0.5 | MIT |
| `@vitest/spy` | 5.0.5 | MIT |
| `assertion-error` | 2.0.1 | MIT |
| `ast-v8-to-istanbul` | 1.0.7 | MIT |
| `bidi-js` | 1.1.0 | MIT |
| `chai` | 6.3.0 | MIT |
| `crelt` | 1.0.7 | MIT |
| `css-tree` | 3.2.1 | MIT |
| `data-urls` | 8.0.0 | MIT |
| `decimal.js` | 10.6.0 | MIT |
| `es-module-lexer` | 2.3.2 | MIT |
| `estree-walker` | 3.0.3 | MIT |
| `fdir` | 6.5.0 | MIT |
| `fsevents` | 2.3.3 | MIT |
| `html-encoding-sniffer` | 7.0.0 | MIT |
| `is-potential-custom-element-name` | 1.0.1 | MIT |
| `js-tokens` | 10.0.0 | MIT |
| `jsdom` | 30.1.3 | MIT |
| `linkify-it` | 5.0.2 | MIT |
| `magic-string` | 1.4.3 | MIT |
| `magicast` | 0.5.5 | MIT |
| `markdown-it` | 14.3.3 | MIT |
| `mdurl` | 2.1.0 | MIT |
| `nanoid` | 3.3.20 | MIT |
| `obug` | 3.0.0 | MIT |
| `orderedmap` | 2.1.1 | MIT |
| `parse5` | 8.0.1 | MIT |
| `picomatch` | 4.0.7 | MIT |
| `postcss` | 8.5.31 | MIT |
| `prosemirror-markdown` | 1.13.9 | MIT |
| `prosemirror-model` | 1.25.12 | MIT |
| `punycode` | 2.3.1 | MIT |
| `punycode.js` | 2.3.1 | MIT |
| `require-from-string` | 2.0.2 | MIT |
| `rolldown` | 1.2.15 | MIT |
| `std-env` | 4.3.0 | MIT |
| `style-mod` | 4.1.4 | MIT |
| `tinybench` | 6.2.2 | MIT |
| `tinyexec` | 1.3.1 | MIT |
| `tinyglobby` | 0.2.17 | MIT |
| `tinyrainbow` | 3.2.0 | MIT |
| `tldts` | 7.4.19 | MIT |
| `tldts-core` | 7.4.19 | MIT |
| `tr46` | 7.0.0 | MIT |
| `uc.micro` | 2.1.0 | MIT |
| `undici` | 8.12.3 | MIT |
| `undici-types` | 8.9.0 | MIT |
| `vite` | 8.3.5 | MIT |
| `vitest` | 5.0.5 | MIT |
| `w3c-keyname` | 2.2.8 | MIT |
| `w3c-xmlserializer` | 6.0.0 | MIT |
| `whatwg-mimetype` | 5.0.0 | MIT |
| `whatwg-url` | 17.3.0 | MIT |
| `why-is-node-running` | 3.2.1 | MIT |
| `xmlchars` | 2.2.0 | MIT |
| `@csstools/color-helpers` | 6.1.2 | MIT-0 |
| `@csstools/css-syntax-patches-for-csstree` | 1.1.15 | MIT-0 |
| `lightningcss` | 1.33.0 | MPL-2.0 |
| `lightningcss-darwin-arm64` | 1.33.0 | MPL-2.0 |
| `argparse` | 2.0.1 | Python-2.0 |
