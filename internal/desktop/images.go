// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"encoding/base64"
	"errors"
	"fmt"
	"io"
	"net/url"
	"os"
	"path"
	"path/filepath"
	"strings"
	"unicode"
)

const maxImageBytes = 8 << 20

// ImportedImage is a relative Markdown destination, never an absolute file path.
type ImportedImage struct {
	Path      string `json:"path"`
	Cancelled bool   `json:"cancelled"`
}

// ImportImage copies a chooser-selected raster image into images/ beside the
// current saved document. Exclusive creation prevents replacing an existing asset.
func (s *Shell) ImportImage() (ImportedImage, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	document := s.documents.Path()
	if document == "" {
		return ImportedImage{}, fmt.Errorf("save the Markdown document before inserting a local image")
	}
	if s.host.OpenImage == nil {
		return ImportedImage{}, fmt.Errorf("native image chooser is unavailable")
	}
	selected, err := s.host.OpenImage(s.context())
	if err != nil {
		return ImportedImage{}, fmt.Errorf("image dialog: %w", err)
	}
	if selected == "" {
		return ImportedImage{Cancelled: true}, nil
	}
	selectedRoot, err := os.OpenRoot(filepath.Dir(selected))
	if err != nil {
		return ImportedImage{}, fmt.Errorf("open selected image folder: %w", err)
	}
	defer selectedRoot.Close()
	filename := filepath.Base(selected)
	info, err := selectedRoot.Lstat(filename)
	if err != nil {
		return ImportedImage{}, fmt.Errorf("inspect image: %w", err)
	}
	if !info.Mode().IsRegular() || info.Size() > maxImageBytes {
		return ImportedImage{}, fmt.Errorf("choose a regular PNG, JPEG, GIF or WebP image up to 8 MiB")
	}
	input, err := selectedRoot.Open(filename)
	if err != nil {
		return ImportedImage{}, fmt.Errorf("open image: %w", err)
	}
	data, err := io.ReadAll(io.LimitReader(input, maxImageBytes+1))
	closeErr := input.Close()
	if err != nil {
		return ImportedImage{}, fmt.Errorf("read image: %w", err)
	}
	if closeErr != nil {
		return ImportedImage{}, fmt.Errorf("close image: %w", closeErr)
	}
	if len(data) > maxImageBytes {
		return ImportedImage{}, fmt.Errorf("image exceeds the 8 MiB limit")
	}
	media := imageMediaType(data)
	if media == "" {
		return ImportedImage{}, fmt.Errorf("unsupported image content")
	}
	// Keep generated destinations ASCII and free of Markdown punctuation.
	stem := strings.TrimSuffix(filepath.Base(selected), filepath.Ext(selected))
	var name strings.Builder
	for _, char := range strings.ToLower(stem) {
		if (char >= 'a' && char <= 'z') || (char >= '0' && char <= '9') {
			name.WriteRune(char)
		}
		if (char == '-' || char == '_') && name.Len() > 0 {
			name.WriteRune(char)
		}
		if unicode.IsSpace(char) && name.Len() > 0 {
			name.WriteByte('-')
		}
		if name.Len() >= 48 {
			break
		}
	}
	base := strings.Trim(name.String(), "-_")
	if base == "" {
		base = "image"
	}
	ext := map[string]string{"image/png": ".png", "image/jpeg": ".jpg", "image/gif": ".gif", "image/webp": ".webp"}[media]
	root, err := os.OpenRoot(filepath.Dir(document))
	if err != nil {
		return ImportedImage{}, fmt.Errorf("open document folder: %w", err)
	}
	defer root.Close()
	if err := root.Mkdir("images", 0755); err != nil && !errors.Is(err, os.ErrExist) {
		return ImportedImage{}, fmt.Errorf("create image folder: %w", err)
	}
	dirInfo, err := root.Lstat("images")
	if err != nil || !dirInfo.IsDir() || dirInfo.Mode()&os.ModeSymlink != 0 {
		return ImportedImage{}, fmt.Errorf("image folder must be a real directory")
	}
	for index := 0; index < 10000; index++ {
		filename := base + ext
		if index > 0 {
			filename = fmt.Sprintf("%s-%d%s", base, index+1, ext)
		}
		target := "images/" + filename
		file, err := root.OpenFile(target, os.O_WRONLY|os.O_CREATE|os.O_EXCL, 0644)
		if errors.Is(err, os.ErrExist) {
			continue
		}
		if err != nil {
			return ImportedImage{}, fmt.Errorf("create image asset: %w", err)
		}
		_, writeErr := file.Write(data)
		if writeErr == nil {
			writeErr = file.Sync()
		}
		closeErr := file.Close()
		if writeErr != nil || closeErr != nil {
			_ = root.Remove(target)
			return ImportedImage{}, fmt.Errorf("write image asset: %w", errors.Join(writeErr, closeErr))
		}
		return ImportedImage{Path: target}, nil
	}
	return ImportedImage{}, fmt.Errorf("too many image assets with this name")
}

