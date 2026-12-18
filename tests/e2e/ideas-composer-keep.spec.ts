import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Locator, Page, Response } from "@playwright/test";

type Draft = {
  readonly title: string;
  readonly body: string;
  readonly noteId: string;
  readonly creates: () => number;
};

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

async function noteTitles(page: Page, query: string, filter?: string): Promise<string[]> {
  return page.evaluate(async ({ query, filter }) => {
    const params = new URLSearchParams({ q: query });
    if (filter !== undefined) params.set("filter", filter);
    const response = await fetch(`/api/ideas/notes?${params.toString()}`);
    if (!response.ok) throw new Error(`list notes failed: ${response.status}`);
    const notes: unknown = await response.json();
    if (!Array.isArray(notes)) throw new Error("notes response is not an array");
    return notes.map((note) => {
      if (typeof note !== "object" || note === null || !("title" in note) || typeof note.title !== "string") {
        throw new Error("note title is missing");
      }
      return note.title;
    });
  }, { query, filter });
}

async function left(locator: Locator): Promise<number> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element is missing");
  return box.x;
}

function noteIdOf(value: unknown): string {
  if (typeof value !== "object" || value === null || !("id" in value) || typeof value.id !== "string") {
    throw new Error("note id is missing");
  }
  return value.id;
}

function isNoteRequest(response: Response, method: string, path = "/api/ideas/notes"): boolean {
  return response.request().method() === method && new URL(response.url()).pathname === path;
}

function waitForNotePost(page: Page): Promise<Response> {
  return page.waitForResponse((response) => isNoteRequest(response, "POST"));
}

async function assertCollapsedComposer(page: Page, composer: Locator): Promise<void> {
  const trigger = composer.locator("[data-idea-composer-trigger]");
  await expect(trigger).toHaveText("メモを入力...");
  const attach = composer.locator(".idea-composer__collapsed [data-idea-composer-image-add]");
  await expect(attach).toBeVisible();
  expect(await left(attach)).toBeGreaterThan(await left(trigger));
  await expect(page.locator("[data-idea-composer-save]")).toHaveCount(0);
}

async function assertExpandedComposerLayout(composer: Locator): Promise<void> {
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.getByLabel("メモのタイトル")).toHaveAttribute("placeholder", "タイトル");
  await expect(composer.locator("[data-idea-body-editor]")).toHaveAttribute("data-placeholder", "メモを入力...");
  await expect(composer.locator("[data-idea-composer-cancel]")).toHaveCount(0);
  await expect(composer.locator("[data-idea-composer-pin]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-palette-menu]")).toBeHidden();
  await expect(composer.locator("[data-idea-composer-close]")).toHaveText("閉じる");
  const paletteLeft = await left(composer.locator("[data-idea-composer-palette]"));
  const attachLeft = await left(composer.locator(".idea-composer__tools [data-idea-composer-image-add]"));
  const moreLeft = await left(composer.locator("[data-idea-composer-more] summary"));
  const closeLeft = await left(composer.locator("[data-idea-composer-close]"));
  expect(paletteLeft).toBeLessThan(attachLeft);
  expect(attachLeft).toBeLessThan(moreLeft);
  expect(moreLeft).toBeLessThan(closeLeft);
}

async function autosaveDraft(page: Page, composer: Locator): Promise<Draft> {
  const title = `draft keep ${Date.now()}`;
  const body = `${title} body`;
  const titleField = composer.getByLabel("メモのタイトル");
  let creates = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/ideas/notes") creates += 1;
  });
  const created = waitForNotePost(page);
  await titleField.fill(title);
  const noteId = noteIdOf(await (await created).json());
  expect(creates).toBe(1);

  const patched = page.waitForResponse((response) =>
    isNoteRequest(response, "PATCH", `/api/ideas/notes/${noteId}`),
  );
  await composer.getByLabel("メモの本文").fill(body);
  expect((await patched).status()).toBe(200);
  expect(creates).toBe(1);
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);

  const colorPinned = page.waitForResponse((response) =>
    isNoteRequest(response, "PATCH", `/api/ideas/notes/${noteId}`),
  );
  await composer.locator("[data-idea-composer-pin]").click();
  await expect(composer.locator("[data-idea-composer-pin]")).toHaveAttribute("aria-pressed", "true");
  await composer.locator("[data-idea-composer-palette]").click();
  await expect(composer.locator("[data-idea-composer-palette-menu]")).toBeVisible();
  await composer.locator('[data-idea-composer-color="blue"]').click();
  expect((await colorPinned).status()).toBe(200);
  await expect(composer.locator("[data-idea-composer-palette-menu]")).toBeHidden();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);
  return { title, body, noteId, creates: () => creates };
}

