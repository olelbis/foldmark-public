// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"bytes"
	"context"
	"encoding/json"
	"encoding/xml"
	"errors"
	"io/fs"
	"net/http"
	"net/http/httptest"
	"os"
	"strconv"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/wailsapp/wails/v2/pkg/options"
)

// readyReport matches the real webview's full smoke contract.
func readyReport() Report {
	return Report{OK: true, Checks: []string{"mounted", "layout", "unicode", "format", "modes", "history", "lists", "files", "images", "html-export", "pdf-links", "templates-snippets", "close-choice"}}
}

// TestNativeConfiguration checks the actual window/bridge boundary without starting a GUI in unit tests.
func TestNativeConfiguration(t *testing.T) {
	quit := func(context.Context) { t.Error("ordinary shell requested shutdown") }
	err := Run(fstest.MapFS{"index.html": {Data: []byte("editor")}}, false, func(config *options.App) error {
		if config.Title != "Foldmark" || config.Width != 1200 || config.MinWidth != 760 || config.AssetServer.Assets == nil || config.Menu == nil || config.Mac.About == nil {
			t.Fatal("incomplete window configuration")
		}
		if !bytes.HasPrefix(config.Mac.About.Icon, []byte("\x89PNG\r\n\x1a\n")) {
			t.Fatal("About panel is missing the project PNG icon")
		}
		if !strings.Contains(config.Mac.About.Message, "Version "+Version) || !strings.Contains(config.Mac.About.Message, "Co-created by olelbis and duckbreast") {
			t.Fatalf("About panel has stale version or credits: %q", config.Mac.About.Message)
		}
		if config.Mac.OnFileOpen == nil {
			t.Fatal("Finder file-open callback is missing")
		}
		if config.EnableFraudulentWebsiteDetection || config.AssetServer.Handler != nil || len(config.Bind) != 1 || config.OnBeforeClose == nil {
			t.Fatal("unexpected network/file capability")
		}
		if config.SingleInstanceLock == nil || config.SingleInstanceLock.UniqueId != "io.github.olelbis.foldmark" || config.SingleInstanceLock.OnSecondInstanceLaunch == nil {
			t.Fatal("normal launch must protect the shared recovery draft with a single-instance lock")
		}
		shell := config.Bind[0].(*Shell)
		if shell.Smoke() {
			t.Fatal("normal launch enables smoke")
		}
		ctx := context.Background()
		opened := ""
		shell.host.OpenBrowser = func(got context.Context, url string) {
			if got != ctx || opened != "" {
				t.Fatal("unexpected browser invocation")
			}
			opened = url
		}
		help := config.Menu.Items[len(config.Menu.Items)-1]
		if help.Label != "Help" || help.SubMenu == nil || len(help.SubMenu.Items) != 1 || help.SubMenu.Items[0].Label != "Report a Problem" {
			t.Fatal("missing Help → Report a Problem")
		}
		help.SubMenu.Items[0].Click(nil)
		if opened != "" {
			t.Fatal("report link opened before native startup")
		}
		config.OnStartup(ctx)
		help.SubMenu.Items[0].Click(nil)
		if opened != "https://github.com/olelbis/foldmark-public/issues/new?template=bug_report.yml" {
			t.Fatalf("unexpected report destination: %q", opened)
		}
		config.OnDomReady(ctx)
		shell.ReportReady(Report{OK: false, Error: "ignored outside smoke"})
		config.OnShutdown(context.Background())
		return nil
	}, quit)
	if err != nil {
		t.Fatal(err)
	}
}

// TestSecondLaunchActivation verifies that an early notification cannot use a
// missing Wails context and a later notification activates the first window.
func TestSecondLaunchActivation(t *testing.T) {
	shell := &Shell{}
	ctx := context.WithValue(context.Background(), struct{}{}, "first window")
	called := 0
	lock := shell.singleInstanceLock(func(got context.Context) {
		if got != ctx {
			t.Fatal("activated the wrong window context")
		}
		called++
	})
	lock.OnSecondInstanceLaunch(options.SecondInstanceData{})
	if called != 0 {
		t.Fatal("activated before startup")
	}
	shell.mu.Lock()
	shell.ctx = ctx
	shell.mu.Unlock()
	lock.OnSecondInstanceLaunch(options.SecondInstanceData{})
	if called != 1 {
		t.Fatalf("window activations: got %d, want 1", called)
	}
}

