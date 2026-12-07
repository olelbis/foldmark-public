// SPDX-License-Identifier: GPL-3.0-only
// Package documents preserves exact UTF-8 bytes behind one native editing session.
package documents

import (
	"bytes"
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"unicode/utf8"
)

// MaxBytes is the current memory and bridge bound, shared with the browser prototype.
const MaxBytes = 2 * 1024 * 1024

// Document is an acknowledged file operation, never a request to mark a newer buffer saved.
type Document struct {
	Name      string `json:"name"`
	Source    string `json:"source"`
	Cancelled bool   `json:"cancelled"`
	Reloaded  bool   `json:"reloaded"`
	Recovered bool   `json:"recovered"`
	// Template marks a chooser-selected source copied into a new, unsaved session.
	Template bool `json:"template"`
	// ImageLinksWarning asks the UI to review relative assets after a rescue save.
	ImageLinksWarning bool `json:"imageLinksWarning"`
}

// ConflictError retains the disk version observed during Save without exposing its path to the webview.
// The snapshot permits one explicit resolution only if the file and selected session stay unchanged.
type ConflictError struct {
	path     string
	baseline []byte
	observed []byte
	info     os.FileInfo
	missing  bool
}

// DirectoryAccessError asks the native host to obtain a folder grant before an
// atomic sibling write. The path is kept in Go and never sent to the webview.
type DirectoryAccessError struct {
	dir   string
	cause error
}

func (e *DirectoryAccessError) Error() string     { return "select the containing folder to save safely" }
func (e *DirectoryAccessError) Unwrap() error     { return e.cause }
func (e *DirectoryAccessError) Directory() string { return e.dir }

// Error gives a safe, actionable summary while the native host offers resolution choices.
func (c *ConflictError) Error() string {
	if c.missing {
		return "the file disappeared outside Foldmark"
	}
	return "the file changed outside Foldmark"
}

// Missing distinguishes a deleted file from a changed file for the native choice dialog.
func (c *ConflictError) Missing() bool { return c.missing }

// diskOps permits deterministic write-failure tests without replacing the storage policy.
type diskOps struct {
	createTemp func(string, string) (*os.File, error)
	write      func(*os.File, []byte) (int, error)
	sync       func(*os.File) error
	close      func(*os.File) error
	rename     func(string, string) error
	link       func(string, string) error
	chmod      func(*os.File, os.FileMode) error
}

// Session owns the selected path and last acknowledged bytes; it never receives browser paths.
type Session struct {
	mu           sync.Mutex
	path         string
	untitledName string
	baseline     []byte
	ops          diskOps
}

// NewSession creates an untitled session using standard-library disk operations.
func NewSession() *Session {
	return &Session{ops: diskOps{os.CreateTemp, (*os.File).Write, (*os.File).Sync, (*os.File).Close, os.Rename, os.Link, (*os.File).Chmod}}
}

// New forgets the current identity only after the caller has authorized replacement.
func (s *Session) New() Document {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.path = ""
	s.untitledName = ""
	s.baseline = nil
	return Document{Name: "Untitled.md"}
}

// Name suggests a filename without exposing the native path through the bridge.
func (s *Session) Name() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.path == "" {
		if s.untitledName != "" {
			return s.untitledName
		}
		return "Untitled.md"
	}
	return filepath.Base(s.path)
}

// RestoreName suggests a basename for Save without selecting an original filesystem path.
func (s *Session) RestoreName(name string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.path = ""
	s.untitledName = name
	s.baseline = nil
}

// HasPath distinguishes Save from the first save, which needs a native chooser.
func (s *Session) HasPath() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.path != ""
}

// Path is available only to the native host; the webview receives a basename.
func (s *Session) Path() string {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.path
}

// Open validates a selected regular UTF-8 file before replacing session identity.
func (s *Session) Open(path string) (Document, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	source, _, err := readDocument(path)
	if err != nil {
		return Document{}, fmt.Errorf("open document: %w", err)
	}
	s.path = path
	s.untitledName = ""
	s.baseline = bytes.Clone(source)
	return Document{Name: filepath.Base(path), Source: string(source)}, nil
}

// Save writes an exact source snapshot; an empty destination reuses the current path.
// A failed or cancelled save leaves identity and baseline unchanged. External changes
// return a snapshot token; only an explicit follow-up may replace or reload that version.
func (s *Session) Save(source, destination string) (Document, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if !utf8.ValidString(source) || len(source) > MaxBytes {
		return Document{}, fmt.Errorf("save requires valid UTF-8 up to 2 MiB")
	}
	if destination == "" {
		destination = s.path
	}
	if destination == "" {
		return Document{}, fmt.Errorf("choose a destination before saving")
	}
	if strings.ContainsRune(destination, '\x00') {
		return Document{}, fmt.Errorf("invalid destination")
	}
	current, info, err := readDocument(destination)
	exists := err == nil
	if err != nil && !os.IsNotExist(err) {
		return Document{}, fmt.Errorf("inspect save destination: %w", err)
	}
	if s.path != "" && sameDestination(destination, s.path) && (!exists || !bytes.Equal(current, s.baseline)) {
		return Document{}, &ConflictError{path: s.path, baseline: bytes.Clone(s.baseline), observed: bytes.Clone(current), info: info, missing: !exists}
	}
	return s.commit(source, destination, current, info, exists)
}

// SaveCopy refuses the selected original path even if it changed back during the chooser.
func (s *Session) SaveCopy(source, destination string) (Document, error) {
	if destination == "" {
		return Document{}, fmt.Errorf("choose a destination for the copy")
	}
	s.mu.Lock()
	same := s.path != "" && sameDestination(destination, s.path)
	s.mu.Unlock()
	if same {
		return Document{}, fmt.Errorf("choose a different filename for the copy")
	}
	return s.Save(source, destination)
}