// ResolveImage returns only verified raster bytes from beneath the selected
// document folder. Every component is checked so a symlink cannot escape it.
func (s *Shell) ResolveImage(relative string) (string, error) {
	s.fileMu.Lock()
	defer s.fileMu.Unlock()
	document := s.documents.Path()
	if document == "" {
		return "", nil
	}
	encoded := strings.ToLower(relative)
	if strings.Contains(encoded, "%2f") || strings.Contains(encoded, "%5c") {
		return "", fmt.Errorf("image path must be document-relative")
	}
	decoded, err := url.PathUnescape(relative)
	if err != nil {
		return "", fmt.Errorf("image path must be document-relative")
	}
	relative = decoded
	for strings.HasPrefix(relative, "./") {
		relative = strings.TrimPrefix(relative, "./")
	}
	if relative == "" || path.IsAbs(relative) || strings.ContainsAny(relative, "\\:%?#\x00") || strings.HasPrefix(relative, "~") {
		return "", fmt.Errorf("image path must be document-relative")
	}
	parts := strings.Split(relative, "/")
	root, err := os.OpenRoot(filepath.Dir(document))
	if err != nil {
		return "", fmt.Errorf("open document folder: %w", err)
	}
	defer root.Close()
	current := ""
	for index, part := range parts {
		if part == "" || part == "." || part == ".." {
			return "", fmt.Errorf("image path must be document-relative")
		}
		current = path.Join(current, part)
		info, err := root.Lstat(current)
		if errors.Is(err, os.ErrNotExist) {
			return "", nil
		}
		if err != nil {
			return "", fmt.Errorf("inspect image: %w", err)
		}
		if info.Mode()&os.ModeSymlink != 0 {
			return "", fmt.Errorf("image links are not followed")
		}
		if index != len(parts)-1 && !info.IsDir() {
			return "", fmt.Errorf("image path is not a directory")
		}
	}
	info, err := root.Stat(current)
	if err != nil {
		return "", fmt.Errorf("inspect image: %w", err)
	}
	if !info.Mode().IsRegular() || info.Size() > maxImageBytes {
		return "", fmt.Errorf("image exceeds the 8 MiB limit")
	}
	file, err := root.Open(current)
	if err != nil {
		return "", fmt.Errorf("open image: %w", err)
	}
	defer file.Close()
	data, err := io.ReadAll(io.LimitReader(file, maxImageBytes+1))
	if err != nil {
		return "", fmt.Errorf("read image: %w", err)
	}
	if len(data) > maxImageBytes {
		return "", fmt.Errorf("image exceeds the 8 MiB limit")
	}
	media := imageMediaType(data)
	if media == "" {
		return "", fmt.Errorf("unsupported image content")
	}
	return "data:" + media + ";base64," + base64.StdEncoding.EncodeToString(data), nil
}

// Accept only formats whose byte signatures match the inert raster allowlist.
func imageMediaType(data []byte) string {
	if len(data) >= 8 && string(data[:8]) == "\x89PNG\r\n\x1a\n" {
		return "image/png"
	}
	if len(data) >= 3 && data[0] == 0xff && data[1] == 0xd8 && data[2] == 0xff {
		return "image/jpeg"
	}
	if len(data) >= 6 && (string(data[:6]) == "GIF87a" || string(data[:6]) == "GIF89a") {
		return "image/gif"
	}
	if len(data) >= 12 && string(data[:4]) == "RIFF" && string(data[8:12]) == "WEBP" {
		return "image/webp"
	}
	return ""
}
