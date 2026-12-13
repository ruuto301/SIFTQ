export const DS_CSS = `
/* DS page frame: full width; the shell below owns the single-pane memo card. */
.ds-page {
  width: 100%;
}

/* DS shell: single-pane memo editor card on a gray page background. */
.ds {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 152px);
  min-height: 320px;
  padding: 10px;
  background: #cccccc;
  color: #303030;
}

.ds__pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  background: #d8d8d8;
  border: 2px solid #1f1f1f;
  border-radius: 12px;
  box-shadow: 0 1px 2px rgb(0 0 0 / 5%);
}

.ds__pane--memo {
  min-height: 0;
}

.ds-memo {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #d8d8d8;
}

.ds-memo__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 12px 16px 8px;
}

.ds-memo__description-field {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ds-memo__description-field .description-tabs__panel {
  gap: 4px;
}

.ds-memo__description-field .description-tabs__panel[hidden] {
  display: none;
}

.ds-memo__editor,
.ds-memo__preview {
  flex: 1;
  min-height: 160px;
  padding: 10px 12px;
  border: 2px solid #1f1f1f;
  border-radius: 8px;
  background: #e4e4e4;
  color: #303030;
}

.ds-memo__editor {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  line-height: 1.7;
  overflow: auto;
}

.ds-memo__editor:focus-visible {
  outline: 2px solid #1f1f1f;
  outline-offset: 2px;
}

.ds-memo__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0 16px 12px;
}

.ds-memo__status {
  font-size: 11px;
  color: #555555;
}

.ds-memo__status--dirty,
.ds-memo__status--saving,
.ds-memo__status--error {
  color: #1f1f1f;
  font-weight: 700;
}

.ds-memo__status--saved {
  color: #555555;
  font-weight: 700;
}

.ds-memo__hint {
  font-size: 11px;
  color: #555555;
}

.ds-memo__save {
  margin-left: auto;
}

.ds-memo__error {
  margin: 0 16px 12px;
  padding: 8px 12px;
  border: 1px solid #1f1f1f;
  border-radius: 8px;
  background: #e8e8e8;
  color: #303030;
  font-size: 12px;
}

.ds .button {
  color: #303030;
  border-radius: 8px;
}

.ds .button.small {
  min-height: 28px;
  padding: 4px 12px;
  font-size: 12px;
}

@media (width < 60rem) {
  .ds {
    height: calc(100dvh - 152px);
    min-height: 320px;
  }
}
`;
