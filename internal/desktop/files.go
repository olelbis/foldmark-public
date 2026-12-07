// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"encoding/base64"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"time"
	"unicode"

	"github.com/olelbis/foldmark-public/internal/documents"
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
)

// Host injects native dialogs/events; the frontend never supplies filesystem paths.
type Host struct {
	// ApplicationAction performs only fixed macOS Hide/Hide Others/Show All menu commands.
	ApplicationAction func(string)
	// OpenBrowser is used by native menu commands with fixed destinations.
	OpenBrowser        func(context.Context, string)
	Open               func(context.Context) (string, error)
	OpenTemplate       func(context.Context) (string, error)
	OpenSnippet        func(context.Context) (string, error)
	OpenImage          func(context.Context) (string, error)
	Save               func(context.Context, string) (string, error)
	SaveHTML           func(context.Context, string) (string, error)
	ConfirmHTMLReplace func(context.Context, string) (bool, error)
	SavePDF            func(context.Context, string) (string, error)
	ConfirmPDFReplace  func(context.Context, string) (bool, error)
	RenderPDF          func(string) ([]byte, error)
	GrantFolder        func(context.Context, string) (string, error)
	ConfirmUnsaved     func(context.Context, string) (string, error)
	ConfirmConflict    func(context.Context, bool) (string, error)
	ConfirmRecovery    func(context.Context, string) (string, error)
	CloseRequested     func(context.Context)
	Title              func(context.Context, string)
	Command            func(context.Context, string)
}

// WriteRecoveryDraft stores the current source in app-private space without touching the original.
func (s *Shell) WriteRecoveryDraft(source string) error {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	return s.recovery.Save(s.documents.Name(), source)
}

// ClearRecoveryDraft removes a draft after a successful save, discard or clean replacement.
func (s *Shell) ClearRecoveryDraft() error {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	return s.recovery.Clear()
}

// OfferRecovery asks before restoring an existing draft as an untitled document.
// The original path is never selected, so Save requires a native destination chooser.
func (s *Shell) OfferRecovery() (documents.Document, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	draft, err := s.recovery.Load()
	if err != nil {
		return documents.Document{}, fmt.Errorf("load recovery draft: %w", err)
	}
	if draft == nil {
		return documents.Document{Cancelled: true}, nil
	}
	if s.host.ConfirmRecovery == nil {
		return documents.Document{}, fmt.Errorf("recovery confirmation is unavailable")
	}
	choice, err := s.host.ConfirmRecovery(s.context(), draft.Name)
	if err != nil {
		return documents.Document{}, fmt.Errorf("recovery dialog: %w", err)
	}
	if choice == "recover" {
		s.documents.RestoreName(draft.Name)
		return documents.Document{Name: "Recovered " + draft.Name, Source: draft.Source, Recovered: true}, nil
	}
	if choice != "discard" {
		return documents.Document{}, fmt.Errorf("recovery choice was not completed")
	}
	if err := s.recovery.Clear(); err != nil {
		return documents.Document{}, fmt.Errorf("discard recovery draft: %w", err)
	}
	return documents.Document{Cancelled: true}, nil
}

// NewDocument forgets the old native identity after the UI has confirmed discarding edits.
func (s *Shell) NewDocument() documents.Document {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	return s.documents.New()
}

// NewFromTemplate reads a chooser-selected Markdown file into an untitled copy.
// The template path is never selected as the new document's save destination.
func (s *Shell) NewFromTemplate() (documents.Document, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	fragment, err := s.chooseMarkdown(s.host.OpenTemplate, "template")
	if err != nil {
		return documents.Document{}, err
	}
	if fragment.Cancelled {
		return documents.Document{Cancelled: true}, nil
	}
	name := strings.TrimSuffix(fragment.Name, filepath.Ext(fragment.Name)) + "-copy.md"
	s.documents.New()
	s.documents.RestoreName(name)
	return documents.Document{Name: name, Source: fragment.Source, Template: true, ImageLinksWarning: fragment.ImageLinksWarning}, nil
}

