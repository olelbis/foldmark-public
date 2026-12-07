// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"os"
	"path/filepath"
	"testing"
)

// TestNativeAliasConflict routes chooser aliases through explicit conflict consent and safe copy selection.
func TestNativeAliasConflict(t *testing.T) {
	root := t.TempDir()
	dir := filepath.Join(root, "actual")
	if err := os.Mkdir(dir, 0700); err != nil {
		t.Fatal(err)
	}
	alias := filepath.Join(root, "alias")
	if err := os.Symlink(dir, alias); err != nil {
		t.Fatal(err)
	}
	original := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(original, []byte("baseline"), 0600); err != nil {
		t.Fatal(err)
	}
	s := fileShell()
	if _, err := s.documents.Open(original); err != nil {
		t.Fatal(err)
	}
	external := "\ufeff# External 日本\r\n"
	local := "\ufeff# Local 🦊\r\n"
	if err := os.WriteFile(original, []byte(external), 0600); err != nil {
		t.Fatal(err)
	}
	destination := filepath.Join(alias, "notes.md")
	s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
	prompted := false
	s.host.ConfirmConflict = func(_ context.Context, missing bool) (string, error) {
		prompted = true
		if missing {
			t.Fatal("existing file reported missing")
		}
		return "cancel", nil
	}
	result, err := s.SaveDocument(local, true)
	if err != nil || !result.Cancelled || !prompted {
		t.Fatalf("alias Save As bypassed Cancel: %+v %v %v", result, err, prompted)
	}
	s.host.ConfirmConflict = func(context.Context, bool) (string, error) { return "copy", nil }
	if _, err := s.SaveDocument(local, false); err == nil {
		t.Fatal("conflict copy accepted original alias")
	}
	if s.documents.Path() != original {
		t.Fatal("failed copy changed selected path")
	}
	destination = filepath.Join(alias, "copy.md")
	if _, err := s.SaveDocument(local, false); err != nil {
		t.Fatal(err)
	}
	data, err := os.ReadFile(original)
	if err != nil || string(data) != external {
		t.Fatalf("external original changed: %q %v", data, err)
	}
	data, err = os.ReadFile(destination)
	if err != nil || string(data) != local {
		t.Fatalf("new copy differs: %q %v", data, err)
	}
}