// sameDestination recognizes the selected file through directory aliases and native case spelling.
// Parent identity also protects a deleted original: its file inode no longer exists.
// These inspections do not lock out later filesystem changes, just like readDocument.
func sameDestination(a, b string) bool {
	if filepath.Clean(a) == filepath.Clean(b) {
		return true
	}
	ai, ae := os.Lstat(a)
	bi, be := os.Lstat(b)
	if ae == nil && be == nil && os.SameFile(ai, bi) {
		return true
	}
	if filepath.Base(a) != filepath.Base(b) {
		return false
	}
	ad, ae := os.Stat(filepath.Dir(a))
	bd, be := os.Stat(filepath.Dir(b))
	return ae == nil && be == nil && os.SameFile(ad, bd)
}

// ResolveConflict reloads or explicitly replaces only the disk version shown to the user.
// A second external change, new file at a deleted path, or changed session aborts safely.
func (s *Session) ResolveConflict(source string, conflict *ConflictError, choice string) (Document, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if conflict == nil || conflict.path == "" || conflict.path != s.path || !bytes.Equal(conflict.baseline, s.baseline) {
		return Document{}, fmt.Errorf("the selected document changed; retry Save")
	}
	current, info, err := readDocument(s.path)
	exists := err == nil
	if err != nil && !os.IsNotExist(err) {
		return Document{}, fmt.Errorf("inspect conflicted file: %w", err)
	}
	if exists == conflict.missing || (exists && (!bytes.Equal(current, conflict.observed) || !os.SameFile(info, conflict.info))) {
		return Document{}, fmt.Errorf("the file changed again while choosing; retry Save")
	}
	if choice == "reload" {
		if !exists {
			return Document{}, fmt.Errorf("a missing file cannot be reloaded")
		}
		s.baseline = bytes.Clone(current)
		return Document{Name: filepath.Base(s.path), Source: string(current), Reloaded: true}, nil
	}
	if choice != "replace" {
		return Document{}, fmt.Errorf("unknown conflict resolution")
	}
	if !utf8.ValidString(source) || len(source) > MaxBytes {
		return Document{}, fmt.Errorf("save requires valid UTF-8 up to 2 MiB")
	}
	return s.commit(source, s.path, current, info, exists)
}

// commit atomically replaces an inspected destination and acknowledges only that source.
// The earlier inspection does not lock out a different process, so post-check races remain explicit.
func (s *Session) commit(source, destination string, current []byte, info os.FileInfo, exists bool) (Document, error) {
	mode := os.FileMode(0600)
	if exists {
		mode = info.Mode().Perm()
		if mode&0222 == 0 {
			return Document{}, fmt.Errorf("the selected file is read-only")
		}
	}
	if !exists || !bytes.Equal(current, []byte(source)) {
		if err := s.replace(destination, []byte(source), mode, exists); err != nil {
			return Document{}, fmt.Errorf("save document: %w", err)
		}
	}
	s.path = destination
	s.untitledName = ""
	s.baseline = []byte(source)
	return Document{Name: filepath.Base(destination), Source: source}, nil
}

// readDocument rejects symlinks/special files, bounds reads, and retains BOM/newlines verbatim.
// Opening is verified against lstat so a changed pathname cannot silently select another inode.
func readDocument(path string) ([]byte, os.FileInfo, error) {
	info, err := os.Lstat(path)
	if err != nil {
		return nil, nil, err
	}
	if !info.Mode().IsRegular() {
		return nil, nil, fmt.Errorf("select a regular file, not a symlink or special file")
	}
	if info.Size() > MaxBytes {
		return nil, nil, fmt.Errorf("documents up to 2 MiB are supported")
	}
	f, err := os.Open(path)
	if err != nil {
		return nil, nil, err
	}
	defer f.Close()
	opened, err := f.Stat()
	if err != nil {
		return nil, nil, err
	}
	if !os.SameFile(info, opened) {
		return nil, nil, fmt.Errorf("the selected file changed while opening")
	}
	data, err := io.ReadAll(io.LimitReader(f, MaxBytes+1))
	if err != nil {
		return nil, nil, err
	}
	if len(data) > MaxBytes || !utf8.Valid(data) {
		return nil, nil, fmt.Errorf("documents must be valid UTF-8 up to 2 MiB")
	}
	return data, opened, nil
}

// replace prepares and syncs a private sibling before touching the destination.
// New paths use an exclusive hard link to avoid overwriting a concurrently created file.
// Existing files use rename on the same filesystem; mode bits are preserved, not extended metadata.
func (s *Session) replace(path string, source []byte, mode os.FileMode, exists bool) error {
	f, err := s.ops.createTemp(filepath.Dir(path), ".foldmark-*")
	if err != nil {
		if errors.Is(err, os.ErrPermission) {
			return &DirectoryAccessError{dir: filepath.Dir(path), cause: err}
		}
		return err
	}
	defer os.Remove(f.Name())
	closed := false
	defer func() {
		if !closed {
			_ = f.Close()
		}
	}()
	if err = s.ops.chmod(f, mode); err != nil {
		return err
	}
	n, err := s.ops.write(f, source)
	if err != nil {
		return err
	}
	if n != len(source) {
		return io.ErrShortWrite
	}
	if err = s.ops.sync(f); err != nil {
		return err
	}
	if err = s.ops.close(f); err != nil {
		return err
	}
	closed = true
	if exists {
		return s.ops.rename(f.Name(), path)
	}
	return s.ops.link(f.Name(), path)
}
