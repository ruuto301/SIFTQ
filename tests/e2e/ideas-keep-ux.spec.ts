import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Locator, Page } from "@playwright/test";

async function gotoIdeas(page: Page): Promise<void> {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
}

async function createNote(page: Page, title: string, body: string, color = "default"): Promise<string> {
  return page.evaluate(async ({ title, body, color }) => {
    const response = await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, body, color }),
    });
    if (!response.ok) throw new Error(`create note failed: ${response.status}`);
    const note: unknown = await response.json();
    if (typeof note !== "object" || note === null || !("id" in note) || typeof note.id !== "string") {
      throw new Error("note id is missing");
    }
    return note.id;
  }, { title, body, color });
}

async function markStay(page: Page): Promise<void> {
  await page.evaluate(() => { Reflect.set(window, "__ideasStay", true); });
}

async function expectStay(page: Page): Promise<void> {
  expect(await page.evaluate(() => Boolean(Reflect.get(window, "__ideasStay")))).toBe(true);
}

async function selectCard(card: ReturnType<Page["locator"]>): Promise<void> {
  await card.hover();
  await card.locator("[data-idea-select]").check();
}

test("auto-saves a body-only memo after 800ms without showing a card until reload (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  await markStay(page);
  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  const marker = `autosave ${Date.now()}`;
  const saved = page.waitForResponse(
    (response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/api/ideas/notes",
  );
  await composer.getByLabel("メモの本文").fill(marker);
  expect((await saved).status()).toBe(201);

  const card = page.locator(".idea-card").filter({ hasText: marker });
  await expect(card).toHaveCount(0);
  await expectStay(page);
  await expect(page).toHaveURL(/\/ideas$/);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-body]")).toHaveValue(marker);

  await page.reload();
  await expect(page.locator(".idea-card").filter({ hasText: marker })).toHaveCount(1);
});

test("saves title-only memos with Ctrl+Enter and the close button without reload (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  await markStay(page);
  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  const first = `ctrl ${Date.now()}`;
  await composer.getByLabel("メモのタイトル").fill(first);
  await composer.getByLabel("メモのタイトル").press("Control+Enter");
  await expect(page.locator(".idea-card").filter({ hasText: first })).toHaveCount(1);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  await expect(page.locator("[data-idea-composer-save]")).toHaveCount(0);

  await page.locator("[data-idea-composer-trigger]").click();
  const second = `button ${Date.now()}`;
  await composer.getByLabel("メモのタイトル").fill(second);
  await composer.locator("[data-idea-composer-close]").click();
  await expect(page.locator(".idea-card").filter({ hasText: second })).toHaveCount(1);
  await expectStay(page);
});

test("opens the detail dialog from a card click and persists edits there (BDD-TM-044)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `inline ${Date.now()}`;
  await createNote(page, title, "元の本文");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card.locator(".idea-card__title")).not.toHaveAttribute("contenteditable", "true");
  await expect(card.locator(".idea-card__body")).not.toHaveAttribute("contenteditable", "true");
  await card.locator(".idea-card__body").click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  const updatedTitle = `${title} 更新`;
  await dialog.getByLabel("メモのタイトル").fill(updatedTitle);
  await dialog.getByLabel("メモの本文").fill("更新した本文");
  await dialog.getByRole("button", { name: "閉じる" }).click();

  await page.reload();
  const updated = page.locator(".idea-card").filter({ hasText: updatedTitle });
  await expect(updated).toHaveCount(1);
  await expect(updated.locator(".idea-card__body")).toHaveText("更新した本文");
});

test("pins, reorders, and recolors from the hover action bar without reload (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `hover ${Date.now()}`;
  const firstTitle = `${prefix} first`;
  await createNote(page, firstTitle, "a");
  await createNote(page, `${prefix} second`, "b");
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  await markStay(page);

  const cards = page.locator(".idea-card");
  await expect(cards).toHaveCount(2);
  const first = cards.filter({ hasText: firstTitle });
  await first.hover();
  await expect(first.locator(".idea-card__actions")).toBeVisible();
  await first.locator("[data-idea-pin]").click();
  await expect(first).toHaveAttribute("data-idea-pinned", "true");
  await expect(page.locator(".idea-card").first()).toContainText(firstTitle);

  await first.hover();
  await first.locator("[data-idea-palette]").click();
  await expect(first.locator("[data-idea-card-palette]")).toBeVisible();
  await first.locator('[data-idea-card-color="green"]').click();
  await expect(first).toHaveAttribute("data-idea-color", "green");
  await expectStay(page);
});

