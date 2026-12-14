export const DS_CSS = `
/* DS page frame: matches .page (Tasks) max-width and padding. */
.ds-page {
  margin: 0 auto;
  max-width: 1180px;
  padding: 24px;
  width: 100%;
}

/* DS shell: flat single-pane memo editor on the page background. */
.ds {
  display: flex;
  flex-direction: column;
  height: calc(100vh - 152px);
  min-height: 320px;
  background: #cccccc;
  color: #303030;
}

.ds__pane {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  background: transparent;
  border: 0;
}

.ds__pane--memo {
  min-height: 0;
}

.ds-memo {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: transparent;
}

.ds-memo__body {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  padding: 0 0 12px;
}

.ds-memo__description-field {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ds-memo__description-field .description-tabs__panel {
  gap: 4px;
}

.ds-memo__editor,
.ds-memo__preview {
  flex: 1;
  min-height: 160px;
  padding: 16px 20px;
  border: 1px solid #b0b0b0;
  border-radius: 8px;
  background: #fafafa;
  color: #1f1f1f;
}

.ds-memo__editor {
  font: inherit;
  font-size: 14.5px;
  line-height: 1.7;
  overflow: auto;
}

.ds-memo__editor:focus,
.ds-memo__editor:focus-visible {
  border-color: #1f1f1f;
  outline: 2px solid #1f1f1f;
  outline-offset: 2px;
}

.ds-memo__foot {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  padding: 0;
}

.ds-memo__status {
  font-size: 12px;
  color: #555555;
}

.ds-memo__status--dirty,
.ds-memo__status--error {
  color: #1f1f1f;
  font-weight: 700;
}

.ds-memo__status--saving,
.ds-memo__status--saved {
  color: #555555;
  font-weight: 400;
}

.ds-memo__hint {
  font-size: 12px;
  color: #555555;
}

.ds-memo__save {
  margin-left: auto;
}

.ds-memo__error {
  margin: 8px 0 0;
  padding: 8px 12px;
  border: 1px solid #1f1f1f;
  border-radius: 8px;
  background: #fafafa;
  color: #1f1f1f;
  font-size: 12px;
}

.ds .button {
  border-radius: 8px;
}

.ds .button.small {
  min-height: 28px;
  padding: 4px 12px;
  font-size: 12px;
}

@media (width < 40rem) {
  .ds-page {
    padding: 16px;
  }
}

@media (width < 60rem) {
  .ds {
    height: calc(100dvh - 152px);
    min-height: 320px;
  }
}
`;
