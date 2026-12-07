// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"fmt"
	"strings"
)

const maxFormattedClipboardBytes = 32 << 20

// CopyFormatted publishes one trusted, rendered HTML copy and its plain-text fallback.
// It never changes the Markdown document or its native file identity.
func (s *Shell) CopyFormatted(html, plain string) error {
	if html == "" || plain == "" {
		return fmt.Errorf("formatted copy requires HTML and plain text")
	}
	if len(html)+len(plain) > maxFormattedClipboardBytes {
		return fmt.Errorf("formatted copy exceeds the 32 MiB clipboard limit")
	}
	write := s.clipboardWriter
	if write == nil {
		write = writeFormattedPasteboard
	}
	if err := write(html, plain); err != nil {
		return fmt.Errorf("copy formatted text: %w", err)
	}
	return nil
}

// CopyCode publishes one fenced block's literal contents without its Markdown fences.
func (s *Shell) CopyCode(code string) error {
	if code == "" {
		return fmt.Errorf("the code block is empty")
	}
	if len(code) > maxFormattedClipboardBytes {
		return fmt.Errorf("code exceeds the 32 MiB clipboard limit")
	}
	// C strings stop at NUL; fail visibly rather than copying a truncated command.
	if strings.IndexByte(code, 0) >= 0 {
		return fmt.Errorf("code contains a NUL character")
	}
	write := s.codeWriter
	if write == nil {
		write = writePlainPasteboard
	}
	if err := write(code); err != nil {
		return fmt.Errorf("copy code: %w", err)
	}
	return nil
}
