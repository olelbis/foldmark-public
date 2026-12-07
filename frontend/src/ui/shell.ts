// SPDX-License-Identifier: GPL-3.0-only
/** Render trusted UI markup only; imported Markdown never enters an HTML sink. */
export function workspaceShell(): string {
  return `
    <div class="workspace">
      <aside class="sidebar" aria-label="Workspace">
        <a class="brand" href="/" aria-label="Foldmark home"><img src="./brand/app-icon.png" alt="" width="35" height="35">Foldmark<span>.</span></a>
        <p class="sidebar-label">YOUR SPACE</p>
        <div class="document-item"><span aria-hidden="true">▤</span><span data-filename>Scratchpad.md</span></div>
        <section class="sidebar-navigation" aria-label="Sidebar navigation">
          <div class="sidebar-switch" role="group" aria-label="Sidebar view">
            <button type="button" data-sidebar-view="recent" aria-pressed="true" aria-controls="sidebar-content">Recent</button>
            <button type="button" data-sidebar-view="outline" aria-pressed="false" aria-controls="sidebar-content" title="Outline (⌘⌥O)">Outline</button>
            <button type="button" data-sidebar-toggle aria-label="Hide sidebar panel" aria-expanded="true" aria-controls="sidebar-content">−</button>
          </div>
          <div id="sidebar-content" class="sidebar-content">
            <section class="recent-files" aria-label="Recent files"><div data-recent-list>No recent files in the browser preview.</div></section>
            <nav class="document-outline" aria-label="Document outline" hidden><p data-outline-empty>No headings yet.</p><ol data-outline-list></ol></nav>
          </div>
        </section>
        <div class="document-jump" role="group" aria-label="Document navigation" hidden><button type="button" data-action="jump-top" aria-label="Go to start of document" title="Go to start">↑</button><button type="button" data-action="jump-end" aria-label="Go to end of document" title="Go to end">↓</button></div>
        <div class="sidebar-bottom"><span class="prototype-tag">M3 · Browser preview</span><p>A small beginning.<br>A little room to think.</p></div>
      </aside>
      <main class="main-panel">
        <header class="workspace-header"><div><span class="breadcrumb">Workspace /</span> <span data-filename>Scratchpad.md</span></div>
          <div class="file-actions" aria-label="File and export commands">
            <div class="header-menu-control">
              <button type="button" data-header-menu="file" aria-haspopup="menu" aria-expanded="false" aria-controls="header-file-menu">File <span aria-hidden="true">⌄</span></button>
              <div id="header-file-menu" class="header-menu" role="menu" aria-label="File" hidden>
                <button type="button" role="menuitem" aria-label="New" data-action="new" hidden><span>New</span><kbd>⌘N</kbd></button>
                <button type="button" role="menuitem" data-action="new-from-template" hidden><span>New from template…</span></button>
                <button type="button" role="menuitem" data-action="open">Open Markdown</button>
                <button type="button" role="menuitem" data-action="download">Download .md</button>
                <button type="button" role="menuitem" aria-label="Save As…" data-action="save-as" hidden><span>Save As…</span><kbd>⇧⌘S</kbd></button>
              </div>
            </div>
            <div class="header-menu-control" data-export-control hidden>
              <button type="button" data-header-menu="export" aria-haspopup="menu" aria-expanded="false" aria-controls="header-export-menu">Export <span aria-hidden="true">⌄</span></button>
              <div id="header-export-menu" class="header-menu" role="menu" aria-label="Export" hidden>
                <button type="button" role="menuitem" aria-label="HTML…" data-action="export-html" hidden><span>HTML…</span><kbd>⇧⌘E</kbd></button>
                <button type="button" role="menuitem" data-action="export-pdf" hidden>PDF…</button>
              </div>
            </div>
            <button type="button" data-action="copy-formatted" hidden>Copy formatted</button>
          </div>
        </header>
        <section class="document-panel" aria-label="Markdown workspace">
          <div class="document-toolbar" role="toolbar" aria-label="Formatting">
            <select aria-label="Paragraph style"><option value="0">Paragraph</option><option value="1">Heading 1</option><option value="2">Heading 2</option><option value="3">Heading 3</option><option value="4">Heading 4</option><option value="5">Heading 5</option><option value="6">Heading 6</option></select>
            <span class="toolbar-divider" aria-hidden="true"></span>
            <button type="button" data-action="bold" aria-label="Bold" title="Bold (⌘B)"><strong>B</strong></button>
            <button type="button" data-action="italic" aria-label="Italic" title="Italic (⌘I)"><em>I</em></button>
            <button type="button" data-action="strikethrough" aria-label="Strikethrough" title="Strikethrough"><s>S</s></button>
            <button type="button" data-action="bullet" aria-label="Bullet list" title="Bullet list">☷</button>
            <button type="button" data-action="ordered" aria-label="Numbered list" title="Numbered list">1.</button>
            <button type="button" data-action="task" aria-label="Task list" title="Task list">☐</button>
            <button type="button" data-action="quote" aria-label="Quote" title="Quote">❝</button>
            <button type="button" data-action="link" aria-label="Insert or edit link" title="Insert or edit link (⌘K)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M10 13a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7l-1.7 1.7M14 11a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7l1.7-1.7"/></svg></button>
            <div class="insert-control">
              <button type="button" data-action="insert-menu" aria-haspopup="menu" aria-expanded="false" aria-controls="insert-menu">Insert <span aria-hidden="true">⌄</span></button>
              <div id="insert-menu" class="insert-menu" role="menu" aria-label="Insert" hidden>
                <button type="button" role="menuitem" data-action="outdent" aria-label="Reduce list indentation">⇤ <span>Reduce list indentation</span><kbd>⇧Tab</kbd></button>
                <button type="button" role="menuitem" data-action="indent" aria-label="Indent list item">⇥ <span>Indent list item</span><kbd>Tab</kbd></button>
                <button type="button" role="menuitem" data-action="code-block" aria-label="Insert or edit code block">{ } <span>Code block</span></button>
                <button type="button" role="menuitem" data-action="image" aria-label="Insert local image" hidden>▧ <span>Local image…</span></button>
                <button type="button" role="menuitem" data-action="snippet" aria-label="Insert Markdown snippet" hidden>▤ <span>Markdown snippet…</span></button>
                <button type="button" role="menuitem" data-action="horizontal-rule" aria-label="Insert horizontal rule">— <span>Horizontal rule</span></button>
                <button type="button" role="menuitem" data-action="hard-break" aria-label="Insert line break">↵ <span>Line break</span><kbd>⇧Enter</kbd></button>
              </div>
            </div>
            <span class="toolbar-divider" aria-hidden="true"></span>
            <button type="button" data-action="find" aria-label="Find and replace" title="Find (⌘F)"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/></svg></button>
            <button type="button" data-action="undo" aria-label="Undo" title="Undo">↶</button>
            <button type="button" data-action="redo" aria-label="Redo" title="Redo">↷</button>
            <div class="mode-switch" role="group" aria-label="Editor mode"><button type="button" data-mode="visual" aria-pressed="true">Visual</button><button type="button" data-mode="source" aria-pressed="false">Markdown</button></div>
          </div>
          <form class="search-panel" role="search" aria-label="Find and replace" hidden>
            <div class="search-fields"><label>Find<input type="text" data-search-query aria-label="Find text" autocomplete="off" spellcheck="false"></label><label>Replace<input type="text" data-search-replacement aria-label="Replace with" autocomplete="off" spellcheck="false"></label></div>
            <div class="search-actions"><label class="search-case"><input type="checkbox" data-search-case> Match case</label><output data-search-status aria-live="polite">Enter text to search</output><button type="button" data-action="search-prev">Previous</button><button type="button" data-action="search-next">Next</button><button type="button" data-action="search-replace">Replace</button><button type="button" data-action="search-replace-all">Replace all</button><button type="button" data-action="search-close" aria-label="Close find and replace">×</button></div>
            <p class="search-note">Visual searches displayed text; Markdown searches the full source. Table replacements update the source without changing modes.</p>
          </form>
          <form class="table-popover" aria-label="Edit table cell" hidden>
            <strong data-table-title>Table cell</strong>
            <div class="table-cell-toolbar" role="group" aria-label="Cell formatting">
              <button type="button" data-action="cell-bold" aria-label="Bold cell text" aria-pressed="false"><strong>B</strong></button>
              <button type="button" data-action="cell-italic" aria-label="Italic cell text" aria-pressed="false"><em>I</em></button>
              <button type="button" data-action="cell-link">Link</button>
              <button type="button" data-action="cell-undo" aria-label="Undo cell edit">↶</button>
              <button type="button" data-action="cell-redo" aria-label="Redo cell edit">↷</button>
            </div>
            <label>Cell content<textarea data-table-content rows="3" aria-describedby="table-cell-help" spellcheck="false"></textarea></label>
            <p id="table-cell-help">Select text, then choose Bold, Italic or Link. The preview shows the result.</p>
            <div class="cell-link-fields" hidden>
              <label>Link text<input data-cell-link-label autocomplete="off"></label>
              <label>Destination<input data-cell-link-url inputmode="url" placeholder="https://example.com" autocomplete="off"></label>
              <div class="link-popover-actions"><button type="button" data-action="cell-link-cancel">Cancel link</button><button type="button" data-action="cell-link-apply">Apply link</button></div>
            </div>
            <div class="table-cell-preview" role="region" aria-label="Cell preview"></div>
            <label>Column alignment<select data-table-alignment aria-label="Column alignment"><option value="">Default</option><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label>
            <p data-table-error role="alert" hidden></p>
            <div class="link-popover-actions"><button type="button" data-action="table-cancel">Cancel</button><button class="primary" type="submit">Apply cell</button></div>
          </form>
          <form class="link-popover" aria-label="Insert or edit link" hidden>
            <label>Text<input type="text" data-link-label autocomplete="off" required></label>
            <label>Destination<input type="text" data-link-url inputmode="url" placeholder="https://example.com" autocomplete="off" required></label>
            <div class="link-popover-actions"><button type="button" data-action="link-cancel">Cancel</button><button class="primary" type="submit">Apply link</button></div>
          </form>
          <form class="code-popover" aria-label="Insert or edit code block" hidden>
            <label>Language (optional)<input type="text" data-code-language maxlength="32" autocomplete="off" placeholder="go"></label>
            <div class="link-popover-actions"><button type="button" data-action="code-cancel">Cancel</button><button class="primary" type="submit">Apply code block</button></div>
          </form>
          <div class="paste-popover" role="dialog" aria-label="Paste formatted text into code" hidden>
            <p>Markdown formatting will appear as literal text in this code block.</p>
            <div class="link-popover-actions"><button type="button" data-action="paste-code-cancel">Cancel</button><button class="primary" type="button" data-action="paste-code-confirm">Paste as code</button></div>
          </div>
          <div class="notice" role="alert" hidden><span data-notice-message></span><button type="button" class="notice-close" data-action="dismiss-notice" aria-label="Dismiss message" title="Dismiss message"></button></div>
          <div class="document-scroll"><div class="page-caption">A LITTLE SPACE TO THINK</div><div id="editor"></div></div>
          <footer class="document-status"><span data-status role="status">No edits</span><span data-word-count aria-live="off">0 words</span><span data-mode-label>Visual Markdown</span><span data-format-label aria-label="Current formatting" aria-live="polite">Paragraph</span><span>Local file · UTF-8</span></footer>
        </section>
        <p class="prototype-note">Browser preview · Download creates a new file. Native Save and recovery are available in local desktop builds.</p>
        <input type="file" accept=".md,.markdown,text/markdown,text/plain" aria-label="Open Markdown file" hidden>
      </main>
    </div>`;
}
