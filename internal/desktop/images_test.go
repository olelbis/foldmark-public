// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"encoding/base64"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// A one-pixel PNG is enough to exercise actual copy and data-URL resolution.
const tinyPNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg=="

func TestImageImportAndResolve(t *testing.T) {
	s := fileShell()
	if _, err := s.ImportImage(); err == nil || !strings.Contains(err.Error(), "save the Markdown") {
		t.Fatalf("untitled image insertion: %v", err)
	}
	dir := t.TempDir()
	document := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(document, []byte("# Notes\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	input := filepath.Join(t.TempDir(), "Example image.png")
	data, _ := base64.StdEncoding.DecodeString(tinyPNG)
	if err := os.WriteFile(input, data, 0600); err != nil {
		t.Fatal(err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return input, nil }
	first, err := s.ImportImage()
	if err != nil || first.Path != "images/example-image.png" {
		t.Fatalf("first import: %+v %v", first, err)
	}
	second, err := s.ImportImage()
	if err != nil || second.Path != "images/example-image-2.png" {
		t.Fatalf("collision: %+v %v", second, err)
	}
	encoded, err := s.ResolveImage(first.Path)
	if err != nil || encoded != "data:image/png;base64,"+tinyPNG {
		t.Fatalf("resolved image: %v %q", err, encoded)
	}
	missing, err := s.ResolveImage("images/missing.png")
	if err != nil || missing != "" {
		t.Fatalf("missing image: %q %v", missing, err)
	}
	for _, value := range []string{"../secret.png", "/tmp/secret.png", "images/../secret.png", "images/%2e%2e/secret.png", "images\\secret.png"} {
		if _, err := s.ResolveImage(value); err == nil {
			t.Errorf("accepted unsafe image path %q", value)
		}
	}
	if err := os.Symlink(input, filepath.Join(dir, "images", "linked.png")); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ResolveImage("images/linked.png"); err == nil {
		t.Fatal("followed image symlink")
	}
	// Moving the containing folder preserves the relative reference.
	moved := filepath.Join(t.TempDir(), "moved")
	if err := os.Rename(dir, moved); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(filepath.Join(moved, "notes.md")); err != nil {
		t.Fatal(err)
	}
	if value, err := s.ResolveImage(first.Path); err != nil || value != encoded {
		t.Fatalf("moved folder: %v", err)
	}
}

func TestImageImportRejectsInvalidAndSaveAsAcrossFolders(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	document := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(document, []byte("![Example](images/example.png)"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	input := filepath.Join(t.TempDir(), "fake.png")
	if err := os.WriteFile(input, []byte("<script>unsafe</script>"), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return input, nil }
	if _, err := s.ImportImage(); err == nil {
		t.Fatal("accepted fake PNG")
	}
	if _, err := os.Stat(filepath.Join(dir, "images")); !os.IsNotExist(err) {
		t.Fatal("invalid import created asset folder")
	}
	s.host.Save = func(context.Context, string) (string, error) { return filepath.Join(t.TempDir(), "copy.md"), nil }
	if _, err := s.SaveDocument("![Example](images/example.png)", true); err == nil || !strings.Contains(err.Error(), "images use relative paths") {
		t.Fatalf("cross-folder Save As did not warn: %v", err)
	}
}

func TestImageImportRejectsUnsafeSourcesAndDestinations(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	document := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(document, []byte("# Notes\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ImportImage(); err == nil || !strings.Contains(err.Error(), "chooser") {
		t.Fatalf("missing chooser: %v", err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return "", nil }
	if result, err := s.ImportImage(); err != nil || !result.Cancelled {
		t.Fatalf("cancelled import: %+v %v", result, err)
	}

	sourceDir := t.TempDir()
	image := filepath.Join(sourceDir, "safe.png")
	data, _ := base64.StdEncoding.DecodeString(tinyPNG)
	if err := os.WriteFile(image, data, 0600); err != nil {
		t.Fatal(err)
	}
	link := filepath.Join(sourceDir, "linked.png")
	if err := os.Symlink(image, link); err != nil {
		t.Fatal(err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return link, nil }
	if _, err := s.ImportImage(); err == nil || !strings.Contains(err.Error(), "regular") {
		t.Fatalf("symlink source accepted: %v", err)
	}

	large := filepath.Join(sourceDir, "large.png")
	if err := os.WriteFile(large, make([]byte, maxImageBytes+1), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return large, nil }
	if _, err := s.ImportImage(); err == nil || !strings.Contains(err.Error(), "8 MiB") {
		t.Fatalf("oversized source accepted: %v", err)
	}

	images := filepath.Join(dir, "images")
	if err := os.Symlink(t.TempDir(), images); err != nil {
		t.Fatal(err)
	}
	s.host.OpenImage = func(context.Context) (string, error) { return image, nil }
	if _, err := s.ImportImage(); err == nil || !strings.Contains(err.Error(), "real directory") {
		t.Fatalf("symlink asset folder accepted: %v", err)
	}
}

func TestImageResolveRejectsInvalidFiles(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	if _, err := s.ResolveImage("images/missing.png"); err != nil {
		t.Fatalf("untitled document: %v", err)
	}
	document := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(document, []byte("# Notes\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	images := filepath.Join(dir, "images")
	if err := os.Mkdir(images, 0700); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(images, "fake.png"), []byte("<script>not an image</script>"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ResolveImage("images/fake.png"); err == nil || !strings.Contains(err.Error(), "unsupported") {
		t.Fatalf("invalid image resolved: %v", err)
	}
	if err := os.WriteFile(filepath.Join(images, "large.png"), make([]byte, maxImageBytes+1), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.ResolveImage("images/large.png"); err == nil || !strings.Contains(err.Error(), "8 MiB") {
		t.Fatalf("oversized image resolved: %v", err)
	}
	if _, err := s.ResolveImage("images/fake.png/child"); err == nil || !strings.Contains(err.Error(), "not a directory") {
		t.Fatalf("file used as directory: %v", err)
	}
}

func TestImageResolveAcceptsSafeMarkdownPathForms(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	document := filepath.Join(dir, "notes.md")
	if err := os.WriteFile(document, []byte("# Notes\n"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	if err := os.Mkdir(filepath.Join(dir, "images"), 0700); err != nil {
		t.Fatal(err)
	}
	data, _ := base64.StdEncoding.DecodeString(tinyPNG)
	if err := os.WriteFile(filepath.Join(dir, "images", "my pic.png"), data, 0600); err != nil {
		t.Fatal(err)
	}
	for _, relative := range []string{"./images/my pic.png", "images/my%20pic.png", "./images/my%20pic.png"} {
		resolved, err := s.ResolveImage(relative)
		if err != nil || resolved != "data:image/png;base64,"+tinyPNG {
			t.Errorf("resolve %q: %v %q", relative, err, resolved)
		}
	}
	for _, relative := range []string{"images/%2e%2e/secret.png", "images%2fsecret.png", "images/%5csecret.png", "images/%252e%252e/secret.png"} {
		if _, err := s.ResolveImage(relative); err == nil {
			t.Errorf("accepted unsafe encoding %q", relative)
		}
	}
}

func TestImageSaveRescueAfterFolderMove(t *testing.T) {
	s := fileShell()
	base := t.TempDir()
	original := filepath.Join(base, "project")
	if err := os.Mkdir(original, 0700); err != nil {
		t.Fatal(err)
	}
	source := "# Notes\n\n![Diagram](images/diagram.png)\n"
	document := filepath.Join(original, "notes.md")
	if err := os.WriteFile(document, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(base, "project-renamed")
	if err := os.Rename(original, moved); err != nil {
		t.Fatal(err)
	}
	destination := filepath.Join(moved, "rescue.md")
	s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
	updated := source + "Unsaved work.\n"
	saved, err := s.SaveDocument(updated, true)
	if err != nil || !saved.ImageLinksWarning {
		t.Fatalf("rescue save: %+v %v", saved, err)
	}
	if actual, err := os.ReadFile(destination); err != nil || string(actual) != updated {
		t.Fatalf("rescue contents: %q %v", actual, err)
	}
	if actual, err := os.ReadFile(filepath.Join(moved, "notes.md")); err != nil || string(actual) != source {
		t.Fatalf("original contents: %q %v", actual, err)
	}
	if s.documents.Path() != destination {
		t.Fatalf("session path: %q", s.documents.Path())
	}
}

func TestImageSaveRescueDoesNotReplaceMovedOriginal(t *testing.T) {
	s := fileShell()
	base := t.TempDir()
	original := filepath.Join(base, "project")
	if err := os.Mkdir(original, 0700); err != nil {
		t.Fatal(err)
	}
	source := "![Diagram](images/diagram.png)\n"
	document := filepath.Join(original, "notes.md")
	if err := os.WriteFile(document, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(base, "moved")
	if err := os.Rename(original, moved); err != nil {
		t.Fatal(err)
	}
	destination := filepath.Join(moved, "notes.md")
	s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
	if _, err := s.SaveDocument(source+"Unsaved work.\n", true); err == nil || !strings.Contains(err.Error(), "new filename") {
		t.Fatalf("existing rescue destination accepted: %v", err)
	}
	if actual, err := os.ReadFile(destination); err != nil || string(actual) != source {
		t.Fatalf("moved original changed: %q %v", actual, err)
	}
}

func TestImageSaveCopyRescueAfterFolderMove(t *testing.T) {
	s := fileShell()
	base := t.TempDir()
	original := filepath.Join(base, "project")
	if err := os.Mkdir(original, 0700); err != nil {
		t.Fatal(err)
	}
	source := "![Diagram](images/diagram.png)\n"
	document := filepath.Join(original, "notes.md")
	if err := os.WriteFile(document, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	moved := filepath.Join(base, "moved")
	if err := os.Rename(original, moved); err != nil {
		t.Fatal(err)
	}
	destination := filepath.Join(moved, "rescue.md")
	s.host.ConfirmConflict = func(_ context.Context, missing bool) (string, error) {
		if !missing {
			t.Fatal("expected missing original")
		}
		return "copy", nil
	}
	s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
	updated := source + "Keep this edit.\n"
	saved, err := s.SaveDocument(updated, false)
	if err != nil || !saved.ImageLinksWarning || s.documents.Path() != destination {
		t.Fatalf("Save Copy rescue: %+v %v", saved, err)
	}
	if actual, err := os.ReadFile(destination); err != nil || string(actual) != updated {
		t.Fatalf("rescue contents: %q %v", actual, err)
	}
}

func TestImageSaveAsOnlyBlocksRelativeImageReferences(t *testing.T) {
	for name, source := range map[string]string{
		"remote":      "![CI](https://example.com/badge.png)\n",
		"inline code": "Use `![alt](images/example.png)` for images.\n",
		"fenced code": "```md\n![alt](images/example.png)\n```\n",
		"plain text":  "Wow![1]\n",
	} {
		t.Run(name, func(t *testing.T) {
			s := fileShell()
			original := filepath.Join(t.TempDir(), "original.md")
			if err := os.WriteFile(original, []byte(source), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.documents.Open(original); err != nil {
				t.Fatal(err)
			}
			destination := filepath.Join(t.TempDir(), "copy.md")
			s.host.Save = func(context.Context, string) (string, error) { return destination, nil }
			result, err := s.SaveDocument(source, true)
			if err != nil || result.ImageLinksWarning {
				t.Fatalf("Save As %q: %+v %v", name, result, err)
			}
			if actual, err := os.ReadFile(destination); err != nil || string(actual) != source {
				t.Fatalf("copied source: %q %v", actual, err)
			}
		})
	}
}

func TestRelativeImageReferenceGuard(t *testing.T) {
	for _, sample := range []struct {
		name, source string
		guard        bool
	}{
		{"local", "![diagram](images/diagram.png)", true},
		{"nested label", "![a [b]](images/diagram.png)", true},
		{"reference", "![diagram][asset]\n\n[asset]: images/diagram.png", true},
		{"remote reference", "![CI][badge]\n\n[badge]: https://example.com/badge.png", false},
		{"remote collapsed reference", "![CI][]\n\n[CI]: https://example.com/badge.png", false},
		{"unresolved reference", "![diagram][asset]", true},
		{"shortcut reference", "![diagram]\n\n[diagram]: images/diagram.png", true},
		{"shortcut remote reference", "![CI]\n\n[CI]: https://example.com/badge.png", false},
		{"remote", "![CI](https://example.com/badge.png)", false},
		{"code span", "`![diagram](images/diagram.png)`", false},
		{"unclosed code tick", "`![diagram](images/diagram.png)", true},
		{"fenced code", "~~~md\n![diagram](images/diagram.png)\n~~~", false},
		{"escaped image", `\![diagram](images/diagram.png)`, false},
		{"unclosed label", "![diagram", false},
		{"plain text", "Wow![1]", false},
	} {
		t.Run(sample.name, func(t *testing.T) {
			if actual := hasRelativeImageReference(sample.source); actual != sample.guard {
				t.Fatalf("guard %q: got %t, want %t", sample.source, actual, sample.guard)
			}
		})
	}
}
