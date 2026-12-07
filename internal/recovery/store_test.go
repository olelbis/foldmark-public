// SPDX-License-Identifier: GPL-3.0-only
package recovery

import (
	"bytes"
	"errors"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// TestDefaultStoreOnlySelectsLocation verifies startup does not create a draft.
func TestDefaultStoreOnlySelectsLocation(t *testing.T) {
	s, err := DefaultStore()
	if err != nil || s == nil || filepath.Base(s.dir) != "recovery" {
		t.Fatalf("default location: %+v %v", s, err)
	}
}

// TestDraftRoundTrip checks exact Unicode, BOM and newline preservation without an original path.
func TestDraftRoundTrip(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "private")
	s := NewStore(dir)
	if draft, err := s.Load(); err != nil || draft != nil {
		t.Fatalf("missing draft: %+v %v", draft, err)
	}
	source := "\ufeff# Café 🦊\r\nПривет 日本語 中文 العربية\n"
	if err := s.Save("notes.md", source); err != nil {
		t.Fatal(err)
	}
	draft, err := s.Load()
	if err != nil || draft == nil || draft.Source != source || draft.Name != "notes.md" {
		t.Fatalf("roundtrip: %+v %v", draft, err)
	}
	info, err := os.Stat(filepath.Join(dir, draftFile))
	if err != nil || info.Mode().Perm() != 0600 {
		t.Fatalf("draft permissions: %v %v", info, err)
	}
	info, err = os.Stat(dir)
	if err != nil || info.Mode().Perm() != 0700 {
		t.Fatalf("directory permissions: %v %v", info, err)
	}
	if err := s.Save("notes.md", "new snapshot"); err != nil {
		t.Fatal(err)
	}
	draft, err = s.Load()
	if err != nil || draft.Source != "new snapshot" {
		t.Fatal("latest snapshot was not committed", err)
	}
	if err := s.Clear(); err != nil {
		t.Fatal(err)
	}
	if draft, err = s.Load(); err != nil || draft != nil {
		t.Fatalf("clear: %+v %v", draft, err)
	}
}

