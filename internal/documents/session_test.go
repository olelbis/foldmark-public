// SPDX-License-Identifier: GPL-3.0-only
package documents

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// putFixture writes only to a disposable test directory and fails immediately on setup errors.
func putFixture(t *testing.T, path string, source []byte) {
	t.Helper()
	if err := os.WriteFile(path, source, 0640); err != nil {
		t.Fatal(err)
	}
}

// TestRoundTrip covers exact UTF-8/BOM/mixed-newline preservation, no-op and targeted saves.
func TestRoundTrip(t *testing.T) {
	s := NewSession()
	dir := t.TempDir()
	path := filepath.Join(dir, "日本語.md")
	source := "\ufeff# Café 🦊\r\nПривет\n中文 العربية\runtouched  \r\n"
	putFixture(t, path, []byte(source))
	doc, err := s.Open(path)
	if err != nil || doc.Source != source || doc.Name != "日本語.md" || !s.HasPath() {
		t.Fatalf("open: %+v %v", doc, err)
	}
	before, _ := os.Stat(path)
	if _, err = s.Save(source, ""); err != nil {
		t.Fatal(err)
	}
	after, _ := os.Stat(path)
	if !os.SameFile(before, after) {
		t.Fatal("no-op save replaced the file")
	}
	edited := strings.Replace(source, "Café", "**Café**", 1)
	if _, err = s.Save(edited, ""); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(path)
	info, _ := os.Stat(path)
	if string(data) != edited || info.Mode().Perm() != 0640 {
		t.Fatal("save changed bytes or permissions")
	}
	copyPath := filepath.Join(dir, "copy.md")
	if _, err = s.Save(edited, copyPath); err != nil {
		t.Fatal(err)
	}
	reopened, err := NewSession().Open(copyPath)
	if err != nil || reopened.Source != edited || s.Name() != "copy.md" {
		t.Fatalf("reopen: %+v %v", reopened, err)
	}
	if doc = s.New(); doc.Source != "" || doc.Name != "Untitled.md" || s.HasPath() || s.Name() != "Untitled.md" {
		t.Fatal("new retained old identity")
	}
	if _, err = s.Save("text", ""); err == nil {
		t.Fatal("untitled save silently chose a path")
	}
}

// A recovered draft has a suggested filename, but must never inherit the path
// or baseline of the file that was open before recovery.
func TestRestoreNameDropsPreviousFileIdentity(t *testing.T) {
	dir := t.TempDir()
	previous := filepath.Join(dir, "previous.md")
	putFixture(t, previous, []byte("original"))
	s := NewSession()
	if _, err := s.Open(previous); err != nil {
		t.Fatal(err)
	}
	if s.Path() != previous {
		t.Fatal("open did not keep the native path")
	}
	s.RestoreName("Recovered.md")
	if s.HasPath() || s.Path() != "" || s.Name() != "Recovered.md" {
		t.Fatal("recovered draft retained the prior file identity")
	}
	if _, err := s.Save("recovered content", ""); err == nil {
		t.Fatal("recovered draft silently saved over the prior file")
	}
	data, err := os.ReadFile(previous)
	if err != nil || string(data) != "original" {
		t.Fatalf("prior file changed during recovery: %q, %v", data, err)
	}
}

// TestInvalidFilesNeverReplaceSession guards invalid encoding, bounds, symlinks and directories.
func TestInvalidFilesNeverReplaceSession(t *testing.T) {
	s := NewSession()
	dir := t.TempDir()
	good := filepath.Join(dir, "good.md")
	putFixture(t, good, []byte("keep"))
	_, _ = s.Open(good)
	bad := filepath.Join(dir, "bad.md")
	putFixture(t, bad, []byte{0xff})
	huge := filepath.Join(dir, "huge.md")
	putFixture(t, huge, bytes.Repeat([]byte{'x'}, MaxBytes+1))
	link := filepath.Join(dir, "link.md")
	if err := os.Symlink(good, link); err != nil {
		t.Fatal(err)
	}
	for _, path := range []string{bad, huge, link, dir, filepath.Join(dir, "missing")} {
		if _, err := s.Open(path); err == nil {
			t.Errorf("accepted %s", path)
		}
		if s.Name() != "good.md" {
			t.Fatal("failed open changed session")
		}
	}
	for _, source := range []string{string([]byte{0xff}), strings.Repeat("x", MaxBytes+1)} {
		if _, err := s.Save(source, good); err == nil {
			t.Fatal("accepted invalid source")
		}
	}
	if _, err := s.Save("x", "bad\x00path"); err == nil {
		t.Fatal("accepted invalid path")
	}
	if _, err := s.Save("x", bad); err == nil {
		t.Fatal("overwrote invalid destination")
	}
}

