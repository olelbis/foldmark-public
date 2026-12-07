// SPDX-License-Identifier: GPL-3.0-only
// Package brand embeds the project identity for native application chrome.
package brand

import _ "embed"

// Icon is the original PNG mascot used by the native About panel; the Dock uses the teal variant.
// It is embedded at build time; startup never reads a user-controlled image path.
//
//go:embed app-icon.png
var Icon []byte
