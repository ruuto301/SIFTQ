import { expect, test } from "./fixtures";
import { expectTaskListCheckboxesAligned, waitForPageSettle } from "./task-helpers";
import type { Page } from "@playwright/test";

async function openMemo(page: Page) {
  await page.goto("/ds");
  await waitForPageSettle(page);
  await expect(page.locator("#ds-description-editor")).toBeVisible();
}

const MARKDOWN_MEMO = [
  "**bold value**",
  "",
  "- 1 つ目",
  "- 2 つ目",
  "",
  "| name | value |",
  "| --- | --- |",
  "| a | 1 |",
  "",
  "<script>alert(1)</script>",
].join("\n");

test("opens in split mode on PC with plain textarea focused and live preview", async ({ page }) => {
  await openMemo(page);

  await expect(page.locator(".ds__pane--memo")).toBeVisible();
  await expect(page.locator(".ds__pane--tasks")).toHaveCount(0);
  await expect(page.locator(".ds__resizer")).toHaveCount(0);
  await expect(page.locator("#ds-task-title")).toHaveCount(0);
  await expect(page.locator("[data-ds-tab]")).toHaveCount(0);

  const editor = page.locator("#ds-description-editor");
  const preview = page.locator("[data-description-preview]");
  await expect(page.getByRole("tab", { name: "分割" })).toHaveAttribute("aria-selected", "true");
  await expect(editor).toBeFocused();
  await expect(preview).toBeVisible();
  expect(await editor.evaluate((el) => el.tagName)).toBe("TEXTAREA");
});

test("updates live preview while typing in split mode and persists across reload", async ({ page }) => {
  await openMemo(page);

  await page.locator("#ds-description-editor").fill(MARKDOWN_MEMO);
  const preview = page.locator("[data-description-preview]");
  await expect(preview.locator("strong")).toHaveText("bold value");
  await expect(preview.locator("li")).toHaveCount(2);
  await expect(preview.locator("table td").first()).toHaveText("a");
  await expect(preview).toContainText("<script>alert(1)</script>");
  await expect(preview.locator("script")).toHaveCount(0);

  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "分割" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("#ds-description-editor")).toBeFocused();
  await expect(page.locator("[data-description-preview] strong")).toHaveText("bold value");
});

test("switches between edit, split, and preview modes with tabs and arrow keys", async ({ page }) => {
  await openMemo(page);

  await page.locator("#ds-description-editor").fill("**keyboard** preview");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  const editTab = page.getByRole("tab", { name: "編集" });
  const splitTab = page.getByRole("tab", { name: "分割" });
  const previewTab = page.getByRole("tab", { name: "プレビュー" });

  await splitTab.press("ArrowRight");
  await expect(previewTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeHidden();
  await expect(page.locator("[data-description-preview] strong")).toHaveText("keyboard");

  await previewTab.press("ArrowLeft");
  await expect(splitTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("[data-description-preview]")).toBeVisible();

  await splitTab.press("ArrowLeft");
  await expect(editTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("[data-description-preview]")).toBeHidden();
});

test("opens in split mode with textarea focused when the memo is empty", async ({ page }) => {
  await openMemo(page);

  await page.locator("#ds-description-editor").fill("");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "分割" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("#ds-description-editor")).toBeFocused();
  await expect(page.locator("[data-description-preview]")).toBeVisible();
});

test("aligns task list checkboxes inline to the left of text on DS", async ({ page }) => {
  const markdown = [
    "- [ ] これ",
    "- [x] 完了",
    "  - [ ] 入れ子",
  ].join("\n");
  await openMemo(page);
  await page.locator("#ds-description-editor").fill(markdown);

  const preview = page.locator("[data-description-preview]");
  await expect(preview.locator("li")).toHaveCount(3);
  const [first, , nested] = await expectTaskListCheckboxesAligned(preview);
  if (!first || !nested) throw new Error("Expected 3 task list items");
  expect(nested.checkbox.left).toBeGreaterThan(first.checkbox.left);
});
