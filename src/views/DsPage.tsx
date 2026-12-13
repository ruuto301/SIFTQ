import type { FC } from "hono/jsx";
import type { DsMemo } from "../ds-memo";
import {
  DescriptionTabList,
  descriptionDefaultTab,
  descriptionPanelId,
  descriptionTabId,
} from "../components/DescriptionTabs";
import { DescriptionContent } from "../components/DescriptionContent";

function MemoDescriptionField({ content }: { content: string }) {
  const selected = descriptionDefaultTab(content);
  return (
    <div class="ds-memo__description-field" data-description-tabs data-default-tab={selected}>
      <DescriptionTabList prefix="ds-description" selected={selected} />
      <div
        id={descriptionPanelId("ds-description", "edit")}
        class="description-tabs__panel"
        role="tabpanel"
        aria-labelledby={descriptionTabId("ds-description", "edit")}
        data-description-panel="edit"
        hidden={selected !== "edit"}
      >
        <div
          aria-label="Description"
          class="description-editor ds-memo__editor"
          contenteditable={true}
          data-description-editor
          id="ds-description-editor"
          role="textbox"
          aria-multiline="true"
        >
          <DescriptionContent description={content} />
        </div>
        <textarea
          class="ds-memo__content"
          id="ds-memo-content"
          name="content"
          data-description-value
          hidden
        >
          {content}
        </textarea>
      </div>
      <div
        id={descriptionPanelId("ds-description", "preview")}
        class="description-tabs__panel description-preview ds-memo__preview"
        role="tabpanel"
        aria-labelledby={descriptionTabId("ds-description", "preview")}
        data-description-panel="preview"
        data-description-preview
        hidden={selected !== "preview"}
      ></div>
    </div>
  );
}

export const DsPage: FC<{ memo: DsMemo }> = ({ memo }) => {
  return (
    <div class="ds-page">
      <div class="ds" id="ds-root" data-ds-version={memo.version}>
        <section class="ds__pane ds__pane--memo">
          <div class="ds-memo" id="ds-memo">
            <div class="ds-memo__body">
              <MemoDescriptionField content={memo.content} />
            </div>
            <div class="ds-memo__foot">
              <span class="ds-memo__status" id="ds-memo-status" role="status" aria-live="polite"></span>
              <span class="ds-memo__hint">Ctrl + S で保存 / Esc で取り消し</span>
              <button type="button" class="button ds-memo__save" id="ds-memo-save">
                保存
              </button>
            </div>
            <p class="ds-memo__error" id="ds-memo-error" role="alert" hidden></p>
          </div>
        </section>
      </div>
    </div>
  );
};
