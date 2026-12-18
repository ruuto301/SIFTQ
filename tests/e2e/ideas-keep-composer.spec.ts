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

test("hides search and shows the bulk bar in the topbar (Issue #835)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `top bulk ${Date.now()}`;
  const firstId = await createNote(page, `${prefix} one`);
  await createNote(page, `${prefix} two`);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);

  const cards = page.locator(".idea-card");
  const search = page.locator("[data-idea-search]");
  const bar = page.locator("[data-idea-bulk-bar]");
  await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
  await cards.first().hover();
  await cards.first().locator("[data-idea-select]").check();

  await expect(search).toBeHidden();
  await expect(bar).toBeVisible();
  await expect(page.locator(".topbar [data-idea-bulk-bar]")).toHaveCount(1);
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
  const topbar = await page.locator(".topbar").boundingBox();
  if (topbar === null) throw new Error("topbar is missing");
  expect(snackBox.x).toBeGreaterThanOrEqual(0);
  expect(snackBox.x + snackBox.width).toBeLessThanOrEqual(390.5);
  expect(snackBox.y).toBeGreaterThanOrEqual(topbar.y + topbar.height);
  expect(snackBox.y).toBeLessThan(220);
});