test("moves a card to trash immediately, restores with Undo, and confirms only purge (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `trash ${Date.now()}`;
  await createNote(page, title, "trash target");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });

  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-card-trash]").click();
  await expect(page.locator(".matrix-modal")).toHaveCount(0);
  await expect(card).toHaveCount(0);
  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  await expect(snackbar).toContainText("ゴミ箱へ移動しました");
  await snackbar.locator("[data-idea-snackbar-undo]").click();
  await expect(card).toHaveCount(1);

  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-card-trash]").click();
  await expect(snackbar).toBeVisible();
  await expect(snackbar).toBeHidden({ timeout: 7000 });

  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(title)}`);
  const trashed = page.locator(".idea-card").filter({ hasText: title });
  await expect(trashed).toHaveCount(1);
  await trashed.hover();
  await trashed.locator("[data-idea-card-more] summary").click();
  await trashed.locator("[data-idea-card-purge]").click();
  await expect(page.locator(".matrix-modal")).toContainText("このメモを削除しますか？");
  await page.locator(".matrix-modal-button--danger").click();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);
});

test("fetches and shows a link preview when saving a memo (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `preview save ${Date.now()}`;
  await page.route("**/api/ideas/notes/*/preview", async (route) => {
    const parts = new URL(route.request().url()).pathname.split("/");
    const id = decodeURIComponent(parts[4] ?? "");
    const now = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id,
        owner_id: "local",
        title,
        body: "https://example.com/article",
        color: "default",
        pinned: false,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        preview_title: "Example post",
        preview_description: "説明",
        preview_domain: "example.com",
        preview_image: null,
        preview_fetched_at: now,
      }),
    });
  });

  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  await composer.getByLabel("メモのタイトル").fill(title);
  await composer.getByLabel("メモの本文").fill("https://example.com/article");
  await composer.locator("[data-idea-composer-close]").click();

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card.locator("[data-idea-preview]")).toContainText("Example post");
  await expect(card.locator(".idea-card__preview-title")).toHaveText("Example post");
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();
});

async function createPreviewCard(page: Page, title: string): Promise<Locator> {
  const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Y9Z4+8AAAAASUVORK5CYII=", "base64");
  await page.context().route("https://example.com/**", async (route) => {
    if (new URL(route.request().url()).pathname.endsWith(".png")) {
      await route.fulfill({ status: 200, contentType: "image/png", body: png });
      return;
    }
    await route.fulfill({ status: 200, contentType: "text/html", body: "<!doctype html><title>external</title>" });
  });
  await page.route("**/api/ideas/notes/*/preview", async (route) => {
    const parts = new URL(route.request().url()).pathname.split("/");
    const id = decodeURIComponent(parts[4] ?? "");
    const now = new Date().toISOString();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        id,
        owner_id: "local",
        title,
        body: "https://example.com/article",
        color: "default",
        pinned: false,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        preview_title: "Example post",
        preview_description: "説明",
        preview_domain: "example.com",
        preview_image: "https://example.com/thumb.png",
        preview_fetched_at: now,
      }),
    });
  });

  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  await composer.getByLabel("メモのタイトル").fill(title);
  await composer.getByLabel("メモの本文").fill("https://example.com/article");
  await composer.locator("[data-idea-composer-close]").click();
  const preview = page.locator(".idea-card").filter({ hasText: title }).locator("[data-idea-preview]");
  await expect(preview).toBeVisible();
  return preview;
}

async function expectExternalPopup(page: Page, click: () => Promise<void>): Promise<void> {
  const popupPromise = page.waitForEvent("popup");
  await click();
  const popup = await popupPromise;
  await popup.waitForLoadState("domcontentloaded");
  expect(popup.url()).toBe("https://example.com/article");
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();
  await popup.close();
}

test("opens the external link from anywhere on a preview card without opening detail (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `preview link ${Date.now()}`;
  const preview = await createPreviewCard(page, title);
  await expect(preview).toHaveJSProperty("tagName", "A");
  await expect(preview).toHaveAttribute("href", "https://example.com/article");
  await expect(preview).toHaveAttribute("target", "_blank");
  await expect(preview).toHaveAttribute("rel", "noopener noreferrer nofollow");
  await expect(preview.locator("a")).toHaveCount(0);
  await expect(preview.locator(".idea-card__link")).toHaveJSProperty("tagName", "SPAN");
  const image = preview.locator(".idea-card__preview-image");
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((element) => {
    if (!(element instanceof HTMLImageElement)) throw new Error("preview image is not an image");
    return element.complete && element.naturalWidth > 0;
  })).toBe(true);

  const backgroundBefore = await preview.evaluate((element) => getComputedStyle(element).backgroundColor);
  await preview.hover();
  await expect.poll(() => preview.evaluate((element) => getComputedStyle(element).backgroundColor)).not.toBe(backgroundBefore);

  const previewBox = await preview.boundingBox();
  if (previewBox === null) throw new Error("preview is missing");
  await expectExternalPopup(page, () => image.click());
  await expectExternalPopup(page, () => preview.locator(".idea-card__preview-title").click());
  await expectExternalPopup(page, () => preview.locator(".idea-card__preview-description").click());
  await expectExternalPopup(page, () => preview.click({ position: { x: 76, y: previewBox.height / 2 } }));
});

test("filters instantly as you type without reload and keeps the query after saving (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `search ${Date.now()}`;
  await createNote(page, `${prefix} alpha`, "alpha body");
  await createNote(page, `${prefix} beta`, "beta body");
  await page.goto("/ideas");
  await markStay(page);

  const query = `${prefix} beta`;
  await page.locator("[data-idea-search-input]").fill(query);
  await expect(page.locator(".idea-card")).toHaveCount(1);
  await expect(page.locator(".idea-card")).toContainText(`${prefix} beta`);
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(query);
  await expectStay(page);

  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  const newTitle = `${prefix} beta new`;
  await composer.getByLabel("メモのタイトル").fill(newTitle);
  await composer.locator("[data-idea-composer-close]").click();
  await expect(page.locator(".idea-card").filter({ hasText: newTitle })).toHaveCount(1);
  expect(new URL(page.url()).searchParams.get("q")).toBe(query);
  await expect(page.locator("[data-idea-search-input]")).toHaveValue(query);
  await expectStay(page);
});

test("selects multiple cards and applies bulk color, pin, and trash actions (BDD-TM-045)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `bulk ${Date.now()}`;
  const firstTitle = `${prefix} one`;
  const secondTitle = `${prefix} two`;
  await createNote(page, firstTitle, "one");
  await createNote(page, secondTitle, "two");
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);

  const cards = page.locator(".idea-card");
  await expect(cards).toHaveCount(2);
  const first = cards.filter({ hasText: firstTitle });
  const second = cards.filter({ hasText: secondTitle });
  const bar = page.locator("[data-idea-bulk-bar]");

  await selectCard(first);
  await selectCard(second);
  await expect(page.locator(".idea-card.is-selected")).toHaveCount(2);
  await expect(bar).toBeVisible();
  await expect(bar.locator("[data-idea-bulk-count]")).toHaveText("2 件選択");
  await bar.locator('[data-idea-bulk-color="red"]').click();
  await expect(first).toHaveAttribute("data-idea-color", "red");
  await expect(second).toHaveAttribute("data-idea-color", "red");
  await expect(bar).toBeHidden();

  await selectCard(first);
  await selectCard(second);
  await bar.locator("[data-idea-bulk-pin]").click();
  await expect(first).toHaveAttribute("data-idea-pinned", "true");
  await expect(second).toHaveAttribute("data-idea-pinned", "true");

  await selectCard(first);
  await selectCard(second);
  await bar.locator("[data-idea-bulk-trash]").click();
  await expect(page.locator(".idea-card")).toHaveCount(0);
  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  await snackbar.locator("[data-idea-snackbar-undo]").click();
  await expect(page.locator(".idea-card")).toHaveCount(2);
});

test("clamps long card bodies at 400px in masonry and hides the removed filter chips (BDD-TM-050)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `masonry ${Date.now()}`;
  const longTitle = `${prefix} long`;
  const longBody = Array.from({ length: 80 }, (_, index) => `行 ${index + 1}`).join("\n");
  await createNote(page, longTitle, longBody);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);

  const card = page.locator(".idea-card").filter({ hasText: longTitle });
  await expect(card).toHaveCount(1);
  const body = card.locator(".idea-card__body");
  const metrics = await body.evaluate((element) => {
    const style = getComputedStyle(element);
    return {
      height: element.getBoundingClientRect().height,
      maxHeight: style.maxHeight,
      overflow: style.overflow,
      lineClamp: style.getPropertyValue("-webkit-line-clamp"),
    };
  });
  expect(metrics.maxHeight).toBe("400px");
  expect(metrics.overflow).toBe("hidden");
  expect(metrics.lineClamp).toBe("18");
  expect(metrics.height).toBeLessThanOrEqual(400);
  expect(metrics.height).toBeGreaterThan(300);

  await body.click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  await expect(dialog.locator("[data-idea-detail-body]")).toHaveValue(/行 80/);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await expect(page.locator("[data-idea-chips]")).toHaveCount(0);
  await expect(page.locator("[data-idea-color-filter]")).toHaveCount(0);
  await expect(page.locator("[data-idea-date-form]")).toHaveCount(0);
  await expect(page.locator("[data-idea-sort-field]")).toHaveCount(0);
  await expect(page.locator("[data-idea-saved-searches]")).toHaveCount(0);
  await expect(page.locator(".idea-filters").getByRole("link", { name: /ピンあり/ })).toBeVisible();
  await expect(page.locator(".idea-filters").getByRole("link", { name: /ピンなし/ })).toBeVisible();
});
