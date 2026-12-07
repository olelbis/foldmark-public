// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/olelbis/foldmark-public/internal/documents"
	"github.com/olelbis/foldmark-public/internal/recovery"
	"github.com/wailsapp/wails/v2/pkg/options"
)

// fileShell creates a ready, isolated host without opening native dialogs in unit tests.
func fileShell() *Shell {
	return &Shell{documents: documents.NewSession(), ctx: context.Background()}
}

func TestSaveFailureDoesNotExposeNativePath(t *testing.T) {
	s := fileShell()
	base := t.TempDir()
	original := filepath.Join(base, "project")
	if err := os.Mkdir(original, 0700); err != nil {
		t.Fatal(err)
	}
	document := filepath.Join(original, "notes.md")
	if err := os.WriteFile(document, []byte("Before"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(document); err != nil {
		t.Fatal(err)
	}
	if err := os.Rename(original, filepath.Join(base, "moved")); err != nil {
		t.Fatal(err)
	}
	s.host.ConfirmConflict = func(context.Context, bool) (string, error) { return "replace", nil }
	if _, err := s.SaveDocument("After", false); err == nil || strings.Contains(err.Error(), base) {
		t.Fatalf("path-bearing save error: %v", err)
	}
}

func TestNativeLinkErrorRedactsBothSelectedPaths(t *testing.T) {
	oldPath := "/private/tmp/private-document.md"
	newPath := "/private/tmp/private-copy.md"
	err := safeNativeFileError(&os.LinkError{Op: "rename", Old: oldPath, New: newPath, Err: os.ErrPermission})
	if err == nil || strings.Contains(err.Error(), oldPath) || strings.Contains(err.Error(), newPath) {
		t.Fatalf("native paths leaked to the webview: %v", err)
	}
	if !strings.Contains(err.Error(), "selected file") {
		t.Fatalf("redacted error lost useful context: %v", err)
	}
}

// TestNativeFileCommands verifies dialog selection, exact writes, cancellation and session identity.
func TestNativeFileCommands(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	path := filepath.Join(dir, "first.md")
	source := "\ufeff# Café 🦊\r\nПривет 日本語 中文 العربية\n"
	s.host.Save = func(context.Context, string) (string, error) { return path, nil }
	saved, err := s.SaveDocument(source, false)
	if err != nil || saved.Source != source || saved.Name != "first.md" {
		t.Fatalf("save: %+v %v", saved, err)
	}
	s.host.Save = func(context.Context, string) (string, error) {
		t.Fatal("ordinary Save opened a dialog")
		return "", nil
	}
	if _, err = s.SaveDocument(source+"more", false); err != nil {
		t.Fatal(err)
	}
	if s.NewDocument().Name != "Untitled.md" {
		t.Fatal("new did not clear identity")
	}
	s.host.Open = func(context.Context) (string, error) { return path, nil }
	opened, err := s.OpenDocument()
	if err != nil || opened.Source != source+"more" {
		t.Fatalf("open: %+v %v", opened, err)
	}
	s.host.Save = func(context.Context, string) (string, error) { return "", nil }
	cancelled, err := s.SaveDocument("unsaved", true)
	if err != nil || !cancelled.Cancelled {
		t.Fatal("Save As cancellation not retained")
	}
	if _, err = s.SaveDocument("after cancel", false); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(path)
	if string(data) != "after cancel" {
		t.Fatal("Save As cancellation lost original identity")
	}
	s.host.Open = func(context.Context) (string, error) { return "", nil }
	cancelled, err = s.OpenDocument()
	if err != nil || !cancelled.Cancelled || s.documents.Name() != "first.md" {
		t.Fatal("open cancellation changed identity")
	}
}

func TestNewFromTemplateCreatesUnsavedCopy(t *testing.T) {
	s := fileShell()
	dir := t.TempDir()
	templatePath := filepath.Join(dir, "runbook.md")
	source := "---\ntitle: Runbook\nversion: 3\n---\n\n# Café 🦊\n\n![Kori](images/kori.png)\n"
	if err := os.WriteFile(templatePath, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	s.host.OpenTemplate = func(context.Context) (string, error) { return templatePath, nil }
	result, err := s.NewFromTemplate()
	if err != nil || !result.Template || result.Name != "runbook-copy.md" || result.Source != source || !result.ImageLinksWarning || s.documents.HasPath() {
		t.Fatalf("template copy: %+v, %v", result, err)
	}
	if s.documents.Name() != result.Name {
		t.Fatalf("draft name: %q", s.documents.Name())
	}
	s.host.Save = func(context.Context, string) (string, error) { return filepath.Join(dir, "new-runbook.md"), nil }
	if _, err := s.SaveDocument(result.Source+"Updated\n", false); err != nil {
		t.Fatal(err)
	}
	original, err := os.ReadFile(templatePath)
	if err != nil || string(original) != source {
		t.Fatalf("template changed: %q, %v", original, err)
	}
}

func TestNewFromTemplateRejectsInvalidSelectionWithoutChangingIdentity(t *testing.T) {
	s := fileShell()
	path := filepath.Join(t.TempDir(), "current.md")
	if err := os.WriteFile(path, []byte("current"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(path); err != nil {
		t.Fatal(err)
	}
	s.host.OpenTemplate = func(context.Context) (string, error) { return "", nil }
	if result, err := s.NewFromTemplate(); err != nil || !result.Cancelled {
		t.Fatalf("cancel: %+v %v", result, err)
	}
	s.host.OpenTemplate = func(context.Context) (string, error) { return filepath.Join(t.TempDir(), "not-markdown.txt"), nil }
	if _, err := s.NewFromTemplate(); err == nil {
		t.Fatal("non-Markdown template accepted")
	}
	if !s.documents.HasPath() || s.documents.Name() != "current.md" {
		t.Fatal("rejected selection changed current document")
	}
}

func TestFinderAndRecentOpenUseTheSameValidatedDocument(t *testing.T) {
	s := fileShell()
	s.recent = &recentStore{path: filepath.Join(t.TempDir(), "recent.json")}
	path := filepath.Join(t.TempDir(), "Café.md")
	source := "\ufeff# Привет\r\n"
	if err := os.WriteFile(path, []byte(source), 0600); err != nil {
		t.Fatal(err)
	}
	if result, err := s.OpenRequestedDocument(); err != nil || !result.Cancelled {
		t.Fatalf("empty Finder request: %+v %v", result, err)
	}
	s.requestFileOpen(path)
	opened, err := s.OpenRequestedDocument()
	if err != nil || opened.Source != source || opened.Name != "Café.md" || s.HasRequestedDocument() {
		t.Fatalf("Finder open: %+v %v", opened, err)
	}
	items := s.RecentDocuments()
	if len(items) != 1 || items[0].Name != "Café.md" || items[0].ID == "" {
		t.Fatalf("recent entries exposed wrong metadata: %+v", items)
	}
	s.NewDocument()
	reopened, err := s.OpenRecentDocument(items[0].ID)
	if err != nil || reopened.Source != source {
		t.Fatalf("recent open: %+v %v", reopened, err)
	}
	if _, err := s.OpenRecentDocument("unknown"); err == nil {
		t.Fatal("invalid recent ID was accepted")
	}
	if err := os.Remove(path); err != nil {
		t.Fatal(err)
	}
	if _, err := s.OpenRecentDocument(items[0].ID); err == nil || strings.Contains(err.Error(), filepath.Dir(path)) {
		t.Fatalf("missing recent file leaked its path or opened: %v", err)
	}
}

// TestFolderGrantRetry exercises the native save decision when sibling creation is denied.
func TestFolderGrantRetry(t *testing.T) {
	for _, choice := range []string{"grant", "cancel", "wrong folder"} {
		t.Run(choice, func(t *testing.T) {
			dir := t.TempDir()
			path := filepath.Join(dir, "original.md")
			if err := os.WriteFile(path, []byte("original"), 0600); err != nil {
				t.Fatal(err)
			}
			s := fileShell()
			if _, err := s.documents.Open(path); err != nil {
				t.Fatal(err)
			}
			if err := os.Chmod(dir, 0500); err != nil {
				t.Fatal(err)
			}
			t.Cleanup(func() { _ = os.Chmod(dir, 0700) })
			if probe, err := os.CreateTemp(dir, ".probe-*"); err == nil {
				_ = probe.Close()
				_ = os.Remove(probe.Name())
				t.Skip("filesystem does not enforce owner directory write bits")
			}
			called := 0
			s.host.GrantFolder = func(_ context.Context, expected string) (string, error) {
				called++
				if expected != dir {
					t.Fatalf("unexpected folder: %q", expected)
				}
				switch choice {
				case "grant":
					if err := os.Chmod(dir, 0700); err != nil {
						t.Fatal(err)
					}
					return dir, nil
				case "wrong folder":
					return t.TempDir(), nil
				default:
					return "", nil
				}
			}
			doc, err := s.SaveDocument("edited", false)
			if called != 1 {
				t.Fatal("folder selection was not requested exactly once")
			}
			if choice == "grant" {
				if err != nil || doc.Cancelled {
					t.Fatalf("retry failed: %+v %v", doc, err)
				}
			} else if choice == "cancel" {
				if err != nil || !doc.Cancelled {
					t.Fatalf("cancel lost: %+v %v", doc, err)
				}
			} else if err == nil {
				t.Fatal("wrong folder accepted")
			}
			if err := os.Chmod(dir, 0700); err != nil {
				t.Fatal(err)
			}
			data, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if choice == "grant" && string(data) != "edited" || choice != "grant" && string(data) != "original" {
				t.Fatalf("unexpected file after %s: %q", choice, data)
			}
		})
	}
}

// TestNativeConflictChoices checks that only an explicit host choice changes a conflicted file.
func TestNativeConflictChoices(t *testing.T) {
	for _, choice := range []string{"cancel", "copy", "reload", "replace", "unknown"} {
		t.Run(choice, func(t *testing.T) {
			s := fileShell()
			dir := t.TempDir()
			path := filepath.Join(dir, "original.md")
			if err := os.WriteFile(path, []byte("initial"), 0600); err != nil {
				t.Fatal(err)
			}
			if _, err := s.documents.Open(path); err != nil {
				t.Fatal(err)
			}
			if err := os.WriteFile(path, []byte("external"), 0600); err != nil {
				t.Fatal(err)
			}
			s.host.ConfirmConflict = func(_ context.Context, missing bool) (string, error) {
				if missing {
					t.Fatal("existing file reported missing")
				}
				return choice, nil
			}
			copyPath := filepath.Join(dir, "copy.md")
			s.host.Save = func(context.Context, string) (string, error) { return copyPath, nil }
			result, err := s.SaveDocument("local", false)
			if err != nil {
				t.Fatal(err)
			}
			disk, _ := os.ReadFile(path)
			if choice == "replace" {
				if string(disk) != "local" || result.Cancelled {
					t.Fatal("explicit replacement failed")
				}
			} else if string(disk) != "external" {
				t.Fatal("external file overwritten")
			}
			if choice == "reload" && (!result.Reloaded || result.Source != "external") {
				t.Fatal("reload acknowledgement missing")
			}
			if choice == "copy" {
				data, _ := os.ReadFile(copyPath)
				if string(data) != "local" || s.documents.Name() != "copy.md" {
					t.Fatal("copy missing")
				}
			}
			if (choice == "cancel" || choice == "unknown") && !result.Cancelled {
				t.Fatal("cancel ignored")
			}
		})
	}
}

// TestNativeRecovery restores only a private draft and requires a new chooser before saving it.
func TestNativeRecovery(t *testing.T) {
	s := fileShell()
	s.recovery = recovery.NewStore(filepath.Join(t.TempDir(), "recovery"))
	original := filepath.Join(t.TempDir(), "original.md")
	if err := os.WriteFile(original, []byte("original"), 0600); err != nil {
		t.Fatal(err)
	}
	if _, err := s.documents.Open(original); err != nil {
		t.Fatal(err)
	}
	if err := s.WriteRecoveryDraft("edited 🦊\r\n"); err != nil {
		t.Fatal(err)
	}
	s.NewDocument() // A process restart begins with no selected original path.
	if _, err := s.OfferRecovery(); err == nil {
		t.Fatal("recovered without a native choice")
	}
	s.host.ConfirmRecovery = func(_ context.Context, name string) (string, error) {
		if name != "original.md" {
			t.Fatal("lost original basename")
		}
		return "recover", nil
	}
	draft, err := s.OfferRecovery()
	if err != nil || !draft.Recovered || draft.Source != "edited 🦊\r\n" || s.documents.HasPath() || s.documents.Name() != "original.md" {
		t.Fatalf("recover: %+v %v", draft, err)
	}
	if _, err := s.SaveDocument(draft.Source, false); err == nil {
		t.Fatal("saved recovered draft without a chooser")
	}
	copyPath := filepath.Join(t.TempDir(), "recovered.md")
	s.host.Save = func(context.Context, string) (string, error) { return copyPath, nil }
	if _, err := s.SaveDocument(draft.Source, false); err != nil {
		t.Fatal(err)
	}
	data, _ := os.ReadFile(original)
	copyData, _ := os.ReadFile(copyPath)
	if string(data) != "original" || string(copyData) != draft.Source {
		t.Fatal("recovery overwrote original or lost draft")
	}
	if err := s.ClearRecoveryDraft(); err != nil {
		t.Fatal(err)
	}
	if pending, err := s.OfferRecovery(); err != nil || !pending.Cancelled {
		t.Fatalf("saved draft remained: %+v %v", pending, err)
	}
	if err := s.WriteRecoveryDraft("discard me"); err != nil {
		t.Fatal(err)
	}
	s.host.ConfirmRecovery = func(context.Context, string) (string, error) { return "discard", nil }
	if discarded, err := s.OfferRecovery(); err != nil || !discarded.Cancelled {
		t.Fatalf("discard: %+v %v", discarded, err)
	}
	if pending, err := s.OfferRecovery(); err != nil || !pending.Cancelled {
		t.Fatal("discard left a draft", err)
	}
}

// TestNativeFailuresKeepState covers absent host callbacks, dialog failures and invalid selections.
func TestNativeFailuresKeepState(t *testing.T) {
	s := fileShell()
	failure := errors.New("dialog unavailable")
	if _, err := s.OpenDocument(); err == nil {
		t.Fatal("missing Open accepted")
	}
	if _, err := s.SaveDocument("text", false); err == nil {
		t.Fatal("missing Save accepted")
	}
	if _, err := s.ConfirmUnsaved("new"); err == nil {
		t.Fatal("missing confirmation accepted")
	}
	s.host.Open = func(context.Context) (string, error) { return "", failure }
	if _, err := s.OpenDocument(); !errors.Is(err, failure) {
		t.Fatal(err)
	}
	s.host.Save = func(context.Context, string) (string, error) { return "", failure }
	if _, err := s.SaveDocument("text", true); !errors.Is(err, failure) {
		t.Fatal(err)
	}
	s.host.Open = func(context.Context) (string, error) { return filepath.Join(t.TempDir(), "absent"), nil }
	if _, err := s.OpenDocument(); err == nil {
		t.Fatal("missing selected file accepted")
	}
	if _, err := s.ConfirmUnsaved("unexpected"); err == nil {
		t.Fatal("untrusted dialog reason accepted")
	}
	s.host.ConfirmUnsaved = func(context.Context, string) (string, error) { return "", failure }
	if _, err := s.ConfirmUnsaved("new"); !errors.Is(err, failure) {
		t.Fatal("confirmation failure ignored")
	}
	for _, choice := range []string{"save", "discard", "cancel", "unexpected"} {
		s.host.ConfirmUnsaved = func(_ context.Context, action string) (string, error) {
			if action != "close" {
				t.Errorf("wrong dialog reason: %s", action)
			}
			return choice, nil
		}
		got, err := s.ConfirmUnsaved("close")
		want := choice
		if want == "unexpected" {
			want = "cancel"
		}
		if got != want || err != nil {
			t.Fatalf("choice %s: %s %v", choice, got, err)
		}
	}
}

// TestNativeMenuAndTitle verifies command routing and treats filenames as bounded plain text.
func TestNativeMenuAndTitle(t *testing.T) {
	s := fileShell()
	s.SetDocumentTitle("no host")
	title := ""
	var commands []string
	s.host.Title = func(ctx context.Context, value string) {
		if ctx != s.ctx {
			t.Error("wrong lifecycle context")
		}
		title = value
	}
	s.SetDocumentTitle("hello\x00\nworld")
	if title != "helloworld" {
		t.Fatal("title retained control characters")
	}
	s.SetDocumentTitle(strings.Repeat("日", 300))
	if len([]rune(title)) != 256 {
		t.Fatal("title was not bounded at rune boundaries")
	}
	nativeMenu := s.fileMenu()
	for _, item := range nativeMenu.SubMenu.Items {
		item.Click(nil)
	}
	s.host.Command = func(_ context.Context, name string) { commands = append(commands, name) }
	for _, item := range nativeMenu.SubMenu.Items {
		item.Click(nil)
		if item.Label != "New from template…" && item.Accelerator == nil {
			t.Fatal("missing shortcut")
		}
	}
	if strings.Join(commands, ",") != "new,new-from-template,open,save,save-as,copy-formatted,export-html,export-pdf" {
		t.Fatal(commands)
	}
}

// TestSmokeFilesystemIsolation exercises the same chooser overrides used by the packaged smoke.
func TestSmokeFilesystemIsolation(t *testing.T) {
	host, cleanup, err := smokeFiles(Host{})
	if err != nil {
		t.Fatal(err)
	}
	first, err := host.Save(context.Background(), "ignored")
	if err != nil {
		t.Fatal(err)
	}
	if err = os.WriteFile(first, []byte("disposable"), 0600); err != nil {
		t.Fatal(err)
	}
	selected, _ := host.Open(context.Background())
	second, _ := host.Save(context.Background(), "ignored")
	if selected != first || first == second {
		t.Fatal("smoke choices lost roundtrip identity")
	}
	if choice, err := host.ConfirmUnsaved(context.Background(), "new"); choice != "discard" || err != nil {
		t.Fatal("smoke discard failed")
	}
	cleanup()
	if _, err = os.Stat(filepath.Dir(first)); !os.IsNotExist(err) {
		t.Fatal("smoke directory leaked")
	}
}

// TestSmokeSetupFailure surfaces unavailable temporary storage before starting the native loop.
func TestSmokeSetupFailure(t *testing.T) {
	t.Setenv("TMPDIR", filepath.Join(t.TempDir(), "absent"))
	_, _, err := smokeFiles(Host{})
	if err == nil {
		t.Fatal("missing temp directory accepted")
	}
	err = Run(fstest.MapFS{"index.html": {}}, true, func(*options.App) error { t.Fatal("started with broken smoke storage"); return nil }, func(context.Context) {}, Host{})
	if err == nil {
		t.Fatal("smoke setup error hidden")
	}
}

// TestCloseLifecycle ensures native Quit is blocked until the webview resolves a request.
func TestCloseLifecycle(t *testing.T) {
	s := fileShell()
	requested := 0
	quits := 0
	s.host.CloseRequested = func(context.Context) { requested++ }
	s.quit = func(context.Context) {
		quits++
		if s.beforeClose(s.ctx) {
			t.Error("approved Quit remained blocked")
		}
	}
	if err := s.ResolveClose(true); err == nil {
		t.Fatal("unsolicited close approval accepted")
	}
	if !s.beforeClose(s.ctx) || requested != 0 {
		t.Fatal("startup close did not wait for the webview")
	}
	s.CloseReady()
	if requested != 1 {
		t.Fatal("pending close was not delivered")
	}
	if !s.beforeClose(s.ctx) || requested != 1 {
		t.Fatal("duplicate close opened another dialog")
	}
	if err := s.ResolveClose(false); err != nil {
		t.Fatal(err)
	}
	if !s.beforeClose(s.ctx) || requested != 2 {
		t.Fatal("cancelled close did not re-arm")
	}
	if err := s.ResolveClose(true); err != nil || quits != 1 {
		t.Fatalf("approved close: %v, quits %d", err, quits)
	}
	if !s.beforeClose(s.ctx) || requested != 3 {
		t.Fatal("approval was reusable")
	}
	if err := s.ResolveClose(false); err != nil {
		t.Fatal(err)
	}
	smoke := fileShell()
	smoke.smoke = true
	if smoke.beforeClose(smoke.ctx) {
		t.Fatal("smoke exit was blocked")
	}
}

// TestCloseTimeout clears approval if the native Quit callback never arrives.
func TestCloseTimeout(t *testing.T) {
	s := fileShell()
	s.closeAckTimeout = 10 * time.Millisecond
	s.CloseReady()
	requested := 0
	s.host.CloseRequested = func(context.Context) { requested++ }
	s.quit = func(context.Context) {}
	if !s.beforeClose(s.ctx) {
		t.Fatal("initial close was not blocked")
	}
	if err := s.ResolveClose(true); err == nil {
		t.Fatal("unacknowledged Quit was accepted")
	}
	if !s.beforeClose(s.ctx) || requested != 2 {
		t.Fatal("timed-out approval did not re-arm")
	}
}
