// SPDX-License-Identifier: GPL-3.0-only
// Package desktop configures the native shell and validates its frontend readiness bridge.
package desktop

import (
	"context"
	"fmt"
	"io/fs"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"github.com/olelbis/foldmark-public/assets/brand"
	"github.com/olelbis/foldmark-public/internal/documents"
	"github.com/olelbis/foldmark-public/internal/recovery"

	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/options"
	"github.com/wailsapp/wails/v2/pkg/options/assetserver"
	"github.com/wailsapp/wails/v2/pkg/options/mac"
	"github.com/wailsapp/wails/v2/pkg/runtime"
)

// Report contains smoke outcomes; file actions use separate chooser-bound methods.
type Report struct {
	OK     bool     `json:"ok"`
	Checks []string `json:"checks"`
	Error  string   `json:"error"`
}

// Shell exposes the native lifecycle and chooser-bound document commands.
type Shell struct {
	fileMu             sync.Mutex
	documents          *documents.Session
	recovery           *recovery.Store
	host               Host
	clipboardWriter    func(html, plain string) error
	codeWriter         func(code string) error
	recent             *recentStore
	pendingOpen        string
	fileOpenReady      bool
	mu                 sync.Mutex
	smoke              bool
	quit               func(context.Context)
	ctx                context.Context
	timer              *time.Timer
	finished           bool
	closePending       bool
	closeApprovedUntil time.Time
	closeApproval      chan struct{}
	closeAckTimeout    time.Duration
	closeReady         bool
	result             error
}

// Smoke tells the trusted frontend whether to exercise its disposable scratchpad.
func (s *Shell) Smoke() bool { return s.smoke }

// ReportReady validates the webview result and closes only a deliberately launched smoke instance.
func (s *Shell) ReportReady(report Report) {
	if !s.smoke {
		return
	}
	required := map[string]bool{"mounted": false, "layout": false, "unicode": false, "format": false, "modes": false, "history": false, "lists": false, "files": false, "images": false, "html-export": false, "pdf-links": false, "templates-snippets": false, "close-choice": false}
	for _, name := range report.Checks {
		if _, exists := required[name]; exists {
			required[name] = true
		}
	}
	var result error
	if !report.OK {
		result = fmt.Errorf("webview smoke failed: %s", report.Error)
	}
	for name, passed := range required {
		if !passed && result == nil {
			result = fmt.Errorf("webview smoke missing check: %s", name)
		}
	}
	s.finish(result)
}

// finish records one terminal outcome and requests native shutdown outside the state lock.
func (s *Shell) finish(result error) {
	s.mu.Lock()
	if s.finished {
		s.mu.Unlock()
		return
	}
	s.finished = true
	s.result = result
	if s.timer != nil {
		s.timer.Stop()
	}
	ctx := s.ctx
	s.mu.Unlock()
	s.quit(ctx)
}

