import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Locator, Page } from "@playwright/test";

async function gotoIdeas(page: Page): Promise<void> {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
}

async function createNote(page: Page, title: string, body = "本文"): Promise<string> {
  const note = await createNoteRecord(page, title, body);
  return note.id;
}

async function createNoteRecord(page: Page, title: string, body = "本文"): Promise<{ id: string; updated_at: string }> {
  return page.evaluate(async ({ title, body }) => {
    const response = await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    if (!response.ok) throw new Error(`create note failed: ${response.status}`);
    const note: unknown = await response.json();
    if (
      typeof note !== "object" ||
      note === null ||
      !("id" in note) ||
      typeof note.id !== "string" ||
      !("updated_at" in note) ||
      typeof note.updated_at !== "string"
    ) {
      throw new Error("note id or updated_at is missing");
    }
    return { id: note.id, updated_at: note.updated_at };
  }, { title, body });
}

async function trashNote(page: Page, id: string): Promise<void> {
  const status = await page.evaluate(async (noteId) => {
    const response = await fetch("/api/ideas/notes/bulk", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ids: [noteId], action: "trash" }),
    });
    return response.status;
  }, id);
  expect(status).toBe(200);
}

async function left(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element is missing");
  return box.x;
}

async function top(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element is missing");
  return box.y;
}

test("shows four sidebar views without archive and opens detail from a card click (Issue #831)", async ({ page }) => {
  await gotoIdeas(page);
  const filters = page.locator(".idea-filters .idea-filter");
  await expect(filters).toHaveCount(4);
  await expect(filters).toHaveText([/メモ/, /ピンあり/, /ピンなし/, /ゴミ箱/]);
  await expect(page.locator(".idea-filters")).not.toContainText("アーカイブ");

  const title = `card click ${Date.now()}`;
  await createNote(page, title, "本文");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card.locator(".idea-card__title")).not.toHaveAttribute("contenteditable", "true");
  await expect(card.locator(".idea-card__body")).not.toHaveAttribute("contenteditable", "true");

  await card.locator(".idea-card__title").click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await card.locator("[data-idea-select]").check();
  await expect(dialog).toBeHidden();
  await expect(page.locator("[data-idea-bulk-bar]")).toBeVisible();
  await page.locator("[data-idea-bulk-clear]").click();
  await expect(page.locator("[data-idea-bulk-bar]")).toBeHidden();
});

test("places hover actions on the card with only delete in the normal more menu (Issue #831)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `hover actions ${Date.now()}`;
  await createNote(page, title, "本文");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });
  await card.hover();
  const actions = card.locator(".idea-card__actions");
  await expect(actions).toBeVisible();
  const pin = card.locator("[data-idea-pin]");
  const palette = card.locator("[data-idea-palette]");
  const more = card.locator("[data-idea-card-more] summary");
  const cardBox = await card.boundingBox();
  if (cardBox === null) throw new Error("card is missing");
  expect(await top(pin)).toBeLessThan(cardBox.y + cardBox.height / 2);
  expect(await left(pin)).toBeGreaterThan(cardBox.x + cardBox.width / 2);
  expect(await top(palette)).toBeGreaterThan(cardBox.y + cardBox.height / 2);
  expect(await left(palette)).toBeLessThan(cardBox.x + cardBox.width / 2);
  expect(await left(more)).toBeGreaterThan(await left(palette));
  expect(Math.abs((await top(more)) - (await top(palette)))).toBeLessThan(8);
  await expect(actions).not.toContainText("🎨");
  await expect(actions).not.toContainText("🗑");
  await expect(card.locator(".idea-card__actions > [data-idea-card-trash]")).toHaveCount(0);

  await more.click();
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();
  const menu = card.locator(".idea-card__more-menu");
  await expect(menu.locator("button")).toHaveCount(1);
  await expect(menu.locator("button")).toHaveText("削除");

  await menu.locator("button").click();
  await expect(card).toHaveCount(0);
  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  await snackbar.locator("[data-idea-snackbar-undo]").click();
  await expect(card).toHaveCount(1);
});