// OpenDocument reads only a path returned by the native chooser; cancellation is not an error.
func (s *Shell) OpenDocument() (documents.Document, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	if s.host.Open == nil {
		return documents.Document{}, fmt.Errorf("native Open is unavailable")
	}
	path, err := s.host.Open(s.context())
	if err != nil {
		return documents.Document{}, fmt.Errorf("open dialog: %w", err)
	}
	if path == "" {
		return documents.Document{Cancelled: true}, nil
	}
	doc, err := s.documents.Open(path)
	if err == nil && s.recent != nil {
		s.recent.add(path)
	}
	return doc, safeNativeFileError(err)
}

// ReadyForFileOpen starts Finder notifications only after the webview subscribes.
func (s *Shell) ReadyForFileOpen() {
	s.mu.Lock()
	s.fileOpenReady = true
	pending, ctx := s.pendingOpen != "", s.ctx
	s.mu.Unlock()
	if pending && ctx != nil && s.host.Command != nil {
		s.host.Command(ctx, "open-requested")
	}
}

// HasRequestedDocument lets the UI ask its unsaved-choice question before opening.
func (s *Shell) HasRequestedDocument() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.pendingOpen != ""
}

// DismissRequestedDocument discards a Finder request after the owner cancels.
func (s *Shell) DismissRequestedDocument() {
	s.mu.Lock()
	s.pendingOpen = ""
	s.mu.Unlock()
}

// OpenRequestedDocument consumes the native request after discard/save consent.
func (s *Shell) OpenRequestedDocument() (documents.Document, error) {
	s.mu.Lock()
	path := s.pendingOpen
	s.pendingOpen = ""
	s.mu.Unlock()
	if path == "" {
		return documents.Document{Cancelled: true}, nil
	}
	return s.openNativePath(path)
}

// RecentDocuments returns local display labels and paths for the sidebar tooltip.
func (s *Shell) RecentDocuments() []RecentDocument {
	if s.recent == nil {
		return []RecentDocument{}
	}
	return s.recent.list()
}

// OpenRecentDocument revalidates the file at its saved native path on every use.
func (s *Shell) OpenRecentDocument(id string) (documents.Document, error) {
	if s.recent == nil {
		return documents.Document{}, fmt.Errorf("recent files unavailable")
	}
	path := s.recent.pathFor(id)
	if path == "" {
		return documents.Document{}, fmt.Errorf("recent file is unavailable")
	}
	return s.openNativePath(path)
}

func (s *Shell) openNativePath(path string) (documents.Document, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	doc, err := s.documents.Open(path)
	if err == nil && s.recent != nil {
		s.recent.add(path)
	}
	return doc, safeNativeFileError(err)
}

// SaveDocument acknowledges the exact supplied snapshot only after a successful disk commit.
// Save As and an untitled Save both ask the native chooser; cancellation retains file identity.
func (s *Shell) SaveDocument(source string, saveAs bool) (documents.Document, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	destination := ""
	if saveAs || !s.documents.HasPath() {
		if s.host.Save == nil {
			return documents.Document{}, fmt.Errorf("native Save is unavailable")
		}
		path, err := s.host.Save(s.context(), s.documents.Name())
		if err != nil {
			return documents.Document{}, fmt.Errorf("save dialog: %w", err)
		}
		if path == "" {
			return documents.Document{Cancelled: true}, nil
		}
		destination = path
	}
	imageWarning, err := s.checkImageSaveDestination(source, destination)
	if err != nil {
		return documents.Document{}, err
	}
	doc, err := s.withFolderAccess(func() (documents.Document, error) {
		return s.documents.Save(source, destination)
	})
	var conflict *documents.ConflictError
	if !errors.As(err, &conflict) {
		doc.ImageLinksWarning = err == nil && imageWarning
		if err == nil && s.recent != nil {
			s.recent.add(s.documents.Path())
		}
		return doc, safeNativeFileError(err)
	}
	doc, err = s.resolveConflict(source, conflict)
	return doc, safeNativeFileError(err)
}