async function closeDraftIntoCard(page: Page, composer: Locator, draft: Draft): Promise<void> {
  await composer.locator("[data-idea-composer-close]").click();
  const card = page.locator(".idea-card").filter({ hasText: draft.title });
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute("data-idea-id", draft.noteId);
  await expect(card).toHaveAttribute("data-idea-pinned", "true");
  await expect(card).toHaveAttribute("data-idea-color", "blue");
  await expect(card.locator(".idea-card__body")).toHaveText(draft.body);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  await expect(page.locator(".idea-card").first()).toHaveAttribute("data-idea-id", draft.noteId);
  expect(draft.creates()).toBe(1);
}

test("uses the Keep composer layout, autosaves one draft invisibly, and closes it into a card (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const composer = page.locator("[data-idea-composer]");
  await assertCollapsedComposer(page, composer);
  await composer.locator("[data-idea-composer-trigger]").click();
  await assertExpandedComposerLayout(composer);
  const draft = await autosaveDraft(page, composer);
  await closeDraftIntoCard(page, composer, draft);
  await page.reload();
  await expect(page.locator(".idea-card").filter({ hasText: draft.title })).toHaveCount(1);
});

async function createDraftByTitle(page: Page, composer: Locator, title: string): Promise<string> {
  const created = waitForNotePost(page);
  await composer.getByLabel("メモのタイトル").fill(title);
  return noteIdOf(await (await created).json());
}

async function waitForDraftDelete(page: Page, noteId: string): Promise<Response> {
  return page.waitForResponse((response) =>
    isNoteRequest(response, "DELETE", `/api/ideas/notes/${noteId}/draft`),
  );
}

async function assertClearedDraftIsDiscarded(page: Page, composer: Locator): Promise<void> {
  const marker = `clear draft ${Date.now()}`;
  const noteId = await createDraftByTitle(page, composer, marker);
  const discarded = waitForDraftDelete(page, noteId);
  await composer.getByLabel("メモのタイトル").fill("");
  expect((await discarded).status()).toBe(204);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  expect(await noteTitles(page, marker)).toEqual([]);
  expect(await noteTitles(page, marker, "trash")).toEqual([]);
}

async function assertDiscardRemovesDraft(page: Page, composer: Locator): Promise<void> {
  const marker = `discard draft ${Date.now()}`;
  const noteId = await createDraftByTitle(page, composer, marker);
  const discarded = waitForDraftDelete(page, noteId);
  await composer.locator("[data-idea-composer-more] summary").click();
  await composer.locator("[data-idea-composer-discard]").click();
  expect((await discarded).status()).toBe(204);
  await expect(page.locator(".matrix-modal")).toHaveCount(0);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  expect(await noteTitles(page, marker)).toEqual([]);
  expect(await noteTitles(page, marker, "trash")).toEqual([]);
}

async function assertClosingEmptyRemovesDraft(page: Page, composer: Locator): Promise<void> {
  const marker = `close empty ${Date.now()}`;
  const noteId = await createDraftByTitle(page, composer, marker);
  const discarded = waitForDraftDelete(page, noteId);
  await composer.getByLabel("メモのタイトル").fill("");
  await composer.locator("[data-idea-composer-close]").click();
  expect((await discarded).status()).toBe(204);
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  expect(await noteTitles(page, marker)).toEqual([]);
}

test("does not create an empty draft and discards the saved draft without confirmation (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const composer = page.locator("[data-idea-composer]");
  let creates = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" && new URL(request.url()).pathname === "/api/ideas/notes") creates += 1;
  });
  await composer.locator("[data-idea-composer-trigger]").click();
  await composer.locator("[data-idea-composer-close]").click();
  await expect(composer.locator("[data-idea-composer-editor]")).toBeHidden();
  expect(creates).toBe(0);
  await composer.locator("[data-idea-composer-trigger]").click();
  await assertClearedDraftIsDiscarded(page, composer);
  await assertDiscardRemovesDraft(page, composer);
  await composer.locator("[data-idea-composer-trigger]").click();
  await assertClosingEmptyRemovesDraft(page, composer);
});

