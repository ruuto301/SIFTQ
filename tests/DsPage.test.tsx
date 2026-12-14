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
  it("renders a single-pane memo editor without left pane, resizer, back button, title, or projects", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "memo body", version: 5 })} />);

    expect(html).toContain('class="ds-page"');
    expect(html).toContain('class="ds" id="ds-root" data-ds-version="5"');
    expect(html).toContain('class="ds__pane ds__pane--memo"');

    for (const removed of [
      "ds__pane--tasks",
      "ds__resizer",
      "ds__back",
      "ds-task-title",
      "data-ds-projects",
      "ds-new-task",
      "ds__status-tabs",
    ]) {
      expect(html).not.toContain(removed);
    }
  });

  it("renders the contenteditable editor, hidden textarea, footer, and error alert", () => {
    const content = "手順は https://example.com/docs を参照";
    const html = renderToString(<DsPage memo={memoFixture({ content, version: 3 })} />);

    expect(html).toContain('id="ds-description-editor"');
    expect(html).toContain('contenteditable="true"');
    expect(html).toContain('data-description-editor="true"');
    expect(html).toContain('aria-label="Description"');
    expect(html).toContain('role="textbox"');
    expect(html).toContain('aria-multiline="true"');
    expect(html).toContain("手順は https://example.com/docs を参照");

    expect(html).toContain('id="ds-memo-content"');
    expect(html).toContain('name="content"');
    expect(html).toContain('data-description-value="true"');
    expect(html).toContain('hidden=""');

    expect(html).toContain('class="ds-memo__foot"');
    expect(html).toContain('id="ds-memo-status"');
    expect(html).toContain('role="status"');
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain("Ctrl + S で保存 / Esc で取り消し");
    expect(html).toContain('id="ds-memo-save"');
    expect(html).toContain('class="button primary ds-memo__save"');
    expect(html).toContain(">保存<");
    expect(html).toContain('id="ds-memo-error"');
    expect(html).toContain('role="alert"');
  });
});

describe("DsPage description tabs", () => {
  it("always renders edit tab selected even when memo content is non-empty", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "**bold**", version: 1 })} />);

    expect(html).toContain('data-description-tabs="true" data-default-tab="edit"');
    expect(html).toContain('id="ds-description-tab-edit"');
    expect(html).toContain('id="ds-description-tab-preview"');
    expect(html).toContain('id="ds-description-panel-edit"');
    expect(html).toContain('id="ds-description-panel-preview"');
    expect(html).toMatch(/data-description-tab="edit"[^>]*aria-selected="true"[^>]*tabindex="0"/);
    expect(html).toMatch(/data-description-tab="preview"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(html).toMatch(/data-description-panel="edit">/);
    expect(html).toMatch(/data-description-panel="preview" data-description-preview="true" hidden=""/);
  });

  it("renders edit tab selected when memo content is empty", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "", version: 0 })} />);

    expect(html).toContain('data-default-tab="edit"');
    expect(html).toMatch(/data-description-tab="edit"[^>]*aria-selected="true"[^>]*tabindex="0"/);
    expect(html).toMatch(/data-description-panel="edit">/);
    expect(html).toMatch(/data-description-panel="preview" data-description-preview="true" hidden=""/);
  });
});
