import { describe, expect, it } from "vite-plus/test";
import { STYLES_CSS } from "../src/styles";

/** Returns the declaration block for a rule, or an empty string when it is missing. */
function cssBlock(pattern: RegExp): string {
  return pattern.exec(STYLES_CSS)?.[0] ?? "";
}

describe("styles", () => {
  it("defines the application shell, rows, cards and popover", () => {
    expect(STYLES_CSS).toContain(".topbar");
    expect(STYLES_CSS).toContain(".task-row");
    expect(STYLES_CSS).toContain(".task-card");
    expect(STYLES_CSS).toContain(".popover");
  });

  it("keeps the status and working badges in the shared theme", () => {
    expect(STYLES_CSS).toContain(".status--do");
    expect(STYLES_CSS).toContain(".status--done");
    expect(STYLES_CSS).toContain(".status--skip");
    expect(STYLES_CSS).toContain(".working-badge");
  });

  it("keeps the right side panel headings spaced from their controls", () => {
    const spaced = STYLES_CSS.match(/(?:^|\n)\.meta-row--spaced\s*\{[^}]*\}/);
    const sidePanel = STYLES_CSS.match(/(?:^|\n)\.side-panel > \.meta-row-link\s*\{[^}]*\}/);
    expect(spaced?.[0]).toContain("margin-bottom: 8px;");
    expect(sidePanel?.[0]).toContain("margin-bottom: 8px;");
  });

  it("keeps the shared context menu and confirmation dialog styles", () => {
    expect(STYLES_CSS).toContain(".matrix-menu");
    expect(STYLES_CSS).toContain(".matrix-modal");
    expect(STYLES_CSS).toContain(".matrix-modal-backdrop");
  });

  it("does not keep the removed Matrix layout", () => {
    expect(STYLES_CSS).not.toContain(".matrix-axis");
    expect(STYLES_CSS).not.toContain(".area--quadrant");
    expect(STYLES_CSS).not.toContain(".axis-line");
  });
});

describe("styles regression guards", () => {
  it("stacks the side panel on narrow screens", () => {
    expect(STYLES_CSS).toMatch(
      /\.detail-grid\s*\{\s*display: grid;\s*gap: 16px;\s*grid-template-columns: minmax\(0, 1fr\);/,
    );
    expect(STYLES_CSS).toContain("@media (width >= 48rem)");
    expect(STYLES_CSS).toContain("grid-template-columns: minmax(0, 1fr) 250px;");
    expect(STYLES_CSS).toContain(".page--new .detail-grid");
    expect(STYLES_CSS).toContain(".page--detail .detail-grid");
  });

  it("keeps popovers within a narrow viewport", () => {
    expect(STYLES_CSS).toContain("width: min(360px, calc(100vw - 32px));");
    expect(STYLES_CSS).toContain("@media (width < 40rem)");
  });

  it("gives the task row link a single full-width column", () => {
    const link = STYLES_CSS.match(/(?:^|\n)\.task-row-link\s*\{[^}]*\}/);
    expect(link?.[0]).toContain("grid-template-columns: minmax(0, 1fr);");
    expect(link?.[0]).not.toContain("48px");
  });

  it("keeps the Ideas bulk bar in the topbar and the snackbar at the top (Issue #838)", () => {
    const bulk = cssBlock(/(?:^|\n)\.idea-bulk-bar \{[^}]*\}/);
    expect(bulk).toContain("flex: 1 1 auto;");
    expect(bulk).not.toContain("position: fixed;");
    expect(bulk).not.toContain("bottom: 16px;");

    const hiddenSearch = cssBlock(/(?:^|\n)\.is-idea-selecting \.idea-search \{[^}]*\}/);
    expect(hiddenSearch).toContain("display: none;");

    const snackbar = cssBlock(/(?:^|\n)\.idea-snackbar \{[^}]*\}/);
    expect(snackbar).toContain("position: fixed;");
    expect(snackbar).toContain("top: 72px;");
    expect(snackbar).not.toContain("bottom:");
  });

  it("keeps the mobile bulk-action buttons content-sized with a uniform height (Issue #810)", () => {
    const buttons = cssBlock(/(?:^|\n) {2}\.task-bulk-actions \.button \{([^}]*)\}/);
    expect(buttons).toContain("height: 40px;");
    expect(buttons).toContain("flex: 0 0 auto;");
    expect(buttons).toContain("white-space: nowrap;");
    expect(buttons).not.toContain("flex: 1;");

    // The menu opens flush with the button's left edge instead of hanging off-screen.
    const menu = cssBlock(/(?:^|\n) {2}\.task-bulk-menu-items \{([^}]*)\}/);
    expect(menu).toContain("left: 0;");
    expect(menu).toContain("right: auto;");
    expect(menu).toContain("max-width: calc(100vw - 24px);");
  });
});