// Error strings cross into the webview. Keep their useful operation context,
// while replacing chooser-selected and temporary native paths with a label.
func safeNativeFileError(err error) error {
	if err == nil {
		return nil
	}
	message := err.Error()
	var pathErr *os.PathError
	if errors.As(err, &pathErr) && pathErr.Path != "" {
		message = strings.ReplaceAll(message, pathErr.Path, "selected file")
	}
	var linkErr *os.LinkError
	if errors.As(err, &linkErr) {
		if linkErr.Old != "" {
			message = strings.ReplaceAll(message, linkErr.Old, "selected file")
		}
		if linkErr.New != "" {
			message = strings.ReplaceAll(message, linkErr.New, "selected file")
		}
	}
	return errors.New(message)
}

// resolveConflict asks before any destructive choice and keeps paths inside the native host.
func (s *Shell) resolveConflict(source string, conflict *documents.ConflictError) (documents.Document, error) {
	if s.host.ConfirmConflict == nil {
		return documents.Document{}, fmt.Errorf("conflict confirmation is unavailable: %w", conflict)
	}
	choice, err := s.host.ConfirmConflict(s.context(), conflict.Missing())
	if err != nil {
		return documents.Document{}, fmt.Errorf("conflict dialog: %w", err)
	}
	switch choice {
	case "cancel":
		return documents.Document{Cancelled: true}, nil
	case "copy":
		if s.host.Save == nil {
			return documents.Document{}, fmt.Errorf("native Save is unavailable")
		}
		path, err := s.host.Save(s.context(), s.documents.Name())
		if err != nil {
			return documents.Document{}, fmt.Errorf("save copy dialog: %w", err)
		}
		if path == "" {
			return documents.Document{Cancelled: true}, nil
		}
		imageWarning, err := s.checkImageSaveDestination(source, path)
		if err != nil {
			return documents.Document{}, err
		}
		doc, err := s.withFolderAccess(func() (documents.Document, error) {
			return s.documents.SaveCopy(source, path)
		})
		doc.ImageLinksWarning = err == nil && imageWarning
		return doc, err
	case "reload", "replace":
		return s.withFolderAccess(func() (documents.Document, error) {
			return s.documents.ResolveConflict(source, conflict, choice)
		})
	default:
		return documents.Document{Cancelled: true}, nil
	}
}

// Relative image references remain valid when Save As stays in the same folder.
// Moving a document with images is a separate, future package operation.
func (s *Shell) checkImageSaveDestination(source, destination string) (bool, error) {
	if destination == "" || !hasRelativeImageReference(source) {
		return false, nil
	}
	original := s.documents.Path()
	if original != "" && filepath.Clean(filepath.Dir(original)) != filepath.Clean(filepath.Dir(destination)) {
		if _, err := os.Stat(filepath.Dir(original)); err != nil {
			// Rescue must remain possible when the old volume or folder disappears.
			// Require a new name so a moved or edited original is never replaced.
			if _, destinationErr := os.Lstat(destination); destinationErr == nil {
				return false, fmt.Errorf("choose a new filename for the rescue copy")
			} else if !errors.Is(destinationErr, os.ErrNotExist) {
				return false, fmt.Errorf("cannot inspect rescue destination")
			}
			// The destination may lack those assets, so return an explicit warning.
			return true, nil
		}
		return false, fmt.Errorf("images use relative paths; save in this document's folder or move the folder with its assets")
	}
	return false, nil
}

