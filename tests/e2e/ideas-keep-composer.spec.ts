import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Page } from "@playwright/test";

async function gotoIdeas(page: Page): Promise<void> {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
}

async function createNote(page: Page, title: string, body = "本文"): Promise<string> {
  return page.evaluate(async ({ title, body }) => {
    const response = await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, body }),
    });
    if (!response.ok) throw new Error(`create note failed: ${response.status}`);
    const note: unknown = await response.json();
    if (typeof note !== "object" || note === null || !("id" in note) || typeof note.id !== "string") {
      throw new Error("note id is missing");
    }
    return note.id;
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

async function top(locator: ReturnType<Page["locator"]>): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element is missing");
  return box.y;
}

test("hides search and shows the bulk bar in the top toolbar (Issue #835)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `top bulk ${Date.now()}`;
  const firstId = await createNote(page, `${prefix} one`);
  await createNote(page, `${prefix} two`);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);

  const cards = page.locator(".idea-card");
  const search = page.locator("[data-idea-search]");
  const bar = page.locator("[data-idea-bulk-bar]");
  await cards.first().hover();
  await cards.first().locator("[data-idea-select]").check();

  await expect(search).toBeHidden();
  await expect(bar).toBeVisible();
  await expect(page.locator(".idea-toolbar [data-idea-bulk-bar]")).toHaveCount(1);
  expect(await top(bar)).toBeLessThan(await top(page.locator("[data-idea-composer]")));
  expect(await page.evaluate(() => {
    const element = document.querySelector("[data-idea-bulk-bar]");
    return element === null ? "" : getComputedStyle(element).position;
  })).not.toBe("fixed");

  await bar.locator("[data-idea-bulk-clear]").click();
  await expect(bar).toBeHidden();
  await expect(search).toBeVisible();

  await trashNote(page, firstId);
  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(prefix)}`);
  const trashed = page.locator(".idea-card").filter({ hasText: `${prefix} one` });
  await trashed.hover();
  await trashed.locator("[data-idea-select]").check();
  await expect(search).toBeHidden();
  await expect(bar).toBeVisible();
  expect(await top(bar)).toBeLessThan(await top(page.locator("[data-idea-composer]")));
  await expect(bar.locator("[data-idea-bulk-restore]")).toBeVisible();
  await expect(bar.locator("[data-idea-bulk-purge]")).toBeVisible();
  await bar.locator("[data-idea-bulk-clear]").click();
  await expect(search).toBeVisible();
});

test("shows the undo snackbar at the top (Issue #835)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `top snackbar ${Date.now()}`;
  await createNote(page, title);
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);

  const card = page.locator(".idea-card").filter({ hasText: title });
  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-card-trash]").click();

  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  expect(await top(snackbar)).toBeLessThan(120);
  expect(await page.evaluate(() => {
    const element = document.querySelector("[data-idea-snackbar]");
    return element === null ? "" : getComputedStyle(element).position;
  })).toBe("fixed");
  await snackbar.locator("[data-idea-snackbar-undo]").click();
  await expect(card).toHaveCount(1);
});

test("keeps the bulk bar and snackbar usable on mobile (Issue #835)", async ({ page }) => {
  await gotoIdeas(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const title = `mobile bulk ${Date.now()}`;
  const id = await createNote(page, title);
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);

  const card = page.locator(".idea-card").filter({ hasText: title });
  await card.hover();
  await card.locator("[data-idea-select]").check();
  const bar = page.locator("[data-idea-bulk-bar]");
  await expect(bar).toBeVisible();
  await expect(page.locator("[data-idea-search]")).toBeHidden();
  const barBox = await bar.boundingBox();
  if (barBox === null) throw new Error("bulk bar is missing");
  expect(barBox.x).toBeGreaterThanOrEqual(0);
  expect(barBox.x + barBox.width).toBeLessThanOrEqual(390.5);
  expect(barBox.y).toBeGreaterThanOrEqual(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

  await bar.locator("[data-idea-bulk-clear]").click();
  await trashNote(page, id);
  await page.goto(`/ideas?filter=trash&q=${encodeURIComponent(title)}`);
  const trashed = page.locator(".idea-card").filter({ hasText: title });
  await trashed.hover();
  await trashed.locator("[data-idea-select]").check();
  await page.locator("[data-idea-bulk-clear]").click();

  const snackTitle = `mobile snack ${Date.now()}`;
  await createNote(page, snackTitle);
  await page.goto(`/ideas?q=${encodeURIComponent(snackTitle)}`);
  const target = page.locator(".idea-card").filter({ hasText: snackTitle });
  await target.hover();
  await target.locator("[data-idea-card-more] summary").click();
  await target.locator("[data-idea-card-trash]").click();
  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  const snackBox = await snackbar.boundingBox();
  if (snackBox === null) throw new Error("snackbar is missing");
  expect(snackBox.x).toBeGreaterThanOrEqual(0);
  expect(snackBox.x + snackBox.width).toBeLessThanOrEqual(390.5);
  expect(snackBox.y).toBeLessThan(120);
});

test("renders the Google Keep composer layout and toolbar order (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const composer = page.locator("[data-idea-composer]");
  await expect(composer.locator("[data-idea-composer-trigger]")).toHaveText("メモを取る...");
  await expect(composer.locator("[data-idea-composer-quick-palette]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-quick-image]")).toBeVisible();
  const collapsed = await composer.boundingBox();
  if (collapsed === null) throw new Error("composer is missing");
  expect(collapsed.height).toBeLessThan(80);

  await composer.locator("[data-idea-composer-trigger]").click();
  await expect(composer.locator("[data-idea-composer-collapsed]")).toBeHidden();
  await expect(composer.getByPlaceholder("タイトル")).toBeVisible();
  const editor = composer.locator("[data-idea-body-editor]");
  await expect(editor).toBeVisible();
  await expect(editor).toHaveAttribute("data-placeholder", "メモを取る...");
  await expect(composer.locator("[data-idea-composer-save]")).toHaveText("保存");
  await expect(composer.locator("[data-idea-composer-cancel]")).toHaveText("閉じる");

  const toolbarOrder = await page.evaluate(() =>
    Array.from(
      document.querySelectorAll(
        "[data-idea-composer-toolbar] [data-idea-composer-format], [data-idea-composer-toolbar] [data-idea-composer-palette], [data-idea-composer-toolbar] [data-idea-composer-reminder], [data-idea-composer-toolbar] [data-idea-composer-collaborator], [data-idea-composer-toolbar] [data-idea-composer-image-add], [data-idea-composer-toolbar] [data-idea-composer-more], [data-idea-composer-toolbar] [data-idea-composer-undo], [data-idea-composer-toolbar] [data-idea-composer-redo], [data-idea-composer-toolbar] [data-idea-composer-save], [data-idea-composer-toolbar] [data-idea-composer-cancel]",
      ),
    ).map((element) => {
      const names = [
        "format",
        "palette",
        "reminder",
        "collaborator",
        "image-add",
        "more",
        "undo",
        "redo",
        "save",
        "cancel",
      ];
      return names.find((name) => element.hasAttribute(`data-idea-composer-${name}`)) ?? "";
    }),
  );
  expect(toolbarOrder).toEqual([
    "format",
    "palette",
    "reminder",
    "collaborator",
    "image-add",
    "more",
    "undo",
    "redo",
    "save",
    "cancel",
  ]);

  await expect(composer.locator("[data-idea-composer-colors]")).toBeHidden();
  await composer.locator("[data-idea-composer-palette]").click();
  await expect(composer.locator("[data-idea-composer-colors]")).toBeVisible();
  await composer.locator('[data-idea-composer-color="green"]').click();
  await expect(composer).toHaveAttribute("data-idea-color", "green");
  await expect(composer.locator("[data-idea-composer-colors]")).toBeHidden();
});

test("discards the composer draft on close and saves only on explicit action (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  await page.clock.install();
  const composer = page.locator("[data-idea-composer]");
  await composer.locator("[data-idea-composer-trigger]").click();
  const draftTitle = `discard ${Date.now()}`;
  await composer.getByLabel("メモのタイトル").fill(draftTitle);
  await composer.getByLabel("メモの本文").fill("破棄する本文");
  await composer.locator("[data-idea-composer-palette]").click();
  await composer.locator('[data-idea-composer-color="red"]').click();
  await page.clock.runFor(1000);
  await expect(page.locator(".idea-card").filter({ hasText: draftTitle })).toHaveCount(0);

  await composer.locator("[data-idea-composer-cancel]").click();
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  await expect(page.locator(".idea-card").filter({ hasText: draftTitle })).toHaveCount(0);
  await composer.locator("[data-idea-composer-trigger]").click();
  await expect(composer.getByLabel("メモのタイトル")).toHaveValue("");
  await expect(composer.locator("[data-idea-composer-body]")).toHaveValue("");
  await expect(composer).toHaveAttribute("data-idea-color", "default");

  const savedTitle = `explicit ${Date.now()}`;
  await composer.getByLabel("メモのタイトル").fill(savedTitle);
  await composer.getByLabel("メモのタイトル").press("Control+Enter");
  await expect(page.locator(".idea-card").filter({ hasText: savedTitle })).toHaveCount(1);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-body]")).toHaveValue("");
});
