// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"errors"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"unicode/utf8"
)

// ExportResult acknowledges only a file committed to the chosen destination.
type ExportResult struct {
	Name      string `json:"name"`
	Cancelled bool   `json:"cancelled"`
}

// BuildIdentifier names the exact app build in the generated-from footer.
func (s *Shell) BuildIdentifier() string {
	return Version + " (build " + BuildNumber + "; " + buildRevision + ")"
}

// ExportHTML writes a standalone copy without changing the selected Markdown session.
// The webview supplies rendered content, never a filesystem path; the chooser owns that.
func (s *Shell) ExportHTML(html string) (ExportResult, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	if s.host.SaveHTML == nil {
		return ExportResult{}, fmt.Errorf("native HTML export is unavailable")
	}
	const documentStart = "<!doctype html>"
	if !utf8.ValidString(html) || len(html) > 48*1024*1024 || len(html) < len(documentStart) || !strings.EqualFold(html[:len(documentStart)], documentStart) {
		return ExportResult{}, fmt.Errorf("generated HTML is invalid or too large")
	}
	name := strings.TrimSuffix(s.documents.Name(), filepath.Ext(s.documents.Name())) + ".html"
	path, err := s.host.SaveHTML(s.context(), name)
	if err != nil {
		return ExportResult{}, fmt.Errorf("export dialog: %w", safeNativeFileError(err))
	}
	if path == "" {
		return ExportResult{Cancelled: true}, nil
	}
	if !strings.EqualFold(filepath.Ext(path), ".html") {
		return ExportResult{}, fmt.Errorf("choose an .html filename")
	}
	previous, err := os.Lstat(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return ExportResult{}, fmt.Errorf("inspect HTML destination: %w", safeNativeFileError(err))
	}
	if err == nil {
		if !previous.Mode().IsRegular() {
			return ExportResult{}, fmt.Errorf("HTML destination must be a regular file")
		}
		if previous.Mode().Perm()&0222 == 0 {
			return ExportResult{}, fmt.Errorf("HTML destination is read-only")
		}
		if s.host.ConfirmHTMLReplace == nil {
			return ExportResult{}, fmt.Errorf("HTML replacement confirmation is unavailable")
		}
		approved, confirmErr := s.host.ConfirmHTMLReplace(s.context(), filepath.Base(path))
		if confirmErr != nil {
			return ExportResult{}, fmt.Errorf("HTML replacement dialog: %w", safeNativeFileError(confirmErr))
		}
		if !approved {
			return ExportResult{Cancelled: true}, nil
		}
	}
	if err := writeExportCopy(path, []byte(html), previous); err != nil {
		return ExportResult{}, fmt.Errorf("export HTML: %w", safeNativeFileError(err))
	}
	return ExportResult{Name: filepath.Base(path)}, nil
}

// ExportPDF paginates the same inert standalone HTML used by Export HTML.
// The chooser and replacement confirmation stay native; rendering failure
// cannot change the old destination or the Markdown document.
func (s *Shell) ExportPDF(html string) (ExportResult, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	if s.host.SavePDF == nil || s.host.RenderPDF == nil {
		return ExportResult{}, fmt.Errorf("native PDF export is unavailable")
	}
	const documentStart = "<!doctype html>"
	if !utf8.ValidString(html) || len(html) > 48*1024*1024 || len(html) < len(documentStart) || !strings.EqualFold(html[:len(documentStart)], documentStart) {
		return ExportResult{}, fmt.Errorf("generated HTML is invalid or too large")
	}
	name := strings.TrimSuffix(s.documents.Name(), filepath.Ext(s.documents.Name())) + ".pdf"
	path, err := s.host.SavePDF(s.context(), name)
	if err != nil {
		return ExportResult{}, fmt.Errorf("PDF export dialog: %w", safeNativeFileError(err))
	}
	if path == "" {
		return ExportResult{Cancelled: true}, nil
	}
	if !strings.EqualFold(filepath.Ext(path), ".pdf") {
		return ExportResult{}, fmt.Errorf("choose a .pdf filename")
	}
	previous, err := os.Lstat(path)
	if err != nil && !errors.Is(err, os.ErrNotExist) {
		return ExportResult{}, fmt.Errorf("inspect PDF destination: %w", safeNativeFileError(err))
	}
	if err == nil {
		if !previous.Mode().IsRegular() {
			return ExportResult{}, fmt.Errorf("PDF destination must be a regular file")
		}
		if previous.Mode().Perm()&0222 == 0 {
			return ExportResult{}, fmt.Errorf("PDF destination is read-only")
		}
		if s.host.ConfirmPDFReplace == nil {
			return ExportResult{}, fmt.Errorf("PDF replacement confirmation is unavailable")
		}
		approved, confirmErr := s.host.ConfirmPDFReplace(s.context(), filepath.Base(path))
		if confirmErr != nil {
			return ExportResult{}, fmt.Errorf("PDF replacement dialog: %w", safeNativeFileError(confirmErr))
		}
		if !approved {
			return ExportResult{Cancelled: true}, nil
		}
	}
	data, err := s.host.RenderPDF(html)
	if err != nil {
		return ExportResult{}, fmt.Errorf("render PDF: %w", safeNativeFileError(err))
	}
	if len(data) < 8 || len(data) > 64*1024*1024 || string(data[:5]) != "%PDF-" {
		return ExportResult{}, fmt.Errorf("PDF renderer returned invalid output")
	}
	if err := writeExportCopy(path, data, previous); err != nil {
		return ExportResult{}, fmt.Errorf("export PDF: %w", safeNativeFileError(err))
	}
	return ExportResult{Name: filepath.Base(path)}, nil
}

// Write in the destination folder and replace only the file approved by the chooser.
// A failed write leaves the previous export intact; symlinks are never followed.
func writeExportCopy(path string, content []byte, previous os.FileInfo) error {
	temporary, err := os.CreateTemp(filepath.Dir(path), ".foldmark-export-*")
	if err != nil {
		return err
	}
	defer os.Remove(temporary.Name())
	mode := os.FileMode(0600)
	if previous != nil {
		mode = previous.Mode().Perm()
	}
	if err := temporary.Chmod(mode); err != nil {
		_ = temporary.Close()
		return err
	}
	n, err := temporary.Write(content)
	if err != nil {
		_ = temporary.Close()
		return err
	}
	if n != len(content) {
		_ = temporary.Close()
		return io.ErrShortWrite
	}
	if err := temporary.Sync(); err != nil {
		_ = temporary.Close()
		return err
	}
	if err := temporary.Close(); err != nil {
		return err
	}
	current, err := os.Lstat(path)
	if previous == nil && !errors.Is(err, os.ErrNotExist) {
		return fmt.Errorf("HTML destination appeared after selection")
	}
	if previous != nil && (err != nil || !os.SameFile(previous, current) || !previous.ModTime().Equal(current.ModTime()) || previous.Size() != current.Size()) {
		return fmt.Errorf("HTML destination changed after confirmation")
	}
	if previous == nil {
		return os.Link(temporary.Name(), path)
	}
	return os.Rename(temporary.Name(), path)
}
