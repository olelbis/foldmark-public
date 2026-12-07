// SPDX-License-Identifier: GPL-3.0-only
// Package frontend embeds the production editor assets into the local Go host.
package frontend

import "embed"

// Assets holds the reviewed frontend build; run the frontend build before Go builds.
//
//go:embed dist
var Assets embed.FS
