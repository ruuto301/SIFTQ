import { expect, test } from "./fixtures";
import { expectTaskListCheckboxesAligned, waitForPageSettle } from "./task-helpers";
import type { Page } from "@playwright/test";

async function openMemoEditTab(page: Page) {
  await page.goto("/ds");
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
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

test("shows only the single-pane memo editor", async ({ page }) => {
  await page.goto("/ds");
  await waitForPageSettle(page);

  await expect(page.locator(".ds__pane--memo")).toBeVisible();
  await expect(page.locator(".ds__pane--tasks")).toHaveCount(0);
  await expect(page.locator(".ds__resizer")).toHaveCount(0);
  await expect(page.locator("#ds-task-title")).toHaveCount(0);
  await expect(page.locator("[data-ds-tab]")).toHaveCount(0);
});

test("edits and previews markdown memo content and persists across reload", async ({ page }) => {
  await openMemoEditTab(page);

  await page.locator("#ds-description-editor").fill(MARKDOWN_MEMO);
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.getByRole("tab", { name: "プレビュー" }).click();
  const preview = page.locator("[data-description-preview]");
  await expect(preview).toBeVisible();
  await expect(preview.locator("strong")).toHaveText("bold value");
  await expect(preview.locator("li")).toHaveCount(2);
  await expect(preview.locator("table td").first()).toHaveText("a");
  await expect(preview).toContainText("<script>alert(1)</script>");
  await expect(preview.locator("script")).toHaveCount(0);

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "編集" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("#ds-description-editor")).toBeFocused();

  await page.getByRole("tab", { name: "プレビュー" }).click();
  await expect(page.locator("[data-description-preview] strong")).toHaveText("bold value");
});

test("switches the memo tabs with the arrow keys", async ({ page }) => {
  await openMemoEditTab(page);

  await page.locator("#ds-description-editor").fill("**keyboard** preview");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  const editTab = page.getByRole("tab", { name: "編集" });
  const previewTab = page.getByRole("tab", { name: "プレビュー" });

  await editTab.press("ArrowRight");
  await expect(previewTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("[data-description-preview] strong")).toHaveText("keyboard");

  await previewTab.press("ArrowLeft");
  await expect(editTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
});

test("opens the memo editor tab when the memo is empty", async ({ page }) => {
  await openMemoEditTab(page);

  await page.locator("#ds-description-editor").fill("");
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await expect(page.getByRole("tab", { name: "編集" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-description-editor")).toBeVisible();
  await expect(page.locator("[data-description-preview]")).toBeHidden();
});

test("aligns task list checkboxes inline to the left of text on DS", async ({ page }) => {
  const markdown = [
    "- [ ] これ",
    "- [x] 完了",
    "  - [ ] 入れ子",
  ].join("\n");
  await openMemoEditTab(page);
  await page.locator("#ds-description-editor").fill(markdown);
  await page.getByRole("tab", { name: "プレビュー" }).click();

  const preview = page.locator("[data-description-preview]");
  await expect(preview).toBeVisible();
  const [first, , nested] = await expectTaskListCheckboxesAligned(preview);
  if (!first || !nested) throw new Error("Expected 3 task list items");
  expect(nested.checkbox.left).toBeGreaterThan(first.checkbox.left);
});