func TestFinderRequestWaitsForFrontendAndKeepsPathNative(t *testing.T) {
	shell := &Shell{ctx: context.Background()}
	var commands []string
	shell.host.Command = func(_ context.Context, command string) { commands = append(commands, command) }
	path := "/tmp/notes.md"
	shell.requestFileOpen(path)
	if len(commands) != 0 || !shell.HasRequestedDocument() {
		t.Fatal("early Finder request was lost or emitted too soon")
	}
	shell.ReadyForFileOpen()
	if len(commands) != 1 || commands[0] != "open-requested" {
		t.Fatalf("Finder event: %v", commands)
	}
	shell.DismissRequestedDocument()
	if shell.HasRequestedDocument() {
		t.Fatal("cancelled request remained queued")
	}
	shell.requestFileOpen("/tmp/not-markdown.pdf")
	if shell.HasRequestedDocument() {
		t.Fatal("unsupported file was accepted")
	}
	lock := shell.singleInstanceLock(func(context.Context) {})
	lock.OnSecondInstanceLaunch(options.SecondInstanceData{Args: []string{path}})
	if !shell.HasRequestedDocument() || len(commands) != 2 {
		t.Fatal("second-instance file was not forwarded")
	}
}

// TestVersionMetadata keeps the visible prerelease version aligned with macOS bundle metadata.
func TestVersionMetadata(t *testing.T) {
	data, err := os.ReadFile("../../wails.json")
	if err != nil {
		t.Fatal(err)
	}
	var config struct {
		Info struct {
			ProductVersion string `json:"productVersion"`
		} `json:"info"`
	}
	if err := json.Unmarshal(data, &config); err != nil {
		t.Fatal(err)
	}
	baseVersion := strings.SplitN(strings.TrimPrefix(Version, "v"), "-", 2)[0]
	if config.Info.ProductVersion != baseVersion {
		t.Fatalf("About version %q and macOS bundle version %q differ", Version, config.Info.ProductVersion)
	}
	frontendData, err := os.ReadFile("../../frontend/package.json")
	if err != nil {
		t.Fatal(err)
	}
	var frontend struct {
		Version string `json:"version"`
	}
	if err := json.Unmarshal(frontendData, &frontend); err != nil {
		t.Fatal(err)
	}
	if frontend.Version != strings.TrimPrefix(Version, "v") {
		t.Fatalf("About version %q and frontend package version %q differ", Version, frontend.Version)
	}
	// Decode the actual plist template so a forgotten numeric bundle bump fails alignment checks.
	plistData, err := os.ReadFile("../../build/darwin/Info.plist")
	if err != nil {
		t.Fatal(err)
	}
	var plist struct {
		Dict struct {
			Entries []struct {
				XMLName xml.Name
				Text    string `xml:",chardata"`
			} `xml:",any"`
		} `xml:"dict"`
	}
	if err := xml.Unmarshal(plistData, &plist); err != nil {
		t.Fatal(err)
	}
	bundleBuild := ""
	for i, entry := range plist.Dict.Entries {
		if entry.XMLName.Local == "key" && entry.Text == "CFBundleVersion" && i+1 < len(plist.Dict.Entries) {
			bundleBuild = plist.Dict.Entries[i+1].Text
		}
	}
	if number, err := strconv.Atoi(BuildNumber); err != nil || number < 1 || strconv.Itoa(number) != BuildNumber {
		t.Fatalf("build number must be a positive decimal integer: %q", BuildNumber)
	}
	if bundleBuild != BuildNumber {
		t.Fatalf("About build %q and macOS bundle build %q differ", BuildNumber, bundleBuild)
	}
	original := buildRevision
	t.Cleanup(func() { buildRevision = original })
	buildRevision = "abc123"
	if got := versionLabel(); got != Version+"\nBuild "+BuildNumber+" (abc123)" {
		t.Fatalf("development build label: %q", got)
	}
	buildRevision = "abc123-dirty"
	if got := versionLabel(); got != Version+"\nBuild "+BuildNumber+" (abc123-dirty)" {
		t.Fatalf("dirty build label: %q", got)
	}
}

