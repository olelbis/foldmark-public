// SPDX-License-Identifier: GPL-3.0-only
// Package recovery keeps one private crash draft independent of the original Markdown file.
package recovery

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"unicode/utf8"

	"github.com/olelbis/foldmark-public/internal/documents"
)

const draftFile = "draft.json"

// maxDraftBytes allows six JSON bytes per source/name byte (control and HTML escapes),
// plus fixed envelope fields. Decoded Markdown retains the existing 2 MiB limit.
const maxDraftBytes = 6*(documents.MaxBytes+255) + 1024

// Draft is a verified source snapshot and a display-only basename, never an original path.
type Draft struct {
	Name   string
	Source string
}

// diskOps isolates write boundaries for deterministic failure-path tests.
type diskOps struct {
	createTemp func(string, string) (*os.File, error)
	chmod      func(*os.File, os.FileMode) error
	write      func(*os.File, []byte) (int, error)
	sync       func(*os.File) error
	close      func(*os.File) error
	rename     func(string, string) error
	remove     func(string) error
	syncDir    func(string) error
}

// Store owns the private draft directory; callers serialize writes with document actions.
type Store struct {
	dir string
	ops diskOps
}

// NewStore selects a recovery directory without creating files at application startup.
func NewStore(dir string) *Store {
	return &Store{dir: dir, ops: diskOps{os.CreateTemp, (*os.File).Chmod, (*os.File).Write, (*os.File).Sync, (*os.File).Close, os.Rename, os.Remove, syncDirectory}}
}

// DefaultStore uses the platform's per-user application configuration directory.
func DefaultStore() (*Store, error) {
	base, err := os.UserConfigDir()
	if err != nil {
		return nil, fmt.Errorf("locate user configuration: %w", err)
	}
	return NewStore(filepath.Join(base, "Foldmark", "recovery")), nil
}

// envelope records a version and digest so partial or edited drafts are never silently accepted.
type envelope struct {
	Version int    `json:"version"`
	Name    string `json:"name"`
	Source  string `json:"source"`
	Digest  string `json:"digest"`
}

// Save writes a bounded UTF-8 snapshot through a synced private sibling and atomic rename.
func (s *Store) Save(name, source string) error {
	if !validSource(source) {
		return fmt.Errorf("recovery draft must be valid UTF-8 up to 2 MiB")
	}
	if !validName(name) {
		return fmt.Errorf("invalid recovery draft name")
	}
	if err := s.ensureDirectory(); err != nil {
		return err
	}
	if _, err := s.Load(); err != nil {
		return fmt.Errorf("existing recovery draft must be resolved: %w", err)
	}
	draft := envelope{Version: 1, Name: name, Source: source, Digest: checksum(name, source)}
	data, err := json.Marshal(draft)
	if err != nil {
		return fmt.Errorf("encode recovery draft: %w", err)
	}
	f, err := s.ops.createTemp(s.dir, ".foldmark-draft-*")
	if err != nil {
		return fmt.Errorf("create recovery draft: %w", err)
	}
	defer s.ops.remove(f.Name())
	if err := s.ops.chmod(f, 0600); err != nil {
		_ = s.ops.close(f)
		return fmt.Errorf("protect recovery draft: %w", err)
	}
	if n, err := s.ops.write(f, data); err != nil || n != len(data) {
		_ = s.ops.close(f)
		if err == nil {
			err = io.ErrShortWrite
		}
		return fmt.Errorf("write recovery draft: %w", err)
	}
	if err := s.ops.sync(f); err != nil {
		_ = s.ops.close(f)
		return fmt.Errorf("sync recovery draft: %w", err)
	}
	if err := s.ops.close(f); err != nil {
		return fmt.Errorf("close recovery draft: %w", err)
	}
	path := filepath.Join(s.dir, draftFile)
	if info, err := os.Lstat(path); err == nil && !info.Mode().IsRegular() {
		return fmt.Errorf("recovery draft path is not a regular file")
	} else if err != nil && !os.IsNotExist(err) {
		return fmt.Errorf("inspect recovery draft: %w", err)
	}
	if err := s.ops.rename(f.Name(), path); err != nil {
		return fmt.Errorf("commit recovery draft: %w", err)
	}
	return s.ops.syncDir(s.dir)
}