test("shows trash notice, hides pin and colour, and restores or purges from the more menu (Issue #831)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `trash menu ${Date.now()}`;
  const id = await createNote(page, title, "本文");
  await trashNote(page, id);
  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(title)}`);
  await expect(page.locator("[data-idea-trash-notice]")).toContainText("30日後に自動削除");
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(card.locator("[data-idea-pin]")).toHaveCount(0);
  await expect(card.locator("[data-idea-palette]")).toHaveCount(0);
  await card.locator(".idea-card__title").click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  await dialog.locator(".idea-detail__more summary").click();
  await expect(dialog.locator("[data-idea-detail-restore]")).toBeVisible();
  await expect(dialog.locator("[data-idea-detail-trash]")).toBeHidden();
  await expect(dialog.locator("[data-idea-detail-pin]")).toBeHidden();
  await expect(dialog.getByLabel("メモのタイトル")).toHaveAttribute("readonly");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  const menu = card.locator(".idea-card__more-menu");
  await expect(menu.locator("button")).toHaveText(["元に戻す", "完全に削除"]);
  await menu.getByRole("button", { name: "元に戻す" }).click();
  await expect(card).toHaveCount(0);

  await page.goto("/ideas");
  const restored = page.locator(".idea-card").filter({ hasText: title });
  await expect(restored).toHaveCount(1);
  const restoredId = await restored.getAttribute("data-idea-id");
  if (restoredId === null) throw new Error("restored id is missing");
  await trashNote(page, restoredId);
  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(title)}`);
  const trashed = page.locator(".idea-card").filter({ hasText: title });
  await trashed.hover();
  await trashed.locator("[data-idea-card-more] summary").click();
  await trashed.locator("[data-idea-card-purge]").click();
  await expect(page.locator(".matrix-modal")).toContainText("このメモを削除しますか？");
  await page.locator(".matrix-modal-button--cancel").click();
  await expect(trashed).toHaveCount(1);
  await trashed.hover();
  await trashed.locator("[data-idea-card-more] summary").click();
  await trashed.locator("[data-idea-card-purge]").click();
  await page.locator(".matrix-modal-button--danger").click();
  await expect(trashed).toHaveCount(0);
});

test("orders the bulk bar for normal and trash views (Issue #831)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `bulk order ${Date.now()}`;
  const firstId = await createNote(page, `${prefix} one`);
  await createNote(page, `${prefix} two`);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  const cards = page.locator(".idea-card");
  await cards.first().hover();
  await cards.first().locator("[data-idea-select]").check();
  const bar = page.locator("[data-idea-bulk-bar]");
  await expect(bar).toBeVisible();
  const clear = await left(bar.locator("[data-idea-bulk-clear]"));
  const count = await left(bar.locator("[data-idea-bulk-count]"));
  const colors = await left(bar.locator(".idea-bulk-bar__colors"));
  const pin = await left(bar.locator("[data-idea-bulk-pin]"));
  const remove = await left(bar.locator("[data-idea-bulk-trash]"));
  expect(clear).toBeLessThan(count);
  expect(count).toBeLessThan(colors);
  expect(colors).toBeLessThan(pin);
  expect(pin).toBeLessThan(remove);
  await bar.locator("[data-idea-bulk-clear]").click();

  await trashNote(page, firstId);
  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(prefix)}`);
  const trashed = page.locator(".idea-card").filter({ hasText: `${prefix} one` });
  await trashed.hover();
  await trashed.locator("[data-idea-select]").check();
  const trashClear = await left(bar.locator("[data-idea-bulk-clear]"));
  const trashCount = await left(bar.locator("[data-idea-bulk-count]"));
  const restore = await left(bar.locator("[data-idea-bulk-restore]"));
  const purge = await left(bar.locator("[data-idea-bulk-purge]"));
  expect(trashClear).toBeLessThan(trashCount);
  expect(trashCount).toBeLessThan(restore);
  expect(restore).toBeLessThan(purge);
  await expect(bar.locator("[data-idea-bulk-color]")).toHaveCount(0);
  await expect(bar.locator("[data-idea-bulk-pin]")).toHaveCount(0);
});

test("puts search in the topbar, then composer, then the memo list without the filter panel (Issue #833)", async ({ page }) => {
  await gotoIdeas(page);
  for (const selector of [
    "[data-idea-chips]",
    "[data-idea-color-filter]",
    "[data-idea-date-form]",
    "[data-idea-sort-field]",
    "[data-idea-saved-searches]",
  ]) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
  await expect(page.locator(".idea-main [data-idea-search]")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Ideas", exact: true })).toHaveCount(0);

  const positions = await page.evaluate(() => {
    const top = (selector: string): number => {
      const element = document.querySelector(selector);
      if (element === null) throw new Error("missing element: " + selector);
      return element.getBoundingClientRect().top;
    };
    return {
      search: top("[data-idea-search]"),
      composer: top("[data-idea-composer]"),
      grid: top("[data-idea-grid]"),
    };
  });
  expect(positions.search).toBeLessThan(positions.composer);
  expect(positions.composer).toBeLessThan(positions.grid);
});

test("shows pinned notes first and then the most recently updated (Issue #833)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `order ${Date.now()}`;
  const olderTitle = `${prefix} older`;
  const newerTitle = `${prefix} newer`;
  const older = await createNoteRecord(page, olderTitle, "old");
  await expect.poll(() => Date.now()).toBeGreaterThan(Date.parse(older.updated_at));
  const newer = await createNoteRecord(page, newerTitle, "new");
  expect(Date.parse(newer.updated_at)).toBeGreaterThan(Date.parse(older.updated_at));
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  await expect(page.locator(".idea-card").first()).toContainText(newerTitle);

  const status = await page.evaluate(async (id) => {
    const response = await fetch(`/api/ideas/notes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pinned: true }),
    });
    return response.status;
  }, older.id);
  expect(status).toBe(200);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  await expect(page.locator(".idea-card").first()).toContainText(olderTitle);
  await expect(page.locator(".idea-card")).toHaveCount(2);
  await expect(page.locator(`[data-idea-id="${newer.id}"]`)).toHaveCount(1);
});
