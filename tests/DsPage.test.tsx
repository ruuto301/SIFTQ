import { renderToString } from "hono/jsx/dom/server";
import { describe, expect, it } from "vite-plus/test";
import { DsPage } from "../src/views/DsPage";
import { emptyDsMemo } from "../src/ds-memo";
import type { DsMemo } from "../src/ds-memo";

function memoFixture(overrides: Partial<DsMemo> = {}): DsMemo {
  return {
    ...emptyDsMemo("local"),
    ...overrides,
  };
}

describe("DsPage", () => {
  it("renders a v3 aligned-board memo editor without left task pane, resizer, back button, title, or projects", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "memo body", version: 5 })} />);

    expect(html).toContain('class="ds-page"');
    expect(html).toContain('class="ds" id="ds-root" data-ds-version="5" data-ds-mode="split"');
    expect(html).toContain('class="ds-board"');
    expect(html).toContain('class="ds-toolbar"');
    expect(html).toContain('class="ds-gutter"');

    for (const removed of [
      "ds__pane--tasks",
      "ds__resizer",
      "ds__back",
      "ds-task-title",
      "data-ds-projects",
      "ds-new-task",
      "ds__status-tabs",
      "contenteditable",
    ]) {
      expect(html).not.toContain(removed);
    }
  });

  it("renders CodeMirror mount, hidden SSR source textarea, preview mount, dark toolbar status/save, and error alert", () => {
    const content = "手順は https://example.com/docs を参照";
    const html = renderToString(<DsPage memo={memoFixture({ content, version: 3 })} />);

    expect(html).toContain('id="ds-editor-mount"');
    expect(html).toContain('<textarea id="ds-description-editor"');
    expect(html).toContain('class="ds-memo__editor-source"');
    expect(html).toContain('name="content"');
    expect(html).toContain('aria-label="Description"');
    expect(html).toContain("手順は https://example.com/docs を参照");

    expect(html).toContain('id="ds-description-panel-edit"');
    expect(html).toContain('id="ds-description-panel-preview"');
    expect(html).toContain('id="ds-preview-mount"');
    expect(html).toContain('data-description-preview="true"');

    expect(html).toContain('class="ds-toolbar__right"');
    expect(html).toContain('id="ds-memo-status"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('id="ds-memo-save"');
    expect(html).toContain('class="ds-save-btn ds-memo__save"');
    expect(html).toContain(">保存<");
    expect(html).toContain('id="ds-memo-error"');
    expect(html).toContain('role="alert"');
  });
});

describe("DsPage mode & sync-scroll gutter buttons", () => {
  it("renders split, edit, and preview SVG buttons in the center gutter with split active by default", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "**bold**", version: 1 })} />);

    expect(html).toContain('data-ds-modes="true"');
    expect(html).toContain('id="ds-mode-tab-split"');
    expect(html).toContain('id="ds-mode-tab-edit"');
    expect(html).toContain('id="ds-mode-tab-preview"');
    expect(html).toContain('id="ds-sync-scroll-btn"');
    expect(html).toMatch(/data-ds-mode-tab="split"[^>]*aria-selected="true"[^>]*tabindex="0"/);
    expect(html).toMatch(/data-ds-mode-tab="edit"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(html).toMatch(/data-ds-mode-tab="preview"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(html).toContain("<svg");
    expect(html).not.toContain('data-description-tabs="true"');
  });

  it("renders split mode selected even when memo content is empty", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "", version: 0 })} />);

    expect(html).toContain('data-ds-mode="split"');
    expect(html).toMatch(/data-ds-mode-tab="split"[^>]*aria-selected="true"[^>]*tabindex="0"/);
  });
});
