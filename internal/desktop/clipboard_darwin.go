//go:build darwin

// SPDX-License-Identifier: GPL-3.0-only
package desktop

/*
#cgo LDFLAGS: -framework AppKit
#include <stdlib.h>
int foldmarkWriteFormattedPasteboard(const char *html, const char *plain);
int foldmarkWritePlainPasteboard(const char *plain);
*/
import "C"

import (
	"fmt"
	"unsafe"
)

// Keep the native pasteboard operation synchronous and independent of webview activation.
func writeFormattedPasteboard(html, plain string) error {
	rich := C.CString(html)
	fallback := C.CString(plain)
	defer C.free(unsafe.Pointer(rich))
	defer C.free(unsafe.Pointer(fallback))
	if C.foldmarkWriteFormattedPasteboard(rich, fallback) == 0 {
		return fmt.Errorf("macOS pasteboard rejected the content")
	}
	return nil
}

// Use AppKit directly so native Copy code writes only a plain-text representation.
func writePlainPasteboard(code string) error {
	plain := C.CString(code)
	defer C.free(unsafe.Pointer(plain))
	if C.foldmarkWritePlainPasteboard(plain) == 0 {
		return fmt.Errorf("macOS pasteboard rejected the code")
	}
	return nil
}
