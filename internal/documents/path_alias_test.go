// SPDX-License-Identifier: GPL-3.0-only
package documents

import (
	"errors"
	"os"
	"path/filepath"
	"testing"
)

// TestAliasedConflictDestination protects the original through chooser paths using a directory alias.
func TestAliasedConflictDestination(t *testing.T) {
	for _, missing := range []bool{false, true} {
		for _, copy := range []bool{false, true} {
			name := "save-as"
			if copy {
				name = "copy"
			}
			if missing {
				name += "-missing"
			}
			t.Run(name, func(t *testing.T) {
				root := t.TempDir()
				dir := filepath.Join(root, "actual")
				if err := os.Mkdir(dir, 0700); err != nil {
					t.Fatal(err)
				}
				alias := filepath.Join(root, "alias")
				if err := os.Symlink(dir, alias); err != nil {
					t.Fatal(err)
				}
				original := filepath.Join(dir, "notes.md")
				target := filepath.Join(alias, "notes.md")
				putFixture(t, original, []byte("baseline"))
				s := NewSession()
				if _, err := s.Open(original); err != nil {
					t.Fatal(err)
				}
				if missing {
					if err := os.Remove(original); err != nil {
						t.Fatal(err)
					}
				} else {
					putFixture(t, original, []byte("external"))
				}
				var err error
				if copy {
					_, err = s.SaveCopy("local", target)
					if err == nil {
						t.Fatal("copy accepted an alias of original")
					}
				} else {
					_, err = s.Save("local", target)
					var conflict *ConflictError
					if !errors.As(err, &conflict) || conflict.Missing() != missing {
						t.Fatalf("Save As bypassed original conflict: %v", err)
					}
				}
				data, readErr := os.ReadFile(original)
				if missing {
					if !os.IsNotExist(readErr) {
						t.Fatalf("missing original recreated: %q %v", data, readErr)
					}
				} else if readErr != nil || string(data) != "external" {
					t.Fatalf("external edit overwritten: %q %v", data, readErr)
				}
				if s.Path() != original || string(s.baseline) != "baseline" {
					t.Fatal("failed save changed session")
				}
				if !copy {
					_, err := s.Save("local", target)
					var conflict *ConflictError
					if !errors.As(err, &conflict) {
						t.Fatalf("missing conflict: %v", err)
					}
					if _, err := s.ResolveConflict("local", conflict, "replace"); err != nil {
						t.Fatalf("explicit alias resolution failed: %v", err)
					}
					data, err := os.ReadFile(original)
					if err != nil || string(data) != "local" {
						t.Fatalf("explicit replace: %q %v", data, err)
					}
				}
			})
		}
	}
}
