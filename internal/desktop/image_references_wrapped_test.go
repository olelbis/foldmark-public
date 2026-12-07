// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestRelativeImageReferenceAcrossSoftLineBreak retains the supplied regression:
// the renderer resolves wrapped labels/destinations as local assets, so the
// Save As guard must see the same references.
func TestRelativeImageReferenceAcrossSoftLineBreak(t *testing.T) {
	for name, source := range map[string]string{
		"label wraps":       "![Network diagram for the\nproduction cluster](images/net.png)\n",
		"destination wraps": "![Diagram](\nimages/net.png)\n",
	} {
		if !hasRelativeImageReference(source) {
			t.Errorf("%s: wrapped local image was not detected", name)
		}
	}
	// A blank line ends the paragraph, so this is not one image.
	if hasRelativeImageReference("![Diagram\n\n](images/net.png)\n") {
		t.Error("an image cannot span a paragraph break")
	}
}

// TestWrappedImageSaveAsPreservesSource exercises the real Save As guard, not
// just detection: refusal must leave the original/path intact and create no copy.
func TestWrappedImageSaveAsPreservesSource(t *testing.T) {
	for _, source := range []string{
		"![Network diagram for the\nproduction cluster](images/net.png)\n",
		"![Diagram](\nimages/net.png)\n",
	} {
		t.Run(source, func(t *testing.T) {
			s := fileShell()
			original := filepath.Join(t.TempDir(), "notes.md")
			if err := os.WriteFile(original, []byte(source), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.documents.Open(original); err != nil {
				t.Fatal(err)
			}
			destination := filepath.Join(t.TempDir(), "copy.md")
			s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
			if _, err := s.SaveDocument(source, true); err == nil || !strings.Contains(err.Error(), "images use relative paths") {
				t.Fatalf("cross-folder Save As: %v", err)
			}
			if s.documents.Path() != original {
				t.Fatal("refusal changed original path")
			}
			if actual, err := os.ReadFile(original); err != nil || string(actual) != source {
				t.Fatalf("original changed: %q %v", actual, err)
			}
			if _, err := os.Stat(destination); !os.IsNotExist(err) {
				t.Fatalf("refused destination created: %v", err)
			}
			sameFolder := filepath.Join(filepath.Dir(original), "renamed.md")
			s.host.Save = func(context.Context, string) (string, error) { return sameFolder, nil }
			if _, err := s.SaveDocument(source, true); err != nil {
				t.Fatalf("same-folder Save As: %v", err)
			}
			if actual, err := os.ReadFile(sameFolder); err != nil || string(actual) != source {
				t.Fatalf("same-folder copy changed: %q %v", actual, err)
			}
		})
	}
}

// TestWrappedImageBoundaries retains remote/code exceptions and refuses to join
// image fragments across blank lines or code fences, including CRLF/CR input.
func TestWrappedImageBoundaries(t *testing.T) {
	for _, sample := range []struct {
		source string
		guard  bool
	}{
		{"![Diagram](\r\nimages/net.png)\r\n", true},
		{"![Diagram](\rimages/net.png)\r", true},
		{"![Diagram](\nhttps://example.com/net.png)\n", false},
		{"`![Diagram\n](images/net.png)`\n", false},
		{"~~~md\n![Diagram](\nimages/net.png)\n~~~\n", false},
		{"![Diagram\n```md\nignored\n```\n](images/net.png)\n", false},
		{"![Diagram](\n \t\nimages/net.png)\n", false},
		{"prose\n\n![Diagram](\nimages/net.png)", true},
		{"prose\n~~~md\nignored\n~~~\n![Diagram](\nimages/net.png)", true},
		{"![Diagram](\nimages/net.png)\n~~~md\nignored\n~~~", true},
	} {
		if got := hasRelativeImageReference(sample.source); got != sample.guard {
			t.Errorf("guard %q: got %t, want %t", sample.source, got, sample.guard)
		}
	}
}