// withFolderAccess retries once after a user-selected folder grant. It never
// downgrades the atomic save policy or changes the session on cancellation.
func (s *Shell) withFolderAccess(save func() (documents.Document, error)) (documents.Document, error) {
	doc, err := save()
	var access *documents.DirectoryAccessError
	if !errors.As(err, &access) || s.host.GrantFolder == nil {
		return doc, err
	}
	selected, grantErr := s.host.GrantFolder(s.context(), access.Directory())
	if grantErr != nil {
		return documents.Document{}, fmt.Errorf("folder selection: %w", grantErr)
	}
	if selected == "" {
		return documents.Document{Cancelled: true}, nil
	}
	expectedInfo, expectedErr := os.Stat(access.Directory())
	selectedInfo, selectedErr := os.Stat(selected)
	if expectedErr != nil || selectedErr != nil || !os.SameFile(expectedInfo, selectedInfo) {
		return documents.Document{}, fmt.Errorf("select the folder containing this document")
	}
	return save()
}

// ConfirmUnsaved returns a native Save, Discard or Cancel choice for a fixed file action.
// Unknown dialog results are treated as Cancel so they cannot discard edits.
func (s *Shell) ConfirmUnsaved(action string) (string, error) {
	if action != "new" && action != "open" && action != "close" {
		return "", fmt.Errorf("unknown unsaved-document action")
	}
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	if s.host.ConfirmUnsaved == nil {
		return "", fmt.Errorf("unsaved-document confirmation is unavailable")
	}
	choice, err := s.host.ConfirmUnsaved(s.context(), action)
	if err != nil {
		return "", fmt.Errorf("unsaved-document dialog: %w", err)
	}
	if choice != "save" && choice != "discard" {
		return "cancel", nil
	}
	return choice, nil
}

// CloseReady arms native close notifications after the frontend event listener exists.
// If a user tried to quit during startup, that request is delivered now.
func (s *Shell) CloseReady() {
	s.mu.Lock()
	s.closeReady = true
	pending := s.closePending
	ctx := s.ctx
	s.mu.Unlock()
	if pending && s.host.CloseRequested != nil {
		s.host.CloseRequested(ctx)
	}
}

// ResolveClose re-arms a cancelled close or consumes a one-use approval to quit.
// The frontend can approve only a close request initiated by the native window.
func (s *Shell) ResolveClose(approved bool) error {
	s.mu.Lock()
	if !s.closePending {
		s.mu.Unlock()
		return fmt.Errorf("no native close request is pending")
	}
	s.closePending = false
	wait := s.closeAckTimeout
	if wait <= 0 {
		wait = 5 * time.Second
	}
	var acknowledged chan struct{}
	if approved {
		s.closeApprovedUntil = time.Now().Add(wait)
		acknowledged = make(chan struct{})
		s.closeApproval = acknowledged
	}
	ctx := s.ctx
	s.mu.Unlock()
	if !approved {
		return nil
	}
	s.quit(ctx)
	select {
	case <-acknowledged:
		return nil
	case <-time.After(wait):
		s.mu.Lock()
		if s.closeApproval == acknowledged {
			s.closeApproval = nil
			s.closeApprovedUntil = time.Time{}
		}
		s.mu.Unlock()
		return fmt.Errorf("native close did not complete; try again")
	}
}

// beforeClose prevents native shutdown until the frontend resolves any unsaved work.
// Wails calls this synchronously, so the chooser/save sequence runs through an event.
func (s *Shell) beforeClose(ctx context.Context) bool {
	if s.smoke {
		return false
	}
	s.mu.Lock()
	if !s.closeApprovedUntil.IsZero() {
		approved := time.Now().Before(s.closeApprovedUntil)
		s.closeApprovedUntil = time.Time{}
		if approved {
			acknowledged := s.closeApproval
			s.closeApproval = nil
			s.mu.Unlock()
			if acknowledged != nil {
				close(acknowledged)
			}
			return false
		}
	}
	if s.closePending {
		s.mu.Unlock()
		return true
	}
	s.closePending = true
	ready := s.closeReady
	s.mu.Unlock()
	if ready && s.host.CloseRequested != nil {
		s.host.CloseRequested(ctx)
	}
	return true
}

// SetDocumentTitle updates native chrome using text only, without forwarding control characters.
func (s *Shell) SetDocumentTitle(title string) {
	title = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) {
			return -1
		}
		return r
	}, title)
	if len([]rune(title)) > 256 {
		title = string([]rune(title)[:256])
	}
	if s.host.Title != nil {
		s.host.Title(s.context(), title)
	}
}

