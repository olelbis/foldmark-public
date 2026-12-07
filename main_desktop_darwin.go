// SPDX-License-Identifier: GPL-3.0-only
//go:build desktop || bindings

// Command Foldmark hosts the editor in a macOS webview; the browser prototype remains separate.
package main

import (
	"context"
	"flag"
	"io/fs"
	"log"

	"github.com/olelbis/foldmark-public/frontend"
	"github.com/olelbis/foldmark-public/internal/desktop"
	"github.com/wailsapp/wails/v2"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// main starts the native shell, or performs the packaged-webview smoke and exits.
func main() {
	smoke := flag.Bool("smoke", false, "run the disposable webview smoke and exit")
	flag.Parse()
	assets, err := fs.Sub(frontend.Assets, "dist")
	if err == nil {
		err = desktop.Run(assets, *smoke, wails.Run, runtime.Quit, nativeHost(*smoke))
	}
	if err != nil {
		log.Fatal(err)
	}
	if *smoke {
		log.Print("PASS: native webview mounted, edited Unicode, switched modes, restored history, saved/reopened disposable files, exercised templates/snippets and checked the unsaved-choice bridge")
	}
}

// nativeHost adapts Wails dialogs and menu events; it accepts no paths from the webview.
func nativeHost(smoke bool) desktop.Host {
	return desktop.Host{
		ApplicationAction: applicationAction,
		OpenBrowser:       runtime.BrowserOpenURL,
		Open: func(ctx context.Context) (string, error) {
			return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
				Title:   "Open Markdown",
				Filters: []runtime.FileFilter{{DisplayName: "Markdown", Pattern: "*.md;*.markdown;*.txt"}},
			})
		},
		OpenTemplate: func(ctx context.Context) (string, error) {
			return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
				Title:   "Choose Markdown template",
				Filters: []runtime.FileFilter{{DisplayName: "Markdown template", Pattern: "*.md;*.markdown"}},
			})
		},
		OpenSnippet: func(ctx context.Context) (string, error) {
			return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
				Title:   "Insert Markdown snippet",
				Filters: []runtime.FileFilter{{DisplayName: "Markdown snippet", Pattern: "*.md;*.markdown"}},
			})
		},
		OpenImage: func(ctx context.Context) (string, error) {
			return runtime.OpenFileDialog(ctx, runtime.OpenDialogOptions{
				Title:   "Insert local image",
				Filters: []runtime.FileFilter{{DisplayName: "Images", Pattern: "*.png;*.jpg;*.jpeg;*.gif;*.webp"}},
			})
		},
		Save: func(ctx context.Context, name string) (string, error) {
			return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
				Title:                "Save Markdown",
				DefaultFilename:      name,
				CanCreateDirectories: true,
				Filters:              []runtime.FileFilter{{DisplayName: "Markdown", Pattern: "*.md;*.markdown"}},
			})
		},
		SaveHTML: func(ctx context.Context, name string) (string, error) {
			return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
				Title: "Export HTML", DefaultFilename: name, CanCreateDirectories: true,
				Filters: []runtime.FileFilter{{DisplayName: "HTML", Pattern: "*.html"}},
			})
		},
		SavePDF: func(ctx context.Context, name string) (string, error) {
			return runtime.SaveFileDialog(ctx, runtime.SaveDialogOptions{
				Title: "Export PDF", DefaultFilename: name, CanCreateDirectories: true,
				Filters: []runtime.FileFilter{{DisplayName: "PDF", Pattern: "*.pdf"}},
			})
		},
		ConfirmPDFReplace: func(ctx context.Context, name string) (bool, error) {
			choice, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type: runtime.WarningDialog, Title: "Replace PDF export?",
				Message: "Replace the existing PDF file " + name + "? The Markdown source stays unchanged.",
				Buttons: []string{"Cancel", "Replace"}, DefaultButton: "Cancel", CancelButton: "Cancel",
			})
			return choice == "Replace", err
		},
		RenderPDF: func(html string) ([]byte, error) {
			data, err := renderPDF(html)
			if err != nil || !smoke {
				return data, err
			}
			return data, verifyPDFSmokeLinks(data)
		},
		ConfirmHTMLReplace: func(ctx context.Context, name string) (bool, error) {
			choice, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type: runtime.WarningDialog, Title: "Replace HTML export?",
				Message: "Replace the existing HTML file " + name + "? The Markdown source stays unchanged.",
				Buttons: []string{"Cancel", "Replace"}, DefaultButton: "Cancel", CancelButton: "Cancel",
			})
			return choice == "Replace", err
		},
		GrantFolder: func(ctx context.Context, dir string) (string, error) {
			return runtime.OpenDirectoryDialog(ctx, runtime.OpenDialogOptions{
				Title:            "Select this document's folder to save safely",
				DefaultDirectory: dir,
				ResolvesAliases:  true,
			})
		},
		ConfirmUnsaved: func(ctx context.Context, action string) (string, error) {
			message := "Save changes before starting a new document?"
			if action == "open" {
				message = "Save changes before opening another document?"
			} else if action == "close" {
				message = "Save changes before closing Foldmark?"
			}
			choice, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type:          runtime.WarningDialog,
				Title:         "Unsaved changes",
				Message:       message,
				Buttons:       []string{"Cancel", "Discard", "Save"},
				DefaultButton: "Cancel",
				CancelButton:  "Cancel",
			})
			switch choice {
			case "Save":
				return "save", err
			case "Discard":
				return "discard", err
			default:
				return "cancel", err
			}
		},
		ConfirmConflict: func(ctx context.Context, missing bool) (string, error) {
			message := "The file changed outside Foldmark. Save Copy keeps both versions. Reload Disk discards your edits. Replace Disk overwrites the external version."
			buttons := []string{"Cancel", "Save Copy…", "Reload Disk", "Replace Disk"}
			if missing {
				message = "The file was removed outside Foldmark. Save Copy uses a new filename. Recreate File writes your edits to the original path."
				buttons = []string{"Cancel", "Save Copy…", "Recreate File"}
			}
			choice, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type: runtime.WarningDialog, Title: "File changed on disk", Message: message,
				Buttons: buttons, DefaultButton: "Cancel", CancelButton: "Cancel",
			})
			switch choice {
			case "Save Copy…":
				return "copy", err
			case "Reload Disk":
				return "reload", err
			case "Replace Disk", "Recreate File":
				return "replace", err
			default:
				return "cancel", err
			}
		},
		ConfirmRecovery: func(ctx context.Context, name string) (string, error) {
			choice, err := runtime.MessageDialog(ctx, runtime.MessageDialogOptions{
				Type: runtime.WarningDialog, Title: "Recover unsaved work",
				Message: "Foldmark found an unsaved draft from the previous session (" + name + "). Recover it as an untitled document, or permanently discard the draft?",
				Buttons: []string{"Recover", "Discard Draft"}, DefaultButton: "Recover", CancelButton: "Recover",
			})
			if choice == "Discard Draft" {
				return "discard", err
			}
			return "recover", err
		},
		CloseRequested: func(ctx context.Context) { runtime.EventsEmit(ctx, "document:close-request") },
		Title:          runtime.WindowSetTitle,
		Command:        func(ctx context.Context, command string) { runtime.EventsEmit(ctx, "document:command", command) },
	}
}
