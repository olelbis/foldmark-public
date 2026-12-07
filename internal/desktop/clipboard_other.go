//go:build !darwin

// SPDX-License-Identifier: GPL-3.0-only
package desktop

import "fmt"

func writeFormattedPasteboard(_, _ string) error {
	return fmt.Errorf("formatted clipboard is available only on macOS")
}

func writePlainPasteboard(_ string) error {
	return fmt.Errorf("plain code copy is available only in the macOS app")
}
