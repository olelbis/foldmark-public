// SPDX-License-Identifier: GPL-3.0-only
//go:build darwin && (desktop || bindings)

package main

/*
#cgo CFLAGS: -x objective-c
#cgo LDFLAGS: -framework Cocoa -framework WebKit
#include <stdlib.h>
typedef struct { void *bytes; long length; char *error; } FoldmarkPDF;
FoldmarkPDF foldmarkCreatePDF(const char *html);
int foldmarkPDFSmokeLinks(const void *bytes, long length);
*/
import "C"

import (
	"fmt"
	"unsafe"
)

// renderPDF uses a private, script-disabled WebKit view for the same inert HTML
// as Export HTML. No application editor view or user document is printed.
func renderPDF(html string) ([]byte, error) {
	input := C.CString(html)
	defer C.free(unsafe.Pointer(input))
	result := C.foldmarkCreatePDF(input)
	if result.error != nil {
		defer C.free(unsafe.Pointer(result.error))
		return nil, fmt.Errorf("PDF rendering: %s", C.GoString(result.error))
	}
	if result.bytes == nil || result.length < 8 || result.length > 64*1024*1024 {
		if result.bytes != nil {
			C.free(result.bytes)
		}
		return nil, fmt.Errorf("PDF renderer returned invalid output")
	}
	defer C.free(result.bytes)
	return C.GoBytes(result.bytes, C.int(result.length)), nil
}

// verifyPDFSmokeLinks inspects the final composed pages for the smoke fixture's safe links.
func verifyPDFSmokeLinks(data []byte) error {
	if len(data) == 0 || C.foldmarkPDFSmokeLinks(unsafe.Pointer(&data[0]), C.long(len(data))) == 0 {
		return fmt.Errorf("PDF smoke lost safe link annotations or included an unsafe link")
	}
	return nil
}
