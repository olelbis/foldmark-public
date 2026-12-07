// SPDX-License-Identifier: GPL-3.0-only
package desktop

// Version identifies the current internal development iteration; it does not imply publication.
const Version = "v0.1.0-beta.3"

// BuildNumber increases with each approved numbered build and matches CFBundleVersion.
const BuildNumber = "26"

// buildRevision is replaced by Makefile's Wails build with a Git identifier.
var buildRevision = "local"

// versionLabel identifies the candidate build without claiming that it is published.
func versionLabel() string {
	return Version + "\nBuild " + BuildNumber + " (" + buildRevision + ")"
}
