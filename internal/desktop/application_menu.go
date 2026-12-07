// SPDX-License-Identifier: GPL-3.0-only
package desktop

import (
	"github.com/wailsapp/wails/v2/pkg/menu"
	"github.com/wailsapp/wails/v2/pkg/menu/keys"
)

// applicationMenu preserves native application commands while routing About to the interactive panel.
func (s *Shell) applicationMenu() *menu.MenuItem {
	result := menu.NewMenu()
	result.AddText("About Foldmark", nil, func(*menu.CallbackData) {
		if s.host.Command != nil {
			s.host.Command(s.context(), "about")
		}
	})
	result.AddSeparator()
	for _, action := range []struct {
		name, label string
		shortcut    *keys.Accelerator
	}{
		{"hide", "Hide Foldmark", keys.CmdOrCtrl("h")},
		{"hide-others", "Hide Others", keys.Combo("h", keys.CmdOrCtrlKey, keys.OptionOrAltKey)},
		{"show-all", "Show All", nil},
	} {
		result.AddText(action.label, action.shortcut, func(*menu.CallbackData) {
			if s.host.ApplicationAction != nil {
				s.host.ApplicationAction(action.name)
			}
		})
	}
	result.AddSeparator()
	result.AddText("Quit Foldmark", keys.CmdOrCtrl("q"), func(*menu.CallbackData) { s.quit(s.context()) })
	return menu.SubMenu("Foldmark", result)
}

// helpMenu opens the public bug report form only after the native menu is selected.
func (s *Shell) helpMenu() *menu.MenuItem {
	result := menu.NewMenu()
	result.AddText("Report a Problem", nil, func(*menu.CallbackData) {
		if ctx := s.context(); ctx != nil && s.host.OpenBrowser != nil {
			s.host.OpenBrowser(ctx, "https://github.com/olelbis/foldmark-public/issues/new?template=bug_report.yml")
		}
	})
	return menu.SubMenu("Help", result)
}