// TestExternalChangesAndReadOnlyRefused keeps external bytes and the old session on errors.
func TestExternalChangesAndReadOnlyRefused(t *testing.T) {
	for _, deleted := range []bool{false, true} {
		s := NewSession()
		path := filepath.Join(t.TempDir(), "file.md")
		putFixture(t, path, []byte("initial"))
		_, _ = s.Open(path)
		if deleted {
			_ = os.Remove(path)
		} else {
			putFixture(t, path, []byte("external"))
		}
		if _, err := s.Save("mine", ""); err == nil || !strings.Contains(err.Error(), "outside Foldmark") {
			t.Fatalf("external change not refused: %v", err)
		}
		if !deleted {
			data, _ := os.ReadFile(path)
			if string(data) != "external" {
				t.Fatal("external content overwritten")
			}
		}
	}
	s := NewSession()
	path := filepath.Join(t.TempDir(), "readonly.md")
	putFixture(t, path, []byte("original"))
	_ = os.Chmod(path, 0444)
	if _, err := s.Save("mine", path); err == nil {
		t.Fatal("read-only save allowed")
	}
	missingParent := filepath.Join(t.TempDir(), "missing", "file.md")
	if _, err := s.Save("mine", missingParent); err == nil {
		t.Fatal("missing parent accepted")
	}
}

// TestConflictChoices guards reload, explicit replacement, copy and a second external edit.
func TestConflictChoices(t *testing.T) {
	for _, missing := range []bool{false, true} {
		for _, choice := range []string{"reload", "replace", "copy", "changed-again"} {
			t.Run(fmt.Sprintf("missing=%v/%s", missing, choice), func(t *testing.T) {
				path := filepath.Join(t.TempDir(), "original.md")
				putFixture(t, path, []byte("original"))
				s := NewSession()
				if _, err := s.Open(path); err != nil {
					t.Fatal(err)
				}
				if missing {
					if err := os.Remove(path); err != nil {
						t.Fatal(err)
					}
				} else {
					putFixture(t, path, []byte("external"))
				}
				_, err := s.Save("local", "")
				var conflict *ConflictError
				if !errors.As(err, &conflict) || conflict.Missing() != missing {
					t.Fatalf("conflict: %v", err)
				}
				if choice == "copy" {
					if _, err := s.SaveCopy("local", path); err == nil {
						t.Fatal("copy used original path")
					}
					if _, err := s.SaveCopy("local", ""); err == nil {
						t.Fatal("copy reused selected path")
					}
					copyPath := filepath.Join(filepath.Dir(path), "copy.md")
					if _, err := s.SaveCopy("local", copyPath); err != nil {
						t.Fatal(err)
					}
					data, _ := os.ReadFile(copyPath)
					if string(data) != "local" || s.Name() != "copy.md" {
						t.Fatal("copy not selected")
					}
					return
				}
				if choice == "changed-again" {
					putFixture(t, path, []byte("newer"))
					if _, err := s.ResolveConflict("local", conflict, "replace"); err == nil {
						t.Fatal("second edit overwritten")
					}
					data, _ := os.ReadFile(path)
					if string(data) != "newer" || string(s.baseline) != "original" {
						t.Fatal("second edit or baseline changed")
					}
					return
				}
				result, err := s.ResolveConflict("local", conflict, choice)
				if missing && choice == "reload" {
					if err == nil {
						t.Fatal("missing file reloaded")
					}
					return
				}
				if err != nil {
					t.Fatal(err)
				}
				data, _ := os.ReadFile(path)
				if choice == "reload" {
					if !result.Reloaded || result.Source != "external" || string(data) != "external" {
						t.Fatal("reload changed disk or missed source")
					}
				} else if result.Reloaded || result.Source != "local" || string(data) != "local" {
					t.Fatal("replace missed explicit choice")
				}
			})
		}
	}
}