describe("Ideas detail focus styles (Issue #851)", () => {
  it("removes the global focus outline from detail fields", () => {
    const title = cssBlock(/(?:^|\n)\.idea-detail__title \{[^}]*\}/);
    expect(title).toContain("outline: 0;");
    const focus = cssBlock(
      /(?:^|\n)\.idea-detail__title:focus,\s*\n?\.idea-detail__title:focus-visible,\s*\n?\.idea-detail__text:focus,\s*\n?\.idea-detail__text:focus-visible \{[^}]*\}/,
    );
    expect(focus).toContain("outline: 0;");
  });

  it("uses a light focus ring on detail dialog buttons", () => {
    const focus = cssBlock(
      /(?:^|\n)\.idea-detail__pin:focus-visible,\s*\n?\.idea-detail__icon:focus-visible,\s*\n?\.idea-detail__close:focus-visible \{[^}]*\}/,
    );
    expect(focus).toContain("outline: 2px solid #ffffff80;");
    expect(focus).toContain("outline-offset: 2px;");
  });
});

describe("Ideas Keep layout styles (Issue #843, #847)", () => {
  it("gives Ideas full-width content and a centered composer (Issue #843, #847)", () => {
    const page = cssBlock(/(?:^|\n)\.page--idea \{[^}]*\}/);
    expect(page).not.toContain("max-width: 1400px;");
    const content = cssBlock(/(?:^|\n)\.idea-content \{[^}]*\}/);
    expect(content).toContain("max-width: none;");
    expect(content).not.toContain("max-width: 1120px;");
    expect(content).toContain("margin: 0 auto;");
    const composer = cssBlock(/(?:^|\n)\.idea-composer \{[^}]*\}/);
    expect(composer).toContain("margin: 0 auto;");
    expect(composer).toContain("max-width: 600px;");
    expect(composer).toContain("width: 100%;");
    const topbarIdeas = cssBlock(/(?:^|\n)\.topbar-ideas \{[^}]*\}/);
    expect(topbarIdeas).toContain("display: flex;");
    const layout = cssBlock(/(?:^|\n)\.idea-layout \{[^}]*\}/);
    expect(layout).toContain("display: grid;");
    expect(layout).toContain("grid-template-columns: 220px minmax(0, 1fr);");
    const sidebar = cssBlock(/(?:^|\n)\.idea-sidebar \{[^}]*\}/);
    expect(sidebar).toContain("align-content: start;");
    const colors = cssBlock(/(?:^|\n)\.idea-bulk-bar__colors \{[^}]*\}/);
    expect(colors).toContain("flex-wrap: wrap;");
    expect(STYLES_CSS).toContain(".topbar--ideas .nav");
  });

  it("widens the Ideas sidebar, content padding, and search max width on wide screens (Issue #849)", () => {
    const wide = STYLES_CSS.match(/@media \(width >= 80rem\) \{[\s\S]*?\n\}/)?.[0] ?? "";
    expect(wide).toContain(".idea-layout {");
    expect(wide).toContain("grid-template-columns: 280px minmax(0, 1fr);");
    expect(wide).toContain(".idea-content {");
    expect(wide).toContain("padding: 24px 48px 48px;");

    const topbarIdeas = cssBlock(/(?:^|\n)\.topbar-ideas \{[^}]*\}/);
    expect(topbarIdeas).toContain("flex: 1 1 260px;");
    expect(topbarIdeas).toContain("max-width: 720px;");
  });

  it("clamps Idea card bodies and styles the full-card preview link (Issue #847)", () => {
    const body = cssBlock(/(?:^|\n)\.idea-card__body \{[^}]*\}/);
    expect(body).toContain("display: -webkit-box;");
    expect(body).toContain("-webkit-box-orient: vertical;");
    expect(body).toContain("-webkit-line-clamp: 18;");
    expect(body).toContain("max-height: 400px;");
    expect(body).toContain("overflow: hidden;");
    const card = cssBlock(/(?:^|\n)\.idea-card \{[^}]*\}/);
    expect(card).not.toContain("overflow: hidden;");
    const preview = cssBlock(/(?:^|\n)\.idea-card__preview \{[^}]*\}/);
    expect(preview).toContain("color: inherit;");
    expect(preview).toContain("cursor: pointer;");
    expect(preview).toContain("text-decoration: none;");
    const previewHover = cssBlock(/(?:^|\n)\.idea-card__preview:hover,\s*\n?\.idea-card__preview:focus-visible \{[^}]*\}/);
    expect(previewHover).toContain("background:");
    expect(STYLES_CSS).toMatch(/@media \(width < 60rem\) \{[\s\S]*\.idea-composer \{\s*max-width: none;\s*\}/);
  });
});