// TestDraftRejectsUnsafeData keeps a prior valid draft when a new input or disk payload is invalid.
func TestDraftRejectsUnsafeData(t *testing.T) {
	s := NewStore(filepath.Join(t.TempDir(), "recovery"))
	if err := s.Save("good.md", "keep"); err != nil {
		t.Fatal(err)
	}
	for _, tc := range []struct{ name, source string }{
		{"../other.md", "bad"}, {"bad/name.md", "bad"}, {"bad\n.md", "bad"},
		{"good.md", string([]byte{0xff})}, {"good.md", strings.Repeat("x", 2*1024*1024+1)},
	} {
		if err := s.Save(tc.name, tc.source); err == nil {
			t.Fatalf("accepted unsafe draft %q", tc.name)
		}
	}
	draft, err := s.Load()
	if err != nil || draft.Source != "keep" {
		t.Fatal("invalid update damaged prior draft", err)
	}
	path := filepath.Join(s.dir, draftFile)
	if err := os.WriteFile(path, []byte(`{"version":1,"name":"good.md","source":"changed","digest":"invalid"}`), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Load(); err == nil {
		t.Fatal("accepted altered draft")
	}
	if err := s.Save("good.md", "replacement"); err == nil {
		t.Fatal("overwrote corrupt previous draft")
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if err := os.Symlink(filepath.Join(t.TempDir(), "other"), path); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Load(); err == nil {
		t.Fatal("followed draft symlink")
	}
}

// TestDraftWriteFailures leaves a valid prior snapshot untouched at each pre-commit boundary.
func TestDraftWriteFailures(t *testing.T) {
	failure := errors.New("injected storage failure")
	cases := map[string]func(*Store){
		"create":      func(s *Store) { s.ops.createTemp = func(string, string) (*os.File, error) { return nil, failure } },
		"chmod":       func(s *Store) { s.ops.chmod = func(*os.File, os.FileMode) error { return failure } },
		"write":       func(s *Store) { s.ops.write = func(*os.File, []byte) (int, error) { return 0, failure } },
		"short write": func(s *Store) { s.ops.write = func(*os.File, []byte) (int, error) { return 0, nil } },
		"sync":        func(s *Store) { s.ops.sync = func(*os.File) error { return failure } },
		"close":       func(s *Store) { s.ops.close = func(f *os.File) error { _ = f.Close(); return failure } },
		"rename":      func(s *Store) { s.ops.rename = func(string, string) error { return failure } },
	}
	for name, inject := range cases {
		t.Run(name, func(t *testing.T) {
			s := NewStore(filepath.Join(t.TempDir(), "recovery"))
			if err := s.Save("notes.md", "prior"); err != nil {
				t.Fatal(err)
			}
			inject(s)
			err := s.Save("notes.md", "next")
			if err == nil {
				t.Fatal("write failure was ignored")
			}
			if name == "short write" && !errors.Is(err, io.ErrShortWrite) {
				t.Fatal(err)
			}
			draft, loadErr := s.Load()
			if loadErr != nil || draft.Source != "prior" {
				t.Fatalf("prior draft lost: %+v %v", draft, loadErr)
			}
			entries, _ := os.ReadDir(s.dir)
			if len(entries) != 1 {
				t.Fatalf("temporary draft leaked: %d entries", len(entries))
			}
		})
	}
}

// TestDraftReadFailures rejects malformed, exposed, oversized and trailing payloads.
func TestDraftReadFailures(t *testing.T) {
	for name, payload := range map[string][]byte{
		"malformed":     []byte("{"),
		"unknown field": []byte(`{"version":1,"name":"x.md","source":"x","digest":"x","extra":true}`),
		"trailing data": []byte(`{"version":1,"name":"x.md","source":"x","digest":"x"} {}`),
		"oversized":     bytes.Repeat([]byte("x"), maxDraftBytes+1),
	} {
		t.Run(name, func(t *testing.T) {
			s := NewStore(filepath.Join(t.TempDir(), "recovery"))
			if err := os.Mkdir(s.dir, 0700); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(filepath.Join(s.dir, draftFile), payload, 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.Load(); err == nil {
				t.Fatal("accepted damaged draft")
			}
		})
	}
	s := NewStore(filepath.Join(t.TempDir(), "recovery"))
	if err := s.Save("notes.md", "safe"); err != nil {
		t.Fatal(err)
	}
	if err := os.Chmod(filepath.Join(s.dir, draftFile), 0644); err != nil {
		t.Fatal(err)
	}
	if _, err := s.Load(); err == nil {
		t.Fatal("accepted exposed draft")
	}
}

// TestDraftClearFailures reports removal and sync errors without claiming success.
func TestDraftClearFailures(t *testing.T) {
	if err := NewStore(filepath.Join(t.TempDir(), "absent")).Clear(); err != nil {
		t.Fatal("clearing absent storage", err)
	}
	s := NewStore(filepath.Join(t.TempDir(), "recovery"))
	if err := s.Save("notes.md", "keep"); err != nil {
		t.Fatal(err)
	}
	s.ops.remove = func(string) error { return errors.New("remove failed") }
	if err := s.Clear(); err == nil {
		t.Fatal("ignored remove failure")
	}
	s.ops.remove = os.Remove
	s.ops.syncDir = func(string) error { return errors.New("sync failed") }
	if err := s.Clear(); err == nil {
		t.Fatal("ignored directory sync failure")
	}
	if draft, err := s.Load(); err != nil || draft != nil {
		t.Fatalf("clear did not remove draft: %+v %v", draft, err)
	}
	if err := s.Clear(); err != nil {
		t.Fatal("clearing a second time", err)
	}
	if err := syncDirectory(filepath.Join(t.TempDir(), "missing")); err == nil {
		t.Fatal("synced missing directory")
	}
}

// TestDraftDirectoryMustBePrivate prevents writing drafts into an exposed directory.
func TestDraftDirectoryMustBePrivate(t *testing.T) {
	dir := filepath.Join(t.TempDir(), "public")
	if err := os.Mkdir(dir, 0755); err != nil {
		t.Fatal(err)
	}
	if err := NewStore(dir).Save("notes.md", "private"); err == nil {
		t.Fatal("saved into a public directory")
	}
	if _, err := NewStore(dir).Load(); err == nil {
		t.Fatal("read from a public directory")
	}
	if err := NewStore(dir).Clear(); err == nil {
		t.Fatal("cleared through a public directory")
	}
	blocked := filepath.Join(t.TempDir(), "parent-file")
	if err := os.WriteFile(blocked, []byte("not a directory"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := NewStore(filepath.Join(blocked, "recovery")).Save("notes.md", "text"); err == nil {
		t.Fatal("created a draft under a file")
	}
}
