// SPDX-License-Identifier: GPL-3.0-only
package recovery

import (
	"path/filepath"
	"strings"
	"testing"

	"github.com/olelbis/foldmark-public/internal/documents"
)

// TestExpandedJSONDraftRoundTrip keeps accepted Markdown recoverable after JSON escaping expands it.
func TestExpandedJSONDraftRoundTrip(t *testing.T) {
	s := NewStore(filepath.Join(t.TempDir(), "private"))
	if err := s.Save("notes.md", "previous draft"); err != nil {
		t.Fatal(err)
	}
	source := strings.Repeat("<&>", documents.MaxBytes/3) + "&&"
	if err := s.Save("notes.md", source); err != nil {
		t.Fatal(err)
	}
	draft, err := s.Load()
	if err != nil || draft == nil || draft.Source != source {
		t.Fatalf("accepted source became unreadable: %v", err)
	}
}
