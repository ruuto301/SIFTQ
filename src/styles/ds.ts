export const DS_CSS = `
/* DS page frame: aligned 1360px board on #cccccc page background with Google Keep dark theme. */
.ds-page {
  background: #cccccc;
  display: flex;
  justify-content: center;
  padding: 20px 24px 24px;
  width: 100%;
}

.ds {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 1360px;
  height: calc(100dvh - 115px);
  min-height: 320px;
  background: #cccccc;
  color: #e8eaed;
  font-family: Roboto, "Noto Sans JP", "Yu Gothic UI", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

.ds-board {
  width: 100%;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid #5f6368;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.24);
  background: #202124;
}

.ds-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  height: 38px;
  padding: 0 14px;
  background: #17181b;
  border-bottom: 1px solid #3c4043;
  color: #e8eaed;
  flex-shrink: 0;
}

.ds-toolbar__right {
  display: flex;
  align-items: center;
  gap: 10px;
}

.ds-memo__status {
  font-size: 12px;
  color: #e8eaed;
}

.ds-memo__status--dirty,
.ds-memo__status--error {
  color: #e8eaed;
  font-weight: 700;
}

.ds-memo__status--saving,
.ds-memo__status--saved {
  color: #e8eaed;
  font-weight: 400;
}

.ds-save-btn {
  height: 26px;
  padding: 0 12px;
  border: 1px solid #5f6368;
  border-radius: 4px;
  background: #28292c;
  color: #e8eaed;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}

.ds-save-btn:hover {
  background: #3c4043;
}

.ds-memo__error {
  margin: 0;
  padding: 8px 14px;
  border-bottom: 1px solid #3c4043;
  background: #28292c;
  color: #f28b82;
  font-size: 12px;
}

.ds-memo__workspace {
  flex: 1;
  min-height: 0;
  display: flex;
  background: #202124;
}

.ds-memo__pane {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow-y: auto;
  background: #202124;
}

.ds-memo__pane-inner {
  padding: 36px 40px 96px;
  min-height: 100%;
}

.ds-memo__pane--edit .ds-memo__pane-inner {
  padding: 0;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.ds[data-ds-mode="edit"] .ds-memo__pane--preview,
.ds[data-ds-mode="preview"] .ds-memo__pane--edit {
  display: none;
}

/* Center gutter (30px) with SVG mode & sync-scroll controls. */
.ds-gutter {
  width: 30px;
  flex-shrink: 0;
  background: #28292c;
  border-left: 1px solid #3c4043;
  border-right: 1px solid #3c4043;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  user-select: none;
}

.ds-gutter__group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.ds-gutter-btn {
  width: 22px;
  height: 22px;
  padding: 0;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #e8eaed;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.ds-gutter-btn:hover {
  background: #3c4043;
  color: #e8eaed;
}

.ds-gutter-btn.is-active {
  background: #e8eaed;
  color: #202124;
}

/* CodeMirror 6 editor surface & Google Keep dark syntax. */
.ds-memo__pane--edit .cm-editor {
  flex: 1;
  min-height: 100%;
  font-family: Roboto, "Noto Sans JP", "Yu Gothic UI", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 15.5px;
  line-height: 1.75;
  color: #e8eaed;
  background: #202124;
}

.ds-memo__pane--edit .cm-editor.cm-focused {
  outline: none;
}

.ds-memo__pane--edit .cm-scroller {
  flex: 1;
  min-height: 100%;
  font-family: inherit;
  overflow: visible;
}

.ds-memo__pane--edit .cm-content {
  padding: 36px 40px 96px;
  min-height: 100%;
  caret-color: #e8eaed;
}

.ds-memo__pane--edit .cm-line {
  padding: 1px 0;
}

.cm-md-h1 {
  font-size: 1.75em;
  font-weight: 700;
  line-height: 1.4;
  color: #e8eaed;
}

.cm-md-h2 {
  font-size: 1.4em;
  font-weight: 700;
  line-height: 1.45;
  color: #e8eaed;
}

.cm-md-h3 {
  font-size: 1.18em;
  font-weight: 700;
  line-height: 1.5;
  color: #e8eaed;
}

.cm-md-mark {
  color: #9aa0a6;
  font-weight: 400;
}

.cm-md-bold {
  font-weight: 700;
}

.cm-md-italic {
  font-style: italic;
}

.cm-md-strike {
  text-decoration: line-through;
  color: #9aa0a6;
}

.cm-md-link {
  color: #e8eaed;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.cm-md-code {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  background: #28292c;
  color: #e8eaed;
  padding: 1px 4px;
  border-radius: 3px;
  font-size: 0.9em;
}

/* Preview pane overrides for DS Keep dark paper surface (Tasks/Ideas .description-preview stays untouched). */
.ds-memo__preview {
  background: #202124;
  border: 0;
  border-radius: 0;
  overflow: visible;
  font-family: Roboto, "Noto Sans JP", "Yu Gothic UI", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
  font-size: 15.5px;
  line-height: 1.75;
  color: #e8eaed;
  word-break: break-word;
}

.ds-memo__preview h1,
.ds-memo__preview h2 {
  margin: 1.4em 0 0.7em;
  padding-bottom: 0.3em;
  border-bottom: 1px solid #3c4043;
  font-weight: 700;
  line-height: 1.4;
  color: #e8eaed;
}

.ds-memo__preview h1:first-child,
.ds-memo__preview h2:first-child {
  margin-top: 0;
}

.ds-memo__preview h1 {
  font-size: 1.75em;
}

.ds-memo__preview h2 {
  font-size: 1.4em;
}

.ds-memo__preview h3 {
  font-size: 1.18em;
  font-weight: 700;
  line-height: 1.5;
  color: #e8eaed;
  margin: 1.1em 0 0.5em;
}

.ds-memo__preview p {
  margin: 0.75em 0;
}

.ds-memo__preview ul,
.ds-memo__preview ol {
  margin: 0.5em 0;
  padding-left: 1.6em;
}

.ds-memo__preview li {
  margin: 0.25em 0;
}

.ds-memo__preview li.task-list-item {
  list-style: none;
  margin-left: -1.35em;
}

.ds-memo__preview input[type="checkbox"] {
  width: 15px;
  height: 15px;
  margin: 0 8px 0 0;
  vertical-align: -2px;
  accent-color: #e8eaed;
}

.ds-memo__preview a {
  color: #e8eaed;
  text-decoration: underline;
  text-underline-offset: 3px;
  font-weight: 600;
}

.ds-memo__preview code {
  background: #28292c;
  color: #e8eaed;
}

.ds-memo__preview pre {
  background: #28292c;
  color: #e8eaed;
}

.ds-memo__preview pre code {
  background: transparent;
  color: inherit;
}

.ds-memo__preview blockquote {
  border-left: 3px solid #5f6368;
  color: #9aa0a6;
}

.ds-memo__preview td,
.ds-memo__preview th {
  border: 1px solid #3c4043;
}

@media (max-width: 900px) {
  .ds-page {
    padding: 12px 12px 12px;
  }

  .ds {
    height: calc(100dvh - 152px);
    min-height: 320px;
  }

  .ds-memo__pane-inner {
    padding: 20px 16px 72px;
  }

  .ds-memo__pane--edit .ds-memo__pane-inner {
    padding: 0;
  }

  .ds-memo__pane--edit .cm-content {
    padding: 20px 16px 72px;
  }

  .ds-mode-tab--split {
    display: none;
  }

  .ds[data-ds-mode="split"] .ds-memo__pane--preview {
    display: none;
  }
}
`;
