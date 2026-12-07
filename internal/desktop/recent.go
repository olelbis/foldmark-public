// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"os"
	"path/filepath"
	"sync"
)

const recentLimit = 10

// RecentDocument gives the local sidebar enough context to distinguish equal
// basenames. The identifier remains opaque and is the only value accepted back.
type RecentDocument struct {
	ID     string `json:"id"`
	Name   string `json:"name"`
	Folder string `json:"folder"`
	Path   string `json:"path"`
}

// recentStore keeps only file locations selected by the native host. A missing or
// unreadable history cannot prevent the editor from opening a document.
type recentStore struct {
	mu    sync.Mutex
	path  string
	files []string
}

func newRecentStore() *recentStore {
	dir, err := os.UserConfigDir()
	if err != nil {
		return &recentStore{}
	}
	store := &recentStore{path: filepath.Join(dir, "Foldmark", "recent.json")}
	data, err := os.ReadFile(store.path)
	if err == nil {
		_ = json.Unmarshal(data, &store.files)
		if len(store.files) > recentLimit {
			store.files = store.files[:recentLimit]
		}
	}
	return store
}

func (r *recentStore) list() []RecentDocument {
	r.mu.Lock()
	defer r.mu.Unlock()
	result := make([]RecentDocument, 0, len(r.files))
	for _, path := range r.files {
		result = append(result, RecentDocument{ID: recentID(path), Name: filepath.Base(path), Folder: filepath.Base(filepath.Dir(path)), Path: path})
	}
	return result
}

func (r *recentStore) pathFor(id string) string {
	r.mu.Lock()
	defer r.mu.Unlock()
	for _, path := range r.files {
		if recentID(path) == id {
			return path
		}
	}
	return ""
}

// A stable opaque ID prevents a stale menu index from opening a different file
// if another Finder request changes the recent-file order.
func recentID(path string) string {
	hash := sha256.Sum256([]byte(path))
	return hex.EncodeToString(hash[:])
}

func (r *recentStore) add(path string) {
	if path == "" {
		return
	}
	r.mu.Lock()
	defer r.mu.Unlock()
	files := []string{path}
	for _, old := range r.files {
		if old != path && len(files) < recentLimit {
			files = append(files, old)
		}
	}
	r.files = files
	if r.path == "" {
		return
	}
	if err := os.MkdirAll(filepath.Dir(r.path), 0700); err != nil {
		return
	}
	data, err := json.Marshal(files)
	if err != nil {
		return
	}
	tmp, err := os.CreateTemp(filepath.Dir(r.path), ".recent-*")
	if err != nil {
		return
	}
	defer os.Remove(tmp.Name())
	if err = tmp.Chmod(0600); err == nil {
		_, err = tmp.Write(data)
	}
	if err == nil {
		err = tmp.Sync()
	}
	if closeErr := tmp.Close(); err == nil {
		err = closeErr
	}
	if err == nil {
		_ = os.Rename(tmp.Name(), r.path)
	}
}
