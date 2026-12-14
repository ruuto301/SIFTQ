import { expect, test } from "./fixtures";
import { expectTaskListCheckboxesAligned, waitForPageSettle } from "./task-helpers";
import type { Locator, Page } from "@playwright/test";

function cmContent(page: Page): Locator {
  return page.locator("#ds-editor-mount .cm-content");
}

async function openMemo(page: Page) {
  await page.goto("/ds");
  await waitForPageSettle(page);
  await expect(cmContent(page)).toBeVisible();
}

const MARKDOWN_MEMO = [
  "## 見出しテスト",
  "",
  "**bold value**",
  "",
  "- 1 つ目",
  "- 2 つ目",
  "",
  "[リンク](https://example.com)",
  "",
  "| name | value |",
  "| --- | --- |",
  "| a | 1 |",
  "",
  "<script>alert(1)</script>",
].join("\n");

test("opens in split mode on PC with CodeMirror 6 focused and live preview inside 1360px board", async ({ page }) => {
  await openMemo(page);

  await expect(page.locator(".ds-board")).toBeVisible();
  await expect(page.locator(".ds-toolbar")).toBeVisible();
  await expect(page.locator(".ds-gutter")).toBeVisible();
  await expect(page.locator(".ds__pane--tasks")).toHaveCount(0);
  await expect(page.locator(".ds__resizer")).toHaveCount(0);
  await expect(page.locator("#ds-task-title")).toHaveCount(0);

  const editor = cmContent(page);
  const preview = page.locator("[data-description-preview]");
  await expect(page.getByRole("tab", { name: "分割表示" })).toHaveAttribute("aria-selected", "true");
  await expect(editor).toBeFocused();
  await expect(preview).toBeVisible();
});

test("highlights headings and markdown marks in CodeMirror 6 and supports Tab indent", async ({ page }) => {
  await openMemo(page);

  const editor = cmContent(page);
  await editor.fill("## 大きな見出し\n- 項目");

  const h2 = page.locator("#ds-editor-mount .cm-md-h2:not(.cm-md-mark)").first();
  await expect(h2).toBeVisible();
  const h2Style = await h2.evaluate((el) => {
    const s = getComputedStyle(el);
    return { fontSize: parseFloat(s.fontSize), fontWeight: Number(s.fontWeight) };
  });
  expect(h2Style.fontSize).toBeGreaterThan(20);
  expect(h2Style.fontWeight).toBeGreaterThanOrEqual(700);

  const mark = page.locator("#ds-editor-mount .cm-md-mark").first();
  await expect(mark).toBeVisible();
  expect(await mark.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(154, 160, 166)");

  await page.locator("#ds-editor-mount .cm-line").nth(1).click();
  await editor.press("Tab");
  await expect(page.locator("#ds-description-editor")).toHaveValue("## 大きな見出し\n  - 項目");
});

test("updates live preview while typing in split mode and persists across reload", async ({ page }) => {
  await openMemo(page);

  await cmContent(page).fill(MARKDOWN_MEMO);
  const preview = page.locator("[data-description-preview]");
  await expect(preview.locator("h2")).toHaveText("見出しテスト");
  await expect(preview.locator("strong")).toHaveText("bold value");
  await expect(preview.locator("li")).toHaveCount(2);
  await expect(preview.locator("table td").first()).toHaveText("a");
  await expect(preview).toContainText("<script>alert(1)</script>");
  await expect(preview.locator("script")).toHaveCount(0);

  const link = preview.locator("a");
  expect(await link.evaluate((el) => getComputedStyle(el).color)).toBe("rgb(232, 234, 237)");
  expect(await link.evaluate((el) => getComputedStyle(el).textDecorationLine)).toContain("underline");

  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "分割表示" })).toHaveAttribute("aria-selected", "true");
  await expect(cmContent(page)).toBeVisible();
  await expect(cmContent(page)).toBeFocused();
  await expect(page.locator("[data-description-preview] strong")).toHaveText("bold value");
});

test("switches between edit, split, and preview modes with gutter SVG tabs, arrow keys, and toggles scroll sync", async ({ page }) => {
  await openMemo(page);

  await cmContent(page).fill("**keyboard** preview");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  const splitTab = page.getByRole("tab", { name: "分割表示" });
  const editTab = page.getByRole("tab", { name: "編集のみ" });
  const previewTab = page.getByRole("tab", { name: "プレビューのみ" });

  await splitTab.press("ArrowRight");
  await expect(editTab).toHaveAttribute("aria-selected", "true");
  await expect(editTab).toBeFocused();
  await expect(cmContent(page)).toBeVisible();
  await expect(page.locator("[data-description-preview]")).toBeHidden();

  await editTab.press("ArrowRight");
  await expect(previewTab).toHaveAttribute("aria-selected", "true");
  await expect(previewTab).toBeFocused();
  await expect(cmContent(page)).toBeHidden();
  await expect(page.locator("[data-description-preview] strong")).toHaveText("keyboard");

  await previewTab.press("ArrowLeft");
  await expect(editTab).toHaveAttribute("aria-selected", "true");
  await expect(editTab).toBeFocused();

  await splitTab.click();
  await expect(splitTab).toHaveAttribute("aria-selected", "true");
  await expect(cmContent(page)).toBeVisible();
  await expect(page.locator("[data-description-preview]")).toBeVisible();

  const syncBtn = page.locator("#ds-sync-scroll-btn");
  await expect(syncBtn).toHaveAttribute("aria-pressed", "true");
  await syncBtn.click();
  await expect(syncBtn).toHaveAttribute("aria-pressed", "false");
  await syncBtn.click();
  await expect(syncBtn).toHaveAttribute("aria-pressed", "true");
});