// Run checks embedded assets, builds native menus and executes the injected Wails event loop.
func Run(assets fs.FS, smoke bool, runner func(*options.App) error, quit func(context.Context), hosts ...Host) error {
	if assets == nil || runner == nil || quit == nil {
		return fmt.Errorf("desktop requires assets and native lifecycle functions")
	}
	if _, err := fs.Stat(assets, "index.html"); err != nil {
		return fmt.Errorf("desktop frontend build: %w", err)
	}
	host := Host{}
	if len(hosts) > 0 {
		host = hosts[0]
	}
	if smoke {
		var cleanup func()
		var err error
		host, cleanup, err = smokeFiles(host)
		if err != nil {
			return err
		}
		defer cleanup()
	}
	store, err := recovery.DefaultStore()
	if smoke {
		var dir string
		dir, err = os.MkdirTemp("", "foldmark-recovery-smoke-*")
		if err == nil {
			defer os.RemoveAll(dir)
			store = recovery.NewStore(dir)
		}
	}
	if err != nil {
		return fmt.Errorf("prepare recovery storage: %w", err)
	}
	recent := newRecentStore()
	if smoke {
		recent = &recentStore{}
	} // Disposable smoke paths never enter user history.
	shell := &Shell{smoke: smoke, quit: quit, documents: documents.NewSession(), recovery: store, recent: recent, host: host}
	menus := menu.NewMenu()
	menus.Append(shell.applicationMenu())
	menus.Append(shell.fileMenu())
	menus.Append(menu.EditMenu())
	menus.Append(menu.WindowMenu())
	menus.Append(shell.helpMenu())
	config := &options.App{
		Title: "Foldmark", Width: 1200, Height: 840, MinWidth: 760, MinHeight: 600,
		BackgroundColour: options.NewRGB(245, 244, 237),
		AssetServer:      &assetserver.Options{Assets: assets, Middleware: secureAssets},
		Menu:             menus, Bind: []interface{}{shell},
		Mac: &mac.Options{About: &mac.AboutInfo{Title: "Foldmark", Icon: brand.Icon, Message: "Write naturally. Keep Markdown.\nVersion " + versionLabel() + "\nCo-created by olelbis and duckbreast"}, OnFileOpen: shell.requestFileOpen},
		// File paths come only from native choosers; the app exposes no TCP listener.
		EnableFraudulentWebsiteDetection: false,
		OnStartup:                        func(ctx context.Context) { shell.mu.Lock(); shell.ctx = ctx; shell.mu.Unlock() },
		OnBeforeClose:                    shell.beforeClose,
		OnDomReady: func(ctx context.Context) {
			if !smoke {
				return
			}
			shell.mu.Lock()
			if !shell.finished {
				shell.timer = time.AfterFunc(20*time.Second, func() { shell.finish(fmt.Errorf("webview readiness timed out")) })
			}
			shell.mu.Unlock()
		},
		OnShutdown: func(context.Context) {
			shell.mu.Lock()
			if shell.timer != nil {
				shell.timer.Stop()
			}
			shell.mu.Unlock()
		},
	}
	if !smoke {
		config.SingleInstanceLock = shell.singleInstanceLock(activateExistingWindow)
	}
	if err := runner(config); err != nil {
		return fmt.Errorf("native window: %w", err)
	}
	shell.mu.Lock()
	defer shell.mu.Unlock()
	if smoke && !shell.finished {
		return fmt.Errorf("desktop closed before webview smoke completed")
	}
	return shell.result
}

// singleInstanceLock keeps the one user recovery draft owned by one live app.
// The injected activation lets tests cover launches before and after startup.
func (s *Shell) singleInstanceLock(activate func(context.Context)) *options.SingleInstanceLock {
	return &options.SingleInstanceLock{
		UniqueId: "io.github.olelbis.foldmark",
		OnSecondInstanceLaunch: func(data options.SecondInstanceData) {
			s.mu.Lock()
			ctx := s.ctx
			s.mu.Unlock()
			for _, arg := range data.Args {
				path := arg
				if !filepath.IsAbs(path) {
					path = filepath.Join(data.WorkingDirectory, path)
				}
				if supportedMarkdownPath(path) {
					s.requestFileOpen(path)
					break
				}
			}
			if ctx != nil {
				activate(ctx)
			}
		},
	}
}

// Finder and a second process provide native paths, never webview-controlled paths.
// The latest pending request wins until the editor has finished its dirty-file choice.
func (s *Shell) requestFileOpen(path string) {
	if !supportedMarkdownPath(path) {
		return
	}
	s.mu.Lock()
	s.pendingOpen = path
	ready, ctx := s.fileOpenReady, s.ctx
	s.mu.Unlock()
	if ready && ctx != nil && s.host.Command != nil {
		s.host.Command(ctx, "open-requested")
	}
}

func supportedMarkdownPath(path string) bool {
	switch strings.ToLower(filepath.Ext(path)) {
	case ".md", ".markdown":
		return filepath.IsAbs(path)
	default:
		return false
	}
}

// activateExistingWindow restores the document already holding the draft lock.
func activateExistingWindow(ctx context.Context) {
	runtime.Show(ctx)
	runtime.WindowUnminimise(ctx)
}

// secureAssets keeps executable content restricted to embedded app resources and Wails scripts.
func secureAssets(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Referrer-Policy", "no-referrer")
		next.ServeHTTP(w, r)
	})
}