describe("DS v3 aligned board & CodeMirror 6 (BDD-TM-038)", () => {
  it("uses #cccccc outer background, 20px top padding, and 1360px centered board", () => {
    const pageFrame = cssBlock(/(?:^|\n)\.ds-page\s*\{[^}]*\}/);
    expect(pageFrame).toContain("background: #cccccc;");
    expect(pageFrame).toContain("padding: 20px 24px 24px;");

    const ds = cssBlock(/(?:^|\n)\.ds\s*\{[^}]*\}/);
    expect(ds).toContain("max-width: 1360px;");
    expect(ds).toContain("background: #cccccc;");

    const board = cssBlock(/(?:^|\n)\.ds-board\s*\{[^}]*\}/);
    expect(board).toContain("border: 1px solid #5f6368;");
    expect(board).toContain("border-radius: 8px;");
    expect(board).toContain("background: #202124;");
  });

  it("styles the #17181b dark toolbar, 30px #28292c center gutter, CodeMirror 6 Keep dark highlights, and #202124 paper panes", () => {
    const toolbar = cssBlock(/(?:^|\n)\.ds-toolbar\s*\{[^}]*\}/);
    expect(toolbar).toContain("height: 38px;");
    expect(toolbar).toContain("background: #17181b;");
    expect(toolbar).toContain("border-bottom: 1px solid #3c4043;");
    expect(toolbar).toContain("color: #e8eaed;");

    const gutter = cssBlock(/(?:^|\n)\.ds-gutter\s*\{[^}]*\}/);
    expect(gutter).toContain("width: 30px;");
    expect(gutter).toContain("background: #28292c;");
    expect(gutter).toContain("border-left: 1px solid #3c4043;");
    expect(gutter).toContain("border-right: 1px solid #3c4043;");

    const gutterActive = cssBlock(/(?:^|\n)\.ds-gutter-btn\.is-active\s*\{[^}]*\}/);
    expect(gutterActive).toContain("background: #e8eaed;");
    expect(gutterActive).toContain("color: #202124;");

    const paneInner = cssBlock(/(?:^|\n)\.ds-memo__pane-inner\s*\{[^}]*\}/);
    expect(paneInner).toContain("padding: 36px 40px 96px;");

    const cmEditor = cssBlock(/(?:^|\n)\.ds-memo__pane--edit \.cm-editor\s*\{[^}]*\}/);
    expect(cmEditor).toContain('Roboto, "Noto Sans JP"');
    expect(cmEditor).toContain("color: #e8eaed;");
    expect(cmEditor).toContain("background: #202124;");

    const mdMark = cssBlock(/(?:^|\n)\.cm-md-mark\s*\{[^}]*\}/);
    expect(mdMark).toContain("color: #9aa0a6;");

    const preview = cssBlock(/(?:^|\n)\.ds-memo__preview\s*\{[^}]*\}/);
    expect(preview).toContain('Roboto, "Noto Sans JP"');
    expect(preview).toContain("background: #202124;");
    expect(preview).toContain("color: #e8eaed;");

    const previewLink = cssBlock(/(?:^|\n)\.ds-memo__preview a\s*\{[^}]*\}/);
    expect(previewLink).toContain("color: #e8eaed;");
    expect(previewLink).toContain("text-decoration: underline;");
    expect(previewLink).toContain("text-underline-offset: 3px;");
  });

  it("defines the workspace and drops old two-pane, resizer, settings and browser panes", () => {
    expect(STYLES_CSS).toContain(".ds-board");
    expect(STYLES_CSS).toContain(".ds-gutter");
    expect(STYLES_CSS).toContain(".ds-memo__workspace");
    expect(STYLES_CSS).toContain(".ds-memo__preview");
    for (const stale of [".ds__resizer", ".ds__group", ".ds-task", ".ds--browser-max", ".ds-settings__card", ".ds__tab2", ".ds__tab.active", ".ds__pane--browser", ".ds__pane--chat", ".dsh-chat__send"]) {
      expect(STYLES_CSS, stale).not.toContain(stale);
    }
  });
});

