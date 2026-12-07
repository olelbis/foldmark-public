// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

const exportFixture = "<!doctype html><html><body>Café 🦊</body></html>\n"

// TestBuildIdentifierIncludesVersionAndRevision keeps export provenance aligned with numbered app builds.
func TestBuildIdentifierIncludesVersionAndRevision(t *testing.T) {
	identifier := fileShell().BuildIdentifier()
	if !strings.Contains(identifier, Version) || !strings.Contains(identifier, buildRevision) || !strings.Contains(identifier, "build "+BuildNumber+";") {
		t.Fatalf("build provenance is incomplete: %q", identifier)
	}
}

func TestExportPDFWritesOnlyChooserDestination(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	markdown := filepath.Join(dir, "runbook.md")
	if err := os.WriteFile(markdown, []byte("# original\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(markdown); err != nil {
		t.Fatal(err)
	}
	path := filepath.Join(dir, "runbook.pdf")
	s.host.SavePDF = func(_ context.Context, name string) (string, error) {
		if name != "runbook.pdf" {
			t.Fatalf("suggested name: %q", name)
		}
		return path, nil
	}
	s.host.RenderPDF = func(html string) ([]byte, error) {
		if html != exportFixture {
			t.Fatalf("render input changed: %q", html)
		}
		return []byte("%PDF-1.7\ncontent"), nil
	}
	result, err := s.ExportPDF(exportFixture)
	if err != nil || result.Cancelled || result.Name != "runbook.pdf" {
		t.Fatalf("export: %+v %v", result, err)
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "%PDF-1.7\ncontent" {
		t.Fatalf("PDF bytes: %q %v", data, err)
	}
	data, err = os.ReadFile(markdown)
	if err != nil || string(data) != "# original\n" || s.documents.Path() != markdown {
		t.Fatal("export changed Markdown")
	}
}

func TestExportPDFFailurePreservesExistingDestination(t *testing.T) {
	s := fileShell()
	path := filepath.Join(t.TempDir(), "copy.pdf")
	if err := os.WriteFile(path, []byte("old PDF"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SavePDF = func(context.Context, string) (string, error) { return path, nil }
	s.host.ConfirmPDFReplace = func(context.Context, string) (bool, error) { return true, nil }
	s.host.RenderPDF = func(string) ([]byte, error) { return nil, errors.New("print failed") }
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("render failure accepted")
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "old PDF" {
		t.Fatalf("old PDF changed: %q %v", data, err)
	}
	s.host.RenderPDF = func(string) ([]byte, error) { return []byte("not a PDF"), nil }
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("invalid PDF accepted")
	}
	s.host.ConfirmPDFReplace = func(context.Context, string) (bool, error) { return false, nil }
	result, err := s.ExportPDF(exportFixture)
	if err != nil || !result.Cancelled {
		t.Fatalf("cancel: %+v %v", result, err)
	}
}

func TestExportPDFRejectsInvalidInputAndUnsafeDestinations(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	path := filepath.Join(dir, "copy.pdf")
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("missing native host accepted")
	}
	s.host.SavePDF = func(context.Context, string) (string, error) {
		t.Fatal("invalid HTML opened the chooser")
		return "", nil
	}
	s.host.RenderPDF = func(string) ([]byte, error) { return []byte("%PDF-1.7\ncontent"), nil }
	for _, invalid := range []string{"<script>bad()</script>", "<!doctype html>\xff"} {
		if _, err := s.ExportPDF(invalid); err == nil {
			t.Fatalf("invalid HTML accepted: %q", invalid)
		}
	}
	s.host.SavePDF = func(context.Context, string) (string, error) { return "", nil }
	if result, err := s.ExportPDF(exportFixture); err != nil || !result.Cancelled {
		t.Fatalf("chooser cancellation: %+v %v", result, err)
	}
	s.host.SavePDF = func(context.Context, string) (string, error) { return filepath.Join(dir, "copy.md"), nil }
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("non-PDF destination accepted")
	}
	if err := os.Symlink(filepath.Join(dir, "target"), path); err != nil {
		t.Fatal(err)
	}
	s.host.SavePDF = func(context.Context, string) (string, error) { return path, nil }
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("symlink destination accepted")
	}
}