// Load returns nil when no draft exists and refuses oversized, malformed or altered data.
func (s *Store) Load() (*Draft, error) {
	if err := s.inspectDirectory(); os.IsNotExist(err) {
		return nil, nil
	} else if err != nil {
		return nil, err
	}
	path := filepath.Join(s.dir, draftFile)
	info, err := os.Lstat(path)
	if os.IsNotExist(err) {
		return nil, nil
	}
	if err != nil {
		return nil, fmt.Errorf("inspect recovery draft: %w", err)
	}
	if !info.Mode().IsRegular() || info.Mode().Perm()&0077 != 0 || info.Size() > maxDraftBytes {
		return nil, fmt.Errorf("recovery draft is not a bounded regular file")
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, fmt.Errorf("open recovery draft: %w", err)
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil || !os.SameFile(info, opened) {
		return nil, fmt.Errorf("recovery draft changed while opening")
	}
	data, err := io.ReadAll(io.LimitReader(f, maxDraftBytes+1))
	if err != nil || len(data) > maxDraftBytes {
		return nil, fmt.Errorf("read bounded recovery draft: %v", err)
	}
	var entry envelope
	decoder := json.NewDecoder(bytes.NewReader(data))
	decoder.DisallowUnknownFields()
	if err := decoder.Decode(&entry); err != nil {
		return nil, fmt.Errorf("decode recovery draft: %w", err)
	}
	if err := decoder.Decode(new(any)); err != io.EOF {
		return nil, fmt.Errorf("recovery draft has trailing data")
	}
	if entry.Version != 1 || !validName(entry.Name) || !validSource(entry.Source) || entry.Digest != checksum(entry.Name, entry.Source) {
		return nil, fmt.Errorf("recovery draft failed integrity checks")
	}
	return &Draft{Name: entry.Name, Source: entry.Source}, nil
}

// Clear removes only Foldmark's draft and syncs its directory after a deliberate resolution.
func (s *Store) Clear() error {
	if err := s.inspectDirectory(); os.IsNotExist(err) {
		return nil
	} else if err != nil {
		return err
	}
	if err := s.ops.remove(filepath.Join(s.dir, draftFile)); err != nil {
		if os.IsNotExist(err) {
			return nil
		}
		return fmt.Errorf("remove recovery draft: %w", err)
	}
	return s.ops.syncDir(s.dir)
}

// ensureDirectory creates a private directory and rejects a preexisting symlink or open directory.
func (s *Store) ensureDirectory() error {
	if err := os.MkdirAll(s.dir, 0700); err != nil {
		return fmt.Errorf("create recovery directory: %w", err)
	}
	return s.inspectDirectory()
}

// inspectDirectory refuses symlinked or broadly readable draft storage.
func (s *Store) inspectDirectory() error {
	info, err := os.Lstat(s.dir)
	if err != nil || !info.IsDir() || info.Mode().Perm()&0077 != 0 {
		if os.IsNotExist(err) {
			return err
		}
		return fmt.Errorf("recovery directory must be private and regular")
	}
	return nil
}

// syncDirectory asks the filesystem to persist a committed directory entry.
func syncDirectory(dir string) error {
	f, err := os.Open(dir)
	if err != nil {
		return fmt.Errorf("open recovery directory: %w", err)
	}
	defer f.Close()
	if err := f.Sync(); err != nil {
		return fmt.Errorf("sync recovery directory: %w", err)
	}
	return nil
}

// validName limits display-only metadata and excludes paths and control characters.
func validName(name string) bool {
	if name == "" || len(name) > 255 || !utf8.ValidString(name) || filepath.Base(name) != name {
		return false
	}
	for _, r := range name {
		if r < 32 || r == 127 || r == '/' || r == '\\' {
			return false
		}
	}
	return true
}

// validSource uses the existing native document size and encoding policy.
func validSource(source string) bool {
	return utf8.ValidString(source) && len(source) <= documents.MaxBytes
}

// checksum binds source and display name without storing the original filesystem path.
func checksum(name, source string) string {
	sum := sha256.Sum256([]byte(name + "\x00" + source))
	return hex.EncodeToString(sum[:])
}