// TestWriteFailuresAreNonDestructive injects each real write boundary without weakening policy.
func TestWriteFailuresAreNonDestructive(t *testing.T) {
	failure := errors.New("injected I/O failure")
	cases := map[string]func(*Session){
		"create":      func(s *Session) { s.ops.createTemp = func(string, string) (*os.File, error) { return nil, failure } },
		"chmod":       func(s *Session) { s.ops.chmod = func(*os.File, os.FileMode) error { return failure } },
		"write":       func(s *Session) { s.ops.write = func(*os.File, []byte) (int, error) { return 0, failure } },
		"short write": func(s *Session) { s.ops.write = func(*os.File, []byte) (int, error) { return 0, nil } },
		"sync":        func(s *Session) { s.ops.sync = func(*os.File) error { return failure } },
		"close":       func(s *Session) { s.ops.close = func(*os.File) error { return failure } },
		"rename":      func(s *Session) { s.ops.rename = func(string, string) error { return failure } },
	}
	for name, inject := range cases {
		t.Run(name, func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "file.md")
			putFixture(t, path, []byte("original"))
			s := NewSession()
			_, _ = s.Open(path)
			inject(s)
			_, err := s.Save("edited", "")
			if err == nil {
				t.Fatal("failure ignored")
			}
			if name == "short write" && !errors.Is(err, io.ErrShortWrite) {
				t.Fatal(err)
			}
			data, _ := os.ReadFile(path)
			if string(data) != "original" || string(s.baseline) != "original" {
				t.Fatal("failed save damaged original/baseline")
			}
			entries, _ := os.ReadDir(dir)
			if len(entries) != 1 {
				t.Fatal("temporary file leaked")
			}
		})
	}
}

// TestSandboxSiblingDenial keeps the original intact and makes a folder grant retryable.
func TestSandboxSiblingDenial(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "file.md")
	putFixture(t, path, []byte("original"))
	s := NewSession()
	if _, err := s.Open(path); err != nil {
		t.Fatal(err)
	}
	createTemp := s.ops.createTemp
	s.ops.createTemp = func(string, string) (*os.File, error) {
		return nil, &os.PathError{Op: "open", Path: filepath.Join(dir, ".foldmark-denied"), Err: os.ErrPermission}
	}
	_, err := s.Save("edited", "")
	var access *DirectoryAccessError
	if !errors.As(err, &access) || access.Directory() != dir || !errors.Is(err, os.ErrPermission) {
		t.Fatalf("expected containing-folder access request, got %v", err)
	}
	data, readErr := os.ReadFile(path)
	if readErr != nil || string(data) != "original" || string(s.baseline) != "original" {
		t.Fatal("permission denial changed the original or saved baseline")
	}
	s.ops.createTemp = createTemp
	if _, err := s.Save("edited", ""); err != nil {
		t.Fatal(err)
	}
}

// TestNewDestinationCollisionNeverClobbers proves the exclusive commit honors a concurrent creator.
func TestNewDestinationCollisionNeverClobbers(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "new.md")
	s := NewSession()
	s.ops.link = func(old, new string) error { putFixture(t, new, []byte("someone else")); return os.Link(old, new) }
	if _, err := s.Save("mine", path); err == nil {
		t.Fatal("collision ignored")
	}
	data, _ := os.ReadFile(path)
	if string(data) != "someone else" || s.HasPath() {
		t.Fatal("collision changed target/session")
	}
	entries, _ := os.ReadDir(dir)
	if len(entries) != 1 {
		t.Fatal("temporary file leaked")
	}
}