// TestSmokeOutcome propagates frontend failures, missing checks and premature close rather than claiming readiness.
func TestSmokeOutcome(t *testing.T) {
	cases := []struct {
		name      string
		report    *Report
		nativeErr error
		want      string
	}{
		{"ready", ptrReport(readyReport()), nil, ""},
		{"frontend failure", ptrReport(Report{Error: "not mounted"}), nil, "not mounted"},
		{"missing check", ptrReport(Report{OK: true}), nil, "missing check"},
		{"closed early", nil, nil, "closed before"},
		{"native failure", nil, errors.New("native error"), "native error"},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			quits := 0
			err := Run(fstest.MapFS{"index.html": {}}, true, func(config *options.App) error {
				if config.SingleInstanceLock != nil {
					t.Fatal("isolated smoke instance must not take the regular app lock")
				}
				config.OnStartup(context.Background())
				config.OnDomReady(context.Background())
				shell := config.Bind[0].(*Shell)
				if !shell.Smoke() {
					t.Fatal("missing smoke mode")
				}
				if tc.report != nil {
					shell.ReportReady(*tc.report)
					shell.ReportReady(*tc.report)
				}
				config.OnShutdown(context.Background())
				return tc.nativeErr
			}, func(context.Context) { quits++ })
			if tc.want == "" && err != nil || tc.want != "" && (err == nil || !strings.Contains(err.Error(), tc.want)) {
				t.Fatalf("got %v, want %q", err, tc.want)
			}
			if tc.report != nil && quits != 1 {
				t.Fatalf("shutdown calls %d", quits)
			}
		})
	}
}

// ptrReport keeps each test's intended frontend result explicit.
func ptrReport(r Report) *Report { return &r }

// TestReadinessTimeout verifies a genuinely silent webview fails and requests shutdown.
func TestReadinessTimeout(t *testing.T) {
	quit := make(chan struct{}, 1)
	err := Run(fstest.MapFS{"index.html": {}}, true, func(config *options.App) error {
		config.OnStartup(context.Background())
		config.OnDomReady(context.Background())
		shell := config.Bind[0].(*Shell)
		shell.timer.Reset(time.Millisecond)
		select {
		case <-quit:
		case <-time.After(time.Second):
			t.Fatal("timeout did not request quit")
		}
		config.OnShutdown(context.Background())
		return nil
	}, func(context.Context) { quit <- struct{}{} })
	if err == nil || !strings.Contains(err.Error(), "timed out") {
		t.Fatal(err)
	}
}

// TestInvalidAssets prevents a shell that can only display a blank/missing page.
func TestInvalidAssets(t *testing.T) {
	runner := func(*options.App) error { t.Error("invalid assets started GUI"); return nil }
	quit := func(context.Context) {}
	for _, assets := range []fs.FS{nil, fstest.MapFS{}} {
		if Run(assets, false, runner, quit) == nil {
			t.Fatal("accepted absent editor")
		}
	}
	if Run(fstest.MapFS{"index.html": {}}, false, nil, quit) == nil {
		t.Fatal("accepted absent runner")
	}
}

// TestAssetHeaders permits embedded runtime scripts without permitting arbitrary document scripts.
func TestAssetHeaders(t *testing.T) {
	handler := secureAssets(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusOK) }))
	response := httptest.NewRecorder()
	handler.ServeHTTP(response, httptest.NewRequest(http.MethodGet, "http://wails.localhost/", nil))
	if response.Code != http.StatusOK || !strings.Contains(response.Header().Get("Content-Security-Policy"), "script-src 'self'") || response.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Fatal(response.Result().Header)
	}
}

// TestApplicationMenuRoutesFixedActions preserves About, native visibility commands and guarded Quit.
func TestApplicationMenuRoutesFixedActions(t *testing.T) {
	s := fileShell()
	quit := 0
	s.quit = func(context.Context) { quit++ }
	items := s.applicationMenu().SubMenu.Items
	for _, item := range items {
		if item.Click != nil {
			item.Click(nil)
		}
	}
	var commands, actions []string
	s.host.Command = func(_ context.Context, command string) { commands = append(commands, command) }
	s.host.ApplicationAction = func(action string) { actions = append(actions, action) }
	for _, item := range items {
		if item.Click != nil {
			item.Click(nil)
		}
	}
	if strings.Join(commands, ",") != "about" || strings.Join(actions, ",") != "hide,hide-others,show-all" || quit != 2 {
		t.Fatalf("commands %v, actions %v, quits %d", commands, actions, quit)
	}
}