// context copies the native lifecycle context under its mutex before invoking host callbacks.
func (s *Shell) context() context.Context {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.ctx
}

// fileMenu sends fixed command identifiers to the editor, sharing its dirty/busy safeguards.
func (s *Shell) fileMenu() *menu.MenuItem {
	result := menu.NewMenu()
	for _, command := range []struct {
		name, label, key string
		shift            bool
	}{
		{"new", "New", "n", false}, {"new-from-template", "New from template…", "", false}, {"open", "Open…", "o", false}, {"save", "Save", "s", false}, {"save-as", "Save As…", "s", true}, {"copy-formatted", "Copy formatted", "c", true}, {"export-html", "Export HTML…", "e", true}, {"export-pdf", "Export PDF…", "p", true},
	} {
		var shortcut *keys.Accelerator
		if command.key != "" {
			shortcut = keys.CmdOrCtrl(command.key)
			if command.shift {
				shortcut = keys.Combo(command.key, keys.CmdOrCtrlKey, keys.ShiftKey)
			}
		}
		result.AddText(command.label, shortcut, func(*menu.CallbackData) {
			if s.host.Command != nil {
				s.host.Command(s.context(), command.name)
			}
		})
	}
	return menu.SubMenu("File", result)
}

// smokeFiles routes real bridge operations to an isolated temporary directory, never user paths.
// Native window/title callbacks stay active; only modal chooser/discard choices are deterministic.
func smokeFiles(host Host) (Host, func(), error) {
	dir, err := os.MkdirTemp("", "foldmark-native-smoke-*")
	if err != nil {
		return Host{}, nil, fmt.Errorf("create disposable smoke directory: %w", err)
	}
	selected := ""
	count := 0
	host.Save = func(context.Context, string) (string, error) {
		count++
		selected = filepath.Join(dir, fmt.Sprintf("roundtrip-%d.md", count))
		return selected, nil
	}
	host.Open = func(context.Context) (string, error) { return selected, nil }
	// The chooser returns only a disposable raster in the same temporary root.
	image := filepath.Join(dir, "smoke.png")
	pixels, decodeErr := base64.StdEncoding.DecodeString("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScL/nwAAAABJRU5ErkJggg==")
	if decodeErr != nil {
		_ = os.RemoveAll(dir)
		return Host{}, nil, decodeErr
	}
	if err := os.WriteFile(image, pixels, 0600); err != nil {
		_ = os.RemoveAll(dir)
		return Host{}, nil, err
	}
	// Template/snippet smoke reads are confined to the same disposable directory.
	templatePath := filepath.Join(dir, "runbook.md")
	snippetPath := filepath.Join(dir, "checklist.md")
	for path, source := range map[string]string{
		templatePath: "---\ntitle: Smoke runbook\nversion: 3\nauthor: Kori\ndate: 2026-11-16\nresponsible: Operations\n---\n\n# Template 🦊\n",
		snippetPath:  "- [ ] Check the outcome\n",
	} {
		if err := os.WriteFile(path, []byte(source), 0600); err != nil {
			_ = os.RemoveAll(dir)
			return Host{}, nil, err
		}
	}
	host.OpenTemplate = func(context.Context) (string, error) { return templatePath, nil }
	host.OpenSnippet = func(context.Context) (string, error) { return snippetPath, nil }
	host.OpenImage = func(context.Context) (string, error) { return image, nil }
	host.SaveHTML = func(context.Context, string) (string, error) { return filepath.Join(dir, "smoke.html"), nil }
	host.SavePDF = func(context.Context, string) (string, error) { return filepath.Join(dir, "smoke.pdf"), nil }
	host.ConfirmUnsaved = func(context.Context, string) (string, error) { return "discard", nil }
	host.ConfirmRecovery = func(context.Context, string) (string, error) { return "recover", nil }
	return host, func() { _ = os.RemoveAll(dir) }, nil
}