async function assertBulkBarInTopbar(page: Page, card: Locator): Promise<void> {
  const search = page.locator("[data-idea-search]");
  const bar = page.locator("[data-idea-bulk-bar]");
  const topbar = page.locator(".topbar");
  await expect(search).toBeVisible();
  await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
  await expect(bar).toBeHidden();
  await card.hover();
  await card.locator("[data-idea-select]").check();
  await expect(search).toBeHidden();
  await expect(bar).toBeVisible();
  await expect(page.locator(".topbar [data-idea-bulk-bar]")).toHaveCount(1);
  const [topbarBox, barBox] = await Promise.all([topbar.boundingBox(), bar.boundingBox()]);
  if (topbarBox === null || barBox === null) throw new Error("topbar or bulk bar is missing");
  expect(barBox.y).toBeGreaterThanOrEqual(topbarBox.y);
  expect(barBox.y + barBox.height).toBeLessThanOrEqual(topbarBox.y + topbarBox.height + 1);
  await bar.locator("[data-idea-bulk-clear]").click();
  await expect(search).toBeVisible();
  await expect(bar).toBeHidden();
}

async function boxOf(locator: Locator): Promise<{ x: number; y: number; width: number; height: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error("element is missing");
  return box;
}

async function assertSnackbarAtTop(page: Page, card: Locator, height: number): Promise<void> {
  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-card-trash]").click();
  const snackbar = page.locator("[data-idea-snackbar]");
  await expect(snackbar).toBeVisible();
  const [topbar, bar] = await Promise.all([
    boxOf(page.locator(".topbar")),
    boxOf(snackbar),
  ]);
  expect(bar.y).toBeGreaterThanOrEqual(topbar.y + topbar.height);
  expect(bar.y).toBeLessThan(height / 2);
  await snackbar.locator("[data-idea-snackbar-undo]").click();
  await expect(card).toHaveCount(1);
}

test("puts the bulk bar in the topbar, hides search while selecting, and shows notifications at the top (BDD-TM-045)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `toolbar ${Date.now()}`;
  const title = `${prefix} note`;
  await createNote(page, title);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await assertBulkBarInTopbar(page, card);
  await assertSnackbarAtTop(page, card, 960);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  const mobileCard = page.locator(".idea-card").filter({ hasText: title });
  await expect(mobileCard).toHaveCount(1);
  await assertSnackbarAtTop(page, mobileCard, 844);
});

test("keeps an autosaved draft out of the grid after a search swap (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const composer = page.locator("[data-idea-composer]");
  const notesCount = page.locator('[data-idea-count="notes"]');
  const before = Number(await notesCount.textContent());
  const title = `search draft ${Date.now()}`;
  await composer.locator("[data-idea-composer-trigger]").click();
  const created = waitForNotePost(page);
  await composer.getByLabel("メモのタイトル").fill(title);
  await created;

  const search = page.locator("[data-idea-search-input]");
  const swapped = page.waitForResponse(
    (response) => response.url().includes("/ideas?") && response.request().headers()["hx-request"] === "true",
  );
  await search.fill(title);
  await swapped;
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe(title);
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);
  expect(Number(await notesCount.textContent())).toBe(before);
  await composer.locator("[data-idea-composer-close]").click();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(1);
  await expect.poll(async () => Number(await notesCount.textContent())).toBe(before + 1);
});

async function boxesOverlap(left: Locator, right: Locator): Promise<boolean> {
  const [a, b] = await Promise.all([boxOf(left), boxOf(right)]);
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test("keeps the notification clear of the bulk bar while scrolling (BDD-TM-045)", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 380 });
  await gotoIdeas(page);
  const prefix = `scroll notify ${Date.now()}`;
  const firstTitle = `${prefix} one`;
  const secondTitle = `${prefix} two`;
  await createNote(page, firstTitle);
  await createNote(page, secondTitle);
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  const first = page.locator(".idea-card").filter({ hasText: firstTitle });
  const second = page.locator(".idea-card").filter({ hasText: secondTitle });
  await second.hover();
  await second.locator("[data-idea-select]").check();
  await first.hover();
  await first.locator("[data-idea-card-more] summary").click();
  await first.locator("[data-idea-card-trash]").click();
  const snackbar = page.locator("[data-idea-snackbar]");
  const bar = page.locator("[data-idea-bulk-bar]");
  await expect(snackbar).toBeVisible();
  await expect(bar).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, 110));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  await expect.poll(async () => boxesOverlap(snackbar, bar)).toBe(false);
});
