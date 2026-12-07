// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"context"
	"fmt"
	"path/filepath"
	"strings"

	"github.com/olelbis/foldmark-public/internal/documents"
)

// MarkdownFragment is chooser-selected source without a live document identity or native path.
type MarkdownFragment struct {
	Name              string `json:"name"`
	Source            string `json:"source"`
	Cancelled         bool   `json:"cancelled"`
	ImageLinksWarning bool   `json:"imageLinksWarning"`
}

// ReadSnippet reads portable Markdown without replacing the current file or recovery identity.
func (s *Shell) ReadSnippet() (MarkdownFragment, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	return s.chooseMarkdown(s.host.OpenSnippet, "snippet")
}

// chooseMarkdown validates one native selection with the bounded UTF-8 reader; callers hold fileMu.
func (s *Shell) chooseMarkdown(choose func(context.Context) (string, error), kind string) (MarkdownFragment, error) {
	if choose == nil {
		return MarkdownFragment{}, fmt.Errorf("native %s chooser is unavailable", kind)
	}
	path, err := choose(s.context())
	if err != nil {
		return MarkdownFragment{}, fmt.Errorf("could not open the %s chooser", kind)
	}
	if path == "" {
		return MarkdownFragment{Cancelled: true}, nil
	}
	ext := filepath.Ext(path)
	if !strings.EqualFold(ext, ".md") && !strings.EqualFold(ext, ".markdown") {
		return MarkdownFragment{}, fmt.Errorf("choose a Markdown %s", kind)
	}
	// A temporary session reuses file safety checks without selecting a new live save destination.
	fragment, err := documents.NewSession().Open(path)
	if err != nil {
		return MarkdownFragment{}, fmt.Errorf("open %s: %w", kind, safeNativeFileError(err))
	}
	return MarkdownFragment{Name: fragment.Name, Source: fragment.Source, ImageLinksWarning: hasRelativeImageReference(fragment.Source)}, nil
}