func TestExportPDFReplacementRequiresConfirmationAndPreservesOldFile(t *testing.T) {
	s := fileShell()
	path := filepath.Join(t.TempDir(), "copy.pdf")
	if err := os.WriteFile(path, []byte("old PDF"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SavePDF = func(context.Context, string) (string, error) { return path, nil }
	s.host.RenderPDF = func(string) ([]byte, error) { return []byte("%PDF-1.7\nnew"), nil }
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("replacement without confirmation accepted")
	}
	s.host.ConfirmPDFReplace = func(context.Context, string) (bool, error) {
		return false, errors.New("dialog unavailable")
	}
	if _, err := s.ExportPDF(exportFixture); err == nil {
		t.Fatal("confirmation error accepted")
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "old PDF" {
		t.Fatalf("old PDF changed: %q %v", data, err)
	}
}

func TestExportHTMLKeepsMarkdownIdentity(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	markdown := filepath.Join(dir, "runbook.md")
	if err := os.WriteFile(markdown, []byte("# original\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(markdown); err != nil {
		t.Fatal(err)
	}
	export := filepath.Join(dir, "runbook.html")
	s.host.SaveHTML = func(_ context.Context, name string) (string, error) {
		if name != "runbook.html" {
			t.Fatalf("suggested name: %q", name)
		}
		return export, nil
	}
	result, err := s.ExportHTML(exportFixture)
	if err != nil || result.Cancelled || result.Name != "runbook.html" {
		t.Fatalf("export: %+v %v", result, err)
	}
	data, err := os.ReadFile(export)
	if err != nil || string(data) != exportFixture {
		t.Fatalf("HTML bytes: %q %v", data, err)
	}
	data, err = os.ReadFile(markdown)
	if err != nil || string(data) != "# original\n" || s.documents.Path() != markdown {
		t.Fatal("export changed the Markdown original")
	}
}

func TestExportHTMLCancellationAndReplacement(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	path := filepath.Join(dir, "copy.html")
	s.host.SaveHTML = func(context.Context, string) (string, error) { return "", nil }
	result, err := s.ExportHTML(exportFixture)
	if err != nil || !result.Cancelled {
		t.Fatalf("chooser cancellation: %+v %v", result, err)
	}
	if err := os.WriteFile(path, []byte("previous"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return path, nil }
	s.host.ConfirmHTMLReplace = func(context.Context, string) (bool, error) { return false, nil }
	result, err = s.ExportHTML(exportFixture)
	if err != nil || !result.Cancelled {
		t.Fatalf("replace cancellation: %+v %v", result, err)
	}
	data, _ := os.ReadFile(path)
	if string(data) != "previous" {
		t.Fatal("cancel replaced existing export")
	}
	s.host.ConfirmHTMLReplace = func(_ context.Context, name string) (bool, error) {
		if name != "copy.html" {
			t.Fatalf("replacement name: %q", name)
		}
		return true, nil
	}
	if _, err := s.ExportHTML(exportFixture); err != nil {
		t.Fatal(err)
	}
	data, _ = os.ReadFile(path)
	if string(data) != exportFixture {
		t.Fatal("confirmed replacement failed")
	}
}

func TestExportHTMLRejectsUnsafeDestinationAndOutput(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	path := filepath.Join(dir, "copy.html")
	if _, err := s.ExportHTML(exportFixture); err == nil {
		t.Fatal("missing native chooser accepted")
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { t.Fatal("invalid HTML opened chooser"); return "", nil }
	for _, invalid := range []string{"<script>bad()</script>", "<!doctype html>\xff", "<!doctype html>" + strings.Repeat("x", 48*1024*1024)} {
		if _, err := s.ExportHTML(invalid); err == nil {
			t.Fatal("invalid HTML accepted")
		}
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return filepath.Join(dir, "copy.md"), nil }
	if _, err := s.ExportHTML(exportFixture); err == nil {
		t.Fatal("non-HTML path accepted")
	}
	if err := os.Symlink(filepath.Join(dir, "target"), path); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return path, nil }
	if _, err := s.ExportHTML(exportFixture); err == nil {
		t.Fatal("symlink destination accepted")
	}
}

func TestExportHTMLStopsWhenConfirmedFileChanges(t *testing.T) {
	s := fileShell()
	path := filepath.Join(t.TempDir(), "copy.html")
	if err := os.WriteFile(path, []byte("before"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return path, nil }
	s.host.ConfirmHTMLReplace = func(context.Context, string) (bool, error) {
		if err := os.WriteFile(path, []byte("changed outside"), 0600); err != nil {
			t.Fatal(err)
		}
		return true, nil
	}
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "changed after confirmation") {
		t.Fatalf("external change was replaced: %v", err)
	}
	content, err := os.ReadFile(path)
	if err != nil || string(content) != "changed outside" {
		t.Fatalf("external content lost: %q %v", content, err)
	}
}

func TestExportHTMLChooserAndReplacementFailuresPreserveDestination(t *testing.T) {
	s := fileShell()
	path := filepath.Join(t.TempDir(), "copy.html")
	s.host.SaveHTML = func(context.Context, string) (string, error) { return "", errors.New("chooser unavailable") }
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "export dialog") {
		t.Fatalf("chooser error was lost: %v", err)
	}
	if err := os.WriteFile(path, []byte("previous"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return path, nil }
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "confirmation is unavailable") {
		t.Fatalf("replacement without confirmation was accepted: %v", err)
	}
	s.host.ConfirmHTMLReplace = func(context.Context, string) (bool, error) { return false, errors.New("dialog unavailable") }
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "replacement dialog") {
		t.Fatalf("replacement dialog error was lost: %v", err)
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "previous" {
		t.Fatalf("failed dialog replaced the old HTML: %q %v", data, err)
	}
}

func TestWriteHTMLCopyDoesNotReplaceNewlyAppearedDestination(t *testing.T) {
	path := filepath.Join(t.TempDir(), "copy.html")
	if err := os.WriteFile(path, []byte("another writer"), 0600); err != nil {
		t.Fatal(err)
	}
	if err := writeExportCopy(path, []byte(exportFixture), nil); err == nil || !strings.Contains(err.Error(), "appeared after selection") {
		t.Fatalf("concurrent destination was replaced: %v", err)
	}
	data, err := os.ReadFile(path)
	if err != nil || string(data) != "another writer" {
		t.Fatalf("concurrent content was lost: %q %v", data, err)
	}
}

func TestExportHTMLRejectsReadOnlyAndUnavailableDestination(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	readOnly := filepath.Join(dir, "read-only.html")
	if err := os.WriteFile(readOnly, []byte("keep"), 0400); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return readOnly, nil }
	s.host.ConfirmHTMLReplace = func(context.Context, string) (bool, error) {
		t.Fatal("read-only file reached replacement confirmation")
		return false, nil
	}
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "read-only") {
		t.Fatalf("read-only export was accepted: %v", err)
	}
	if data, err := os.ReadFile(readOnly); err != nil || string(data) != "keep" {
		t.Fatalf("read-only content changed: %q %v", data, err)
	}

	parentFile := filepath.Join(dir, "parent-file")
	if err := os.WriteFile(parentFile, []byte("keep parent"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.SaveHTML = func(context.Context, string) (string, error) { return filepath.Join(parentFile, "copy.html"), nil }
	if _, err := s.ExportHTML(exportFixture); err == nil || !strings.Contains(err.Error(), "inspect HTML destination") {
		t.Fatalf("unavailable export directory was accepted: %v", err)
	}
}

func TestWriteHTMLCopyFailsBeforeCreatingOutputInMissingDirectory(t *testing.T) {
	path := filepath.Join(t.TempDir(), "missing", "copy.html")
	if err := writeExportCopy(path, []byte(exportFixture), nil); err == nil {
		t.Fatal("export created an unapproved parent directory")
	}
	if _, err := os.Lstat(path); !errors.Is(err, os.ErrNotExist) {
		t.Fatalf("failed export left a destination: %v", err)
	}
}