test("syncs scroll between edit and preview panes when enabled", async ({ page }) => {
  await openMemo(page);

  const lines = Array.from({ length: 60 }, (_, i) => `## Section ${i + 1}\n\nParagraph ${i + 1}`).join("\n\n");
  await cmContent(page).fill(lines);
  await expect(page.locator("[data-description-preview] h2")).toHaveCount(60);

  const editPane = page.locator("#ds-description-panel-edit");
  const previewPane = page.locator("#ds-description-panel-preview");
  await editPane.evaluate((el) => {
    el.scrollTop = 400;
    el.dispatchEvent(new Event("scroll"));
  });
  await expect.poll(async () => previewPane.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
});

test("opens in split mode with CodeMirror focused when the memo is empty", async ({ page }) => {
  await openMemo(page);

  await cmContent(page).fill("");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "分割表示" })).toHaveAttribute("aria-selected", "true");
  await expect(cmContent(page)).toBeVisible();
  await expect(cmContent(page)).toBeFocused();
  await expect(page.locator("[data-description-preview]")).toBeVisible();
});

test("aligns task list checkboxes inline to the left of text on DS", async ({ page }) => {
  const markdown = [
    "- [ ] これ",
    "- [x] 完了",
    "  - [ ] 入れ子",
  ].join("\n");
  await openMemo(page);
  await cmContent(page).fill(markdown);

  const preview = page.locator("[data-description-preview]");
  await expect(preview.locator("li")).toHaveCount(3);
  const [first, , nested] = await expectTaskListCheckboxesAligned(preview);
  if (!first || !nested) throw new Error("Expected 3 task list items");
  expect(nested.checkbox.left).toBeGreaterThan(first.checkbox.left);
});

test("allows drag-selecting text from right padding near center gutter and bottom padding", async ({ page }) => {
  await openMemo(page);

  await cmContent(page).fill("Alpha line\nBeta line\nGamma line");
  await expect(page.locator("#ds-editor-mount .cm-line")).toHaveCount(3);
  const editPane = page.locator("#ds-description-panel-edit");
  const gutter = page.locator(".ds-gutter");
  const firstLine = page.locator("#ds-editor-mount .cm-line").first();
  const lastLine = page.locator("#ds-editor-mount .cm-line").last();

  const editBox = await editPane.boundingBox();
  const gutterBox = await gutter.boundingBox();
  const firstBox = await firstLine.boundingBox();
  const lastBox = await lastLine.boundingBox();
  if (!editBox || !gutterBox || !firstBox || !lastBox) {
    throw new Error("Expected bounding boxes for edit pane, gutter, and lines");
  }

  expect(await gutter.evaluate((el) => getComputedStyle(el).userSelect)).toBe("none");

  // 1. Drag from right padding near center gutter to start of first line
  const rightPaddingX = gutterBox.x - 10;
  const lastLineY = lastBox.y + lastBox.height / 2;
  const firstLineStartX = firstBox.x + 2;
  const firstLineY = firstBox.y + firstBox.height / 2;

  await page.mouse.move(rightPaddingX, lastLineY);
  await page.mouse.down();
  await page.mouse.move(firstLineStartX, firstLineY, { steps: 10 });
  await page.mouse.up();

  const selectionFromRightPadding = await page.evaluate(() => window.getSelection()?.toString() ?? "");
  expect(selectionFromRightPadding).toContain("Alpha line");
  expect(selectionFromRightPadding).toContain("Gamma line");

  await page.evaluate(() => window.getSelection()?.removeAllRanges());

  // 2. Drag from bottom padding below text to start of first line
  const bottomPaddingY = editBox.y + editBox.height - 40;
  expect(bottomPaddingY).toBeGreaterThan(lastBox.y + lastBox.height + 20);

  await page.mouse.move(rightPaddingX, bottomPaddingY);
  await page.mouse.down();
  await page.mouse.move(firstLineStartX, firstLineY, { steps: 10 });
  await page.mouse.up();

  const selectionFromBottomPadding = await page.evaluate(() => window.getSelection()?.toString() ?? "");
  expect(selectionFromBottomPadding).toContain("Alpha line");
  expect(selectionFromBottomPadding).toContain("Gamma line");
});
