import type { FC } from "hono/jsx";
import type { DsMemo } from "../ds-memo";

export type DsViewMode = "edit" | "split" | "preview";

const DS_MODES: readonly { mode: DsViewMode; label: string }[] = [
  { mode: "edit", label: "編集" },
  { mode: "split", label: "分割" },
  { mode: "preview", label: "プレビュー" },
];

function DsModeTabs({ selected }: { selected: DsViewMode }) {
  return (
    <div class="description-tabs ds-mode-tabs" role="tablist" aria-label="DS view mode" data-ds-modes>
      {DS_MODES.map(({ mode, label }) => (
        <button
          key={mode}
          type="button"
          role="tab"
          id={`ds-mode-tab-${mode}`}
          class={`description-tab ds-mode-tab ds-mode-tab--${mode}`}
          data-ds-mode-tab={mode}
          aria-controls={mode === "preview" ? "ds-description-panel-preview" : "ds-description-panel-edit"}
          aria-selected={mode === selected ? "true" : "false"}
          tabindex={mode === selected ? 0 : -1}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export const DsPage: FC<{ memo: DsMemo }> = ({ memo }) => {
  const initialMode: DsViewMode = "split";
  return (
    <div class="ds-page">
      <div class="ds" id="ds-root" data-ds-version={memo.version} data-ds-mode={initialMode}>
        <section class="ds__pane ds__pane--memo">
          <div class="ds-memo" id="ds-memo">
            <div class="ds-memo__body">
              <div class="ds-memo__toolbar">
                <DsModeTabs selected={initialMode} />
              </div>
              <div class="ds-memo__workspace">
                <div
                  id="ds-description-panel-edit"
                  class="ds-memo__pane ds-memo__pane--edit"
                  data-ds-panel="edit"
                >
                  <textarea
                    id="ds-description-editor"
                    class="ds-memo__editor"
                    name="content"
                    aria-label="Description"
                    placeholder="Markdown でメモを書く…"
                  >
                    {memo.content}
                  </textarea>
                </div>
                <div
                  id="ds-description-panel-preview"
                  class="description-preview ds-memo__pane ds-memo__pane--preview ds-memo__preview"
                  data-ds-panel="preview"
                  data-description-preview
                ></div>
              </div>
            </div>
            <div class="ds-memo__foot">
              <span class="ds-memo__status" id="ds-memo-status" role="status" aria-live="polite"></span>
              <span class="ds-memo__hint">Ctrl + S で保存 / Esc で取り消し</span>
              <button type="button" class="button primary ds-memo__save" id="ds-memo-save">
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
