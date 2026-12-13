import { expect, test } from "./fixtures";
import { waitForPageSettle } from "./task-helpers";
import type { Page } from "@playwright/test";

async function openMemoEditor(page: Page) {
  await page.goto("/ds");
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
  await expect(page.locator("#ds-description-editor")).toBeVisible();
}

test("saves the memo with Ctrl + S and blocks the browser default (BDD-TM-041)", async ({ page }) => {
  await openMemoEditor(page);

  const puts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/api/ds")) puts.push(request.url());
  });

  const updated = `ctrl s memo ${Date.now()}`;
  await page.locator("#ds-description-editor").fill(updated);
  await expect(page.locator("#ds-memo-status")).toHaveText("未保存の変更");

  const prevented = await page.locator("#ds-description-editor").evaluate((editor) => {
    const event = new KeyboardEvent("keydown", { key: "s", ctrlKey: true, bubbles: true, cancelable: true });
    editor.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(prevented).toBe(true);
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");
  expect(puts).toHaveLength(1);

  await page.reload();
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
  await expect(page.locator("#ds-description-editor")).toHaveText(updated);
});

test("autosaves the memo 600ms after typing stops", async ({ page }) => {
  await openMemoEditor(page);

  const updated = `memo autosave ${Date.now()}`;
  await page.locator("#ds-description-editor").fill(updated);
  await expect(page.locator("#ds-memo-status")).toHaveText("未保存の変更");
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました", { timeout: 3000 });

  await page.reload();
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
  await expect(page.locator("#ds-description-editor")).toHaveText(updated);
});

test("shows the save button and shortcut hint, and saves on click", async ({ page }) => {
  await openMemoEditor(page);

  await expect(page.locator("#ds-memo-save")).toHaveText("保存");
  await expect(page.getByText("Ctrl + S で保存 / Esc で取り消し")).toBeVisible();

  const updated = `memo button save ${Date.now()}`;
  await page.locator("#ds-description-editor").fill(updated);
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
  await expect(page.locator("#ds-description-editor")).toHaveText(updated);
});

test("preserves newlines when saving from the preview tab", async ({ page }) => {
  await openMemoEditor(page);

  const editor = page.locator("#ds-description-editor");
  await editor.fill("line 1\nline 2\nline 3");
  await page.getByRole("tab", { name: "プレビュー" }).click();
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  await page.reload();
  await waitForPageSettle(page);
  await page.getByRole("tab", { name: "編集" }).click();
  expect(await page.locator("#ds-memo-content").inputValue()).toBe("line 1\nline 2\nline 3");
});

test("cancels the pending memo autosave on Escape and reverts content", async ({ page }) => {
  await openMemoEditor(page);

  const baseline = `memo baseline ${Date.now()}`;
  await page.locator("#ds-description-editor").fill(baseline);
  await page.locator("#ds-memo-save").click();
  await expect(page.locator("#ds-memo-status")).toHaveText("保存しました");

  const puts: string[] = [];
  page.on("request", (request) => {
    if (request.method() === "PUT" && request.url().includes("/api/ds")) puts.push(request.url());
  });
  await page.clock.install();

  await page.locator("#ds-description-editor").fill(`${baseline} 取消`);
  await page.locator("#ds-description-editor").press("Escape");
  await expect(page.locator("#ds-description-editor")).toHaveText(baseline);

  await page.clock.fastForward(1000);
  expect(puts).toEqual([]);
  await expect(page.locator("#ds-memo-status")).toHaveText("");
});
