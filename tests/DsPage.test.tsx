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
  it("renders a HackMD-style split memo editor without left pane, resizer, back button, title, or projects", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "memo body", version: 5 })} />);

    expect(html).toContain('class="ds-page"');
    expect(html).toContain('class="ds" id="ds-root" data-ds-version="5" data-ds-mode="split"');
    expect(html).toContain('class="ds__pane ds__pane--memo"');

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

  it("renders a plain textarea editor, preview pane, footer, and error alert", () => {
    const content = "手順は https://example.com/docs を参照";
    const html = renderToString(<DsPage memo={memoFixture({ content, version: 3 })} />);

    expect(html).toContain('<textarea id="ds-description-editor"');
    expect(html).toContain('class="ds-memo__editor"');
    expect(html).toContain('name="content"');
    expect(html).toContain('aria-label="Description"');
    expect(html).toContain("手順は https://example.com/docs を参照");

    expect(html).toContain('id="ds-description-panel-edit"');
    expect(html).toContain('id="ds-description-panel-preview"');
    expect(html).toContain('data-description-preview="true"');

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

describe("DsPage mode tabs", () => {
  it("renders edit, split, and preview tabs with split selected by default", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "**bold**", version: 1 })} />);

    expect(html).toContain('data-ds-modes="true"');
    expect(html).toContain('id="ds-mode-tab-edit"');
    expect(html).toContain('id="ds-mode-tab-split"');
    expect(html).toContain('id="ds-mode-tab-preview"');
    expect(html).toMatch(/data-ds-mode-tab="edit"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(html).toMatch(/data-ds-mode-tab="split"[^>]*aria-selected="true"[^>]*tabindex="0"/);
    expect(html).toMatch(/data-ds-mode-tab="preview"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
    expect(html).not.toContain('data-description-tabs="true"');
  });

  it("renders split mode selected even when memo content is empty", () => {
    const html = renderToString(<DsPage memo={memoFixture({ content: "", version: 0 })} />);

    expect(html).toContain('data-ds-mode="split"');
    expect(html).toMatch(/data-ds-mode-tab="split"[^>]*aria-selected="true"[^>]*tabindex="0"/);
  });
});
