import type { FC } from "hono/jsx";
import type { JSX } from "hono/jsx/jsx-runtime";
import type { DsMemo } from "../ds-memo";

export type DsViewMode = "edit" | "split" | "preview";

type DsModeSpec = {
  mode: DsViewMode;
  label: string;
};

const DS_MODES: readonly DsModeSpec[] = [
  { mode: "split", label: "分割表示" },
  { mode: "edit", label: "編集のみ" },
  { mode: "preview", label: "プレビューのみ" },
];

function GutterSvg({ children }: { children: JSX.Element | JSX.Element[] }) {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function ModeIcon({ mode }: { mode: DsViewMode }) {
  if (mode === "split") {
    return (
      <GutterSvg>
        <rect x="1.5" y="2.5" width="13" height="11" rx="1.5" />
        <line x1="8" y1="2.5" x2="8" y2="13.5" />
      </GutterSvg>
    );
  }
  if (mode === "edit") {
    return (
      <GutterSvg>
        <path d="M11.5 2.5l2 2-8 8H3.5v-2l8-8z" />
      </GutterSvg>
    );
  }
  return (
    <GutterSvg>
      <path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8s-2.5 4.5-6.5 4.5S1.5 8 1.5 8z" />
      <circle cx="8" cy="8" r="1.8" />
    </GutterSvg>
  );
}

function DsModeButtons({ selected }: { selected: DsViewMode }) {
  return (
    <div class="ds-gutter__group" role="tablist" aria-label="DS view mode" data-ds-modes>
      {DS_MODES.map(({ mode, label }) => {
        const isSelected = mode === selected;
        return (
          <button
            key={mode}
            type="button"
            role="tab"
            id={`ds-mode-tab-${mode}`}
            class={`ds-gutter-btn ds-mode-tab ds-mode-tab--${mode}${isSelected ? " is-active" : ""}`}
            data-ds-mode-tab={mode}
            title={label}
            aria-label={label}
            aria-controls={mode === "preview" ? "ds-description-panel-preview" : "ds-description-panel-edit"}
            aria-selected={isSelected ? "true" : "false"}
            tabindex={isSelected ? 0 : -1}
          >
            <ModeIcon mode={mode} />
          </button>
        );
      })}
    </div>
  );
}

function DsToolbar() {
  return (
    <header class="ds-toolbar">
      <div class="ds-toolbar__right">
        <span class="ds-memo__status" id="ds-memo-status" role="status" aria-live="polite"></span>
        <button type="button" class="ds-save-btn ds-memo__save" id="ds-memo-save">
          保存
        </button>
      </div>
    </header>
  );
}

function DsGutter({ selected }: { selected: DsViewMode }) {
  return (
    <aside class="ds-gutter" aria-label="表示切替とスクロール同期">
      <DsModeButtons selected={selected} />
      <div class="ds-gutter__group">
        <button
          type="button"
          class="ds-gutter-btn is-active"
          id="ds-sync-scroll-btn"
          title="スクロール同期"
          aria-label="スクロール同期"
          aria-pressed="true"
        >
          <GutterSvg>
            <path d="M8 2v12M5 5l3-3 3 3M5 11l3 3 3-3" />
          </GutterSvg>
        </button>
      </div>
    </aside>
  );
}

export const DsPage: FC<{ memo: DsMemo }> = ({ memo }) => {
  const initialMode: DsViewMode = "split";
  return (
    <div class="ds-page">
      <div class="ds" id="ds-root" data-ds-version={memo.version} data-ds-mode={initialMode}>
        <div class="ds-board">
          <DsToolbar />
          <p class="ds-memo__error" id="ds-memo-error" role="alert" hidden></p>
          <div class="ds-memo__workspace" id="ds-workspace">
            <section
              id="ds-description-panel-edit"
              class="ds-memo__pane ds-memo__pane--edit"
              data-ds-panel="edit"
            >
              <div class="ds-memo__pane-inner" id="ds-editor-mount"></div>
              <textarea
                id="ds-description-editor"
                class="ds-memo__editor-source"
                name="content"
                aria-label="Description"
                hidden
              >
                {memo.content}
              </textarea>
            </section>
            <DsGutter selected={initialMode} />
            <section
              id="ds-description-panel-preview"
              class="ds-memo__pane ds-memo__pane--preview"
              data-ds-panel="preview"
            >
              <div
                class="ds-memo__pane-inner description-preview ds-memo__preview"
                id="ds-preview-mount"
                data-description-preview
              ></div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
};
