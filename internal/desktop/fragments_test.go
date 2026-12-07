// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/olelbis/foldmark-public/internal/documents"
)

// TestSnippetRetainsCurrentIdentity verifies that reading a fragment can never retarget Save.
func TestSnippetRetainsCurrentIdentity(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	current := filepath.Join(dir, "current.md")
	path := filepath.Join(dir, "checklist.MARKDOWN")
	source := "\ufeff- [ ] Café 🦊\r\n![asset](images/kori.png)\n"
	if err := os.WriteFile(current, []byte("Current"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(path, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(current); err != nil {
		t.Fatal(err)
	}
	s.host.OpenSnippet = func(context.Context) (string, error) { return path, nil }
	result, err := s.ReadSnippet()
	if err != nil || result.Cancelled || result.Source != source || result.Name != "checklist.MARKDOWN" || !result.ImageLinksWarning {
		t.Fatalf("snippet: %+v %v", result, err)
	}
	if s.documents.Path() != current {
		t.Fatal("snippet changed current identity")
	}
	if _, err := s.SaveDocument("Current edited", false); err != nil {
		t.Fatal(err)
	}
	original, err := os.ReadFile(path)
	if err != nil || string(original) != source {
		t.Fatalf("snippet source changed: %q %v", original, err)
	}
	if saved, err := os.ReadFile(current); err != nil || string(saved) != "Current edited" {
		t.Fatalf("wrong Save destination: %q %v", saved, err)
	}
}

// TestFragmentFailuresPreserveIdentity exercises both picker paths without weakening safe Open.
func TestFragmentFailuresPreserveIdentity(t *testing.T) {
	for _, kind := range []string{"template", "snippet"} {
		t.Run(kind, func(t *testing.T) {
			s := fileShell()
			dir := t.TempDir()
			current := filepath.Join(dir, "current.md")
			if err := os.WriteFile(current, []byte("Keep current"), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.documents.Open(current); err != nil {
				t.Fatal(err)
			}
			invalid := filepath.Join(dir, "invalid.md")
			if err := os.WriteFile(invalid, []byte{0xff}, 0600); err != nil {
				t.Fatal(err)
			}
			link := filepath.Join(dir, "linked.md")
			if err := os.Symlink(current, link); err != nil {
				t.Fatal(err)
			}
			large := filepath.Join(dir, "large.md")
			if err := os.WriteFile(large, make([]byte, documents.MaxBytes+1), 0600); err != nil {
				t.Fatal(err)
			}
			for _, test := range []struct {
				path        string
				dialogErr   error
				cancel      bool
				unavailable bool
			}{
				{unavailable: true}, {dialogErr: errors.New("chooser failure at " + dir)}, {cancel: true},
				{path: filepath.Join(dir, "wrong.txt")}, {path: filepath.Join(dir, "missing.md")}, {path: invalid}, {path: link}, {path: large},
			} {
				var choose func(context.Context) (string, error)
				if !test.unavailable {
					choose = func(context.Context) (string, error) { return test.path, test.dialogErr }
				}
				var err error
				var cancelled bool
				if kind == "template" {
					s.host.OpenTemplate = choose
					result, failure := s.NewFromTemplate()
					err, cancelled = failure, result.Cancelled
				} else {
					s.host.OpenSnippet = choose
					result, failure := s.ReadSnippet()
					err, cancelled = failure, result.Cancelled
				}
				if test.cancel {
					if err != nil || !cancelled {
						t.Fatalf("cancel: %v %v", cancelled, err)
					}
				} else if err == nil {
					t.Fatalf("invalid selection accepted: %+v", test)
				}
				if err != nil && strings.Contains(err.Error(), dir) {
					t.Fatalf("native path leaked: %v", err)
				}
				if s.documents.Path() != current {
					t.Fatal("failed selection changed current identity")
				}
			}
		})
	}
}
