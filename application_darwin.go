//go:build desktop || bindings

// SPDX-License-Identifier: GPL-3.0-only
package main

/*
#cgo LDFLAGS: -framework AppKit
void foldmarkApplicationAction(int action);
*/
import "C"

// applicationAction sends only fixed public AppKit application commands on the main queue.
func applicationAction(action string) {
	switch action {
	case "hide":
		C.foldmarkApplicationAction(0)
	case "hide-others":
		C.foldmarkApplicationAction(1)
	case "show-all":
		C.foldmarkApplicationAction(2)
	}
}
