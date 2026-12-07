// SPDX-License-Identifier: GPL-3.0-only
package desktop

import "strings"

// hasRelativeImageReference guards cross-folder saves without mistaking prose,
// code samples, or remote badges for assets that must travel with a document.
// Scan soft line breaks together; blank lines and fences end the scanned block.
// Uncertain reference-style images stay guarded rather than risking broken files.
func hasRelativeImageReference(source string) bool {
	// Normalize only the scan projection; the saved Markdown remains untouched.
	source = strings.ReplaceAll(strings.ReplaceAll(source, "\r\n", "\n"), "\r", "\n")
	var fence byte
	fenceWidth := 0
	var paragraph strings.Builder
	for _, line := range strings.Split(source, "\n") {
		marker, width := lineFence(line)
		if fence != 0 {
			trimmed := strings.TrimLeft(line, " ")
			if marker == fence && width >= fenceWidth && strings.TrimSpace(trimmed[width:]) == "" {
				fence = 0
			}
			continue
		}
		if strings.TrimSpace(line) == "" || marker != 0 {
			if paragraphHasRelativeImageReference(paragraph.String(), source) {
				return true
			}
			paragraph.Reset()
			if marker != 0 {
				fence, fenceWidth = marker, width
			}
			continue
		}
		paragraph.WriteString(line)
		paragraph.WriteByte('\n')
	}
	return paragraphHasRelativeImageReference(paragraph.String(), source)
}

// paragraphHasRelativeImageReference scans one non-fenced block, retaining soft
// breaks for labels, destinations and code spans without changing the document.
// Reference definitions are resolved against the complete scan projection.
func paragraphHasRelativeImageReference(line, source string) bool {
	for index := 0; index < len(line); {
		if line[index] == '\\' && index+1 < len(line) {
			index += 2
			continue
		}
		if line[index] == '`' {
			end := index
			for end < len(line) && line[end] == '`' {
				end++
			}
			if close := matchingBackticks(line, end, end-index); close >= 0 {
				index = close + end - index
				continue
			}
			index = end
			continue
		}
		if line[index] != '!' || index+1 >= len(line) || line[index+1] != '[' {
			index++
			continue
		}
		labelEnd := matchingDelimiter(line, index+1, '[', ']')
		if labelEnd < 0 {
			index++
			continue
		}
		after := labelEnd + 1
		if after < len(line) && line[after] == '(' {
			end := matchingDelimiter(line, after, '(', ')')
			if end > after && !remoteImageDestination(line[after+1:end]) {
				return true
			}
			if end > after {
				index = end + 1
				continue
			}
		} else if after < len(line) && line[after] == '[' {
			if end := matchingDelimiter(line, after, '[', ']'); end > after {
				label := line[after+1 : end]
				if label == "" {
					label = line[index+2 : labelEnd]
				}
				if remote, found := referenceImageDestination(source, label); !found || !remote {
					return true
				}
				index = end + 1
				continue
			}
		} else if remote, found := referenceImageDestination(source, line[index+2:labelEnd]); found && !remote {
			return true
		}
		index = after
	}
	return false
}

// lineFence recognizes an unindented GFM code fence, including up to three
// leading spaces. A longer indented line is ordinary text for this guard.
func lineFence(line string) (byte, int) {
	trimmed := strings.TrimLeft(line, " ")
	if len(line)-len(trimmed) > 3 || len(trimmed) < 3 || (trimmed[0] != '`' && trimmed[0] != '~') {
		return 0, 0
	}
	width := 0
	for width < len(trimmed) && trimmed[width] == trimmed[0] {
		width++
	}
	if width < 3 {
		return 0, 0
	}
	return trimmed[0], width
}

// matchingDelimiter skips escaped punctuation and balanced nested pairs.
func matchingDelimiter(line string, start int, opening, closing byte) int {
	depth := 0
	for index := start; index < len(line); index++ {
		if line[index] == '\\' {
			index++
			continue
		}
		if line[index] == opening {
			depth++
		} else if line[index] == closing {
			depth--
			if depth == 0 {
				return index
			}
		}
	}
	return -1
}

func matchingBackticks(line string, start, width int) int {
	for index := start; index < len(line); {
		if line[index] != '`' {
			index++
			continue
		}
		end := index
		for end < len(line) && line[end] == '`' {
			end++
		}
		if end-index == width {
			return index
		}
		index = end
	}
	return -1
}

func remoteImageDestination(destination string) bool {
	value := strings.TrimSpace(strings.TrimLeft(strings.TrimSpace(destination), "<"))
	value = strings.ToLower(value)
	return strings.HasPrefix(value, "https://") || strings.HasPrefix(value, "http://") || strings.HasPrefix(value, "data:") || strings.HasPrefix(value, "//")
}

// Resolve reference-style images so remote badges do not block Save As.
// Explicit unresolved references remain guarded; a shortcut with no matching
// definition is ordinary text and has no local asset to move.
func referenceImageDestination(source, label string) (remote, found bool) {
	label = strings.ToLower(strings.TrimSpace(label))
	if label == "" {
		return false, false
	}
	for _, line := range strings.Split(source, "\n") {
		line = strings.ToLower(strings.TrimSpace(line))
		prefix := "[" + label + "]:"
		if strings.HasPrefix(line, prefix) {
			return remoteImageDestination(strings.TrimSpace(strings.TrimPrefix(line, prefix))), true
		}
	}
	return false, false
}
