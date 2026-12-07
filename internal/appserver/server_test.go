// SPDX-License-Identifier: GPL-3.0-only
package appserver

import (
	"io/fs"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
)

// TestReadOnlyLoopbackHost verifies host, method, path, and response boundaries.
func TestReadOnlyLoopbackHost(t *testing.T) {
	assets := fstest.MapFS{
		"index.html":    {Data: []byte("<h1>Foldmark</h1>")},
		"assets/app.js": {Data: []byte("export {}")},
	}
	handler, err := New(assets)
	if err != nil {
		t.Fatal(err)
	}
	cases := []struct {
		name, method, url string
		status            int
		contains          string
	}{
		{"home", "GET", "http://127.0.0.1:4174/", 200, "Foldmark"},
		{"asset", "GET", "http://localhost/assets/app.js", 200, "export"},
		{"health", "GET", "http://[::1]:4174/healthz", 200, "m1-prototype"},
		{"health head", "HEAD", "http://localhost/healthz", 200, ""},
		{"home head", "HEAD", "http://localhost/", 200, ""},
		{"remote", "GET", "http://attacker.invalid/", 403, "Loopback"},
		{"remote port", "GET", "http://attacker.invalid:4174/", 403, "Loopback"},
		{"write", "POST", "http://localhost/", 405, "Read-only"},
		{"missing", "GET", "http://localhost/missing", 404, ""},
		{"directory", "GET", "http://localhost/assets/", 404, ""},
		{"traversal", "GET", "http://localhost/../private.md", 404, ""},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			response := httptest.NewRecorder()
			handler.ServeHTTP(response, httptest.NewRequest(tc.method, tc.url, nil))
			if response.Code != tc.status {
				t.Fatalf("status %d, want %d", response.Code, tc.status)
			}
			if !strings.Contains(response.Body.String(), tc.contains) {
				t.Fatalf("unexpected response %q", response.Body.String())
			}
			if response.Header().Get("X-Content-Type-Options") != "nosniff" {
				t.Fatal("missing content-type protection")
			}
			if !strings.Contains(response.Header().Get("Content-Security-Policy"), "script-src 'self'") {
				t.Fatal("missing script boundary")
			}
		})
	}
}

// TestMissingBuild reports unavailable assets instead of starting a broken prototype.
func TestMissingBuild(t *testing.T) {
	for _, assets := range []fs.FS{nil, fstest.MapFS{}} {
		if _, err := New(assets); err == nil {
			t.Fatal("expected missing-build error")
		}
	}
}
