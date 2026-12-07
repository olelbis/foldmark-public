// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"errors"
	"strings"
	"testing"
)

func TestCopyFormattedRejectsIncompleteOrOversizedData(t *testing.T) {
	shell := &Shell{}
	for _, pair := range [][2]string{{"", "plain"}, {"<p>rich</p>", ""}} {
		if err := shell.CopyFormatted(pair[0], pair[1]); err == nil {
			t.Fatal("accepted incomplete clipboard representations")
		}
	}
	if err := shell.CopyFormatted(strings.Repeat("x", maxFormattedClipboardBytes), "plain"); err == nil {
		t.Fatal("accepted oversized clipboard content")
	}
}

func TestCopyFormattedPassesBothRepresentationsToNativeWriter(t *testing.T) {
	const html = "<p>Café 日本語</p>"
	const plain = "Café 日本語"
	called := false
	shell := &Shell{clipboardWriter: func(gotHTML, gotPlain string) error {
		called = true
		if gotHTML != html || gotPlain != plain {
			t.Fatalf("clipboard representations changed: HTML %q, plain %q", gotHTML, gotPlain)
		}
		return nil
	}}
	if err := shell.CopyFormatted(html, plain); err != nil {
		t.Fatalf("copy formatted: %v", err)
	}
	if !called {
		t.Fatal("native writer was not called")
	}
}

func TestCopyFormattedReturnsNativeFailure(t *testing.T) {
	nativeErr := errors.New("pasteboard unavailable")
	shell := &Shell{clipboardWriter: func(_, _ string) error { return nativeErr }}
	if err := shell.CopyFormatted("<p>text</p>", "text"); !errors.Is(err, nativeErr) {
		t.Fatalf("native failure was lost: %v", err)
	}
}

func TestCopyCodePublishesOnlyPlainText(t *testing.T) {
	code := "fmt.Println(\"Café 🦊\")\n\nnext()"
	called := false
	shell := &Shell{codeWriter: func(got string) error {
		called = true
		if got != code {
			t.Fatalf("code changed before pasteboard write: %q", got)
		}
		return nil
	}}
	if err := shell.CopyCode(code); err != nil {
		t.Fatal(err)
	}
	if !called {
		t.Fatal("plain pasteboard writer was not called")
	}
}

func TestCopyCodeRejectsEmptyOversizedAndNativeFailure(t *testing.T) {
	shell := &Shell{codeWriter: func(string) error { t.Fatal("invalid code reached pasteboard"); return nil }}
	if err := shell.CopyCode(""); err == nil {
		t.Fatal("accepted empty code")
	}
	if err := shell.CopyCode(strings.Repeat("x", maxFormattedClipboardBytes+1)); err == nil {
		t.Fatal("accepted oversized code")
	}
	if err := shell.CopyCode("before\x00after"); err == nil {
		t.Fatal("accepted code that the native C string would truncate")
	}
	nativeErr := errors.New("pasteboard unavailable")
	shell.codeWriter = func(string) error { return nativeErr }
	if err := shell.CopyCode("valid"); !errors.Is(err, nativeErr) {
		t.Fatalf("native failure was lost: %v", err)
	}
}
