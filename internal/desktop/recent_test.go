// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestRecentStorePersistsNativePathsWithoutExposingThem(t *testing.T) {
	path := filepath.Join(t.TempDir(), "Foldmark", "recent.json")
	store := &recentStore{path: path}
	first := filepath.Join(t.TempDir(), "first.md")
	second := filepath.Join(t.TempDir(), "second.md")
	store.add(first)
	store.add(second)
	store.add(first)
	items := store.list()
	if len(items) != 2 || items[0].Name != "first.md" || items[0].ID == "" || items[1].Name != "second.md" || store.pathFor(items[0].ID) != first || store.pathFor("unknown") != "" {
		t.Fatalf("unexpected recent state: %+v", items)
	}
	info, err := os.Stat(path)
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("recent history permissions: %v %v", info, err)
	}
	data, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	var loaded recentStore
	if err := json.Unmarshal(data, &loaded.files); err != nil || len(loaded.files) != 2 || loaded.files[0] != first {
		t.Fatalf("recent history did not persist: %v %v", loaded.files, err)
	}
}

func TestRecentStoreLoadsItsPrivateHistory(t *testing.T) {
	t.Setenv("HOME", t.TempDir())
	first := newRecentStore()
	first.add("/tmp/reopen.md")
	loaded := newRecentStore()
	if got := loaded.list(); len(got) != 1 || got[0].Name != "reopen.md" {
		t.Fatalf("recent file was not restored after restart: %+v", got)
	}
}

func TestRecentStoreDistinguishesEqualBasenames(t *testing.T) {
	store := &recentStore{}
	first := filepath.Join(t.TempDir(), "alpha", "notes.md")
	second := filepath.Join(t.TempDir(), "beta", "notes.md")
	store.add(first)
	store.add(second)
	items := store.list()
	if len(items) != 2 || items[0].Name != "notes.md" || items[1].Name != "notes.md" || items[0].Folder != "beta" || items[1].Folder != "alpha" || items[0].Path != second || items[1].Path != first || items[0].ID == items[1].ID {
		t.Fatalf("same-name files are ambiguous: %+v", items)
	}
}