describe("unified palette", () => {
  it("puts the header on the page tone with a hairline outline", () => {
    const topbar = STYLES_CSS.match(/(?:^|\n)\.topbar\s*\{[^}]*\}/);
    expect(topbar?.[0]).toContain("background: #cccccc;");
    expect(topbar?.[0]).toContain("border: 1px solid #bdbdbd;");
  });

  it("renders nav and buttons as outlined pills with inverted active states", () => {
    const button = STYLES_CSS.match(/(?:^|\n)\.nav a,\s*\n?\.button\s*\{[^}]*\}/);
    expect(button?.[0]).toContain("background: #e4e4e4;");
    expect(button?.[0]).toContain("border-radius: 999px;");
    const active = STYLES_CSS.match(/(?:^|\n)\.nav \.active,\s*\n?\.button\.primary\s*\{[^}]*\}/);
    expect(active?.[0]).toContain("background: #262626;");
    const filter = STYLES_CSS.match(/(?:^|\n)\.task-status-filter \.button\.is-active\s*\{[^}]*\}/);
    expect(filter?.[0]).toContain("background: #262626;");
  });

  it("keeps done and skip as monochrome accents", () => {
    const done = STYLES_CSS.match(/(?:^|\n)\.status--done\s*\{[^}]*\}/);
    expect(done?.[0]).toContain("background: #262626;");
    expect(done?.[0]).toContain("border: 2px solid #dcdcdc;");
    expect(done?.[0]).toContain("color: #dcdcdc;");
    const skip = STYLES_CSS.match(/(?:^|\n)\.status--skip\s*\{[^}]*\}/);
    expect(skip?.[0]).toContain("border-color: #6b6b6b;");
  });

  it("uses the monochrome page and surface tones", () => {
    const ds = STYLES_CSS.match(/(?:^|\n)\.ds\s*\{[^}]*\}/);
    expect(ds?.[0]).toContain("background: #cccccc;");
    const login = STYLES_CSS.match(/(?:^|\n)\.login\s*\{[^}]*\}/);
    expect(login?.[0]).toContain("background: #cccccc;");
    const list = STYLES_CSS.match(/(?:^|\n)\.list\s*\{[^}]*\}/);
    expect(list?.[0]).toContain("background: #d8d8d8;");
  });

  it("no longer carries the old gray and green accents", () => {
    for (const stale of ["#1f883d", "#2a9147", "#b7e3c3", "#4ac26b", "#aeb8c4", "#e6e9ee", "#3b434d", "#2f6feb", "#eef4ff", "#f5f9ff", "#e8f0ff", "#c7d3e3"]) {
      expect(STYLES_CSS, stale).not.toContain(stale);
    }
  });
});

describe("Ideas filter panel removal (BDD-TM-050)", () => {
  it("does not keep the removed filter panel styles", () => {
    for (const stale of [
      ".idea-chips",
      ".idea-chip",
      ".idea-color-filters",
      ".idea-color-filter",
      ".idea-dates",
      ".idea-sort",
      ".idea-saved",
    ]) {
      expect(STYLES_CSS).not.toContain(stale);
    }
  });
});

describe("hidden attribute", () => {
  it("hides any element with the hidden attribute regardless of component display", () => {
    const rule = cssBlock(/(?:^|\n)\[hidden\]\s*\{[^}]*\}/);
    expect(rule).toContain("display: none !important;");
    // 共通ルールに一本化したので、コンポーネント側の個別上書き（.foo[hidden]）は残さない。
    expect(STYLES_CSS).not.toMatch(/\.[A-Za-z0-9_-]+\[hidden\]/);
  });
});

describe("Description preview tabs", () => {
  it("marks the selected tab and hides the inactive panel", () => {
    const selected = cssBlock(/(?:^|\n)\.description-tab\[aria-selected="true"\]\s*\{[^}]*\}/);
    expect(selected).toContain("background: #262626;");

    const hidden = cssBlock(/(?:^|\n)\[hidden\]\s*\{[^}]*\}/);
    expect(hidden).toContain("display: none !important;");
  });

  it("frames the rendered markdown like the description editor", () => {
    const preview = cssBlock(/(?:^|\n)\.description-preview\s*\{[^}]*\}/);
    expect(preview).toContain("border: 2px solid #1f1f1f;");
    expect(preview).toContain("overflow: auto;");
    expect(STYLES_CSS).toContain(".description-preview table");
    expect(STYLES_CSS).toContain(".description-preview pre");
  });

  it("sizes task-list checkboxes inline instead of inheriting full input width", () => {
    const checkbox = cssBlock(/(?:^|\n)\.description-preview input\[type="checkbox"\]\s*\{[^}]*\}/);
    expect(checkbox).toContain("width: 15px;");
    expect(checkbox).toContain("height: 15px;");
    expect(checkbox).toContain("padding: 0;");
    expect(checkbox).toContain("border: 0;");
  });

  it("sizes the DS workspace inside the flex layout", () => {
    const workspace = cssBlock(/(?:^|\n)\.ds-memo__workspace\s*\{[^}]*\}/);
    expect(workspace).toContain("flex: 1;");
    expect(workspace).toContain("min-height: 0;");
  });
});
