import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Page } from "@playwright/test";

async function gotoIdeas(page: Page): Promise<void> {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
}

async function createNote(page: Page, title: string, body: string): Promise<string> {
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

test("supports /, n, Esc shortcuts and traps focus in the detail dialog (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  await page.locator(".page-title").click();
  await page.keyboard.press("n");
  const composer = page.locator("[data-idea-composer]");
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.getByLabel("メモのタイトル")).toBeFocused();

  await page.locator(".page-title").click();
  await page.keyboard.press("/");
  await expect(page.getByLabel("メモを検索")).toBeFocused();

  const title = `keys ${Date.now()}`;
  await createNote(page, title, "body");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });
  const bodyField = card.locator("[data-idea-inline-body]");
  await bodyField.click();
  await page.keyboard.type("!");
  await page.keyboard.press("Escape");
  expect(await bodyField.evaluate((element) => document.activeElement === element)).toBe(false);

  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-detail-open]").click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  const titleInput = page.locator("[data-idea-detail-title]");
  await expect(titleInput).toBeFocused();
  const close = dialog.locator("[data-idea-detail-close]");
  await close.focus();
  await page.keyboard.press("Tab");
  await expect(titleInput).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("filters by pinned and unpinned from the sidebar (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const prefix = `pinned filter ${Date.now()}`;
  const pinnedId = await createNote(page, `${prefix} pinned`, "p");
  await createNote(page, `${prefix} plain`, "u");
  const status = await page.evaluate(async (id) => {
    const response = await fetch(`/api/ideas/notes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ pinned: true }),
    });
    return response.status;
  }, pinnedId);
  expect(status).toBe(200);

  await page.goto(`/ideas?filter=pinned&q=${encodeURIComponent(prefix)}`);
  await expect(page.locator(".idea-card")).toHaveCount(1);
  await expect(page.locator(".idea-card")).toContainText(`${prefix} pinned`);
  await page.goto(`/ideas?filter=unpinned&q=${encodeURIComponent(prefix)}`);
  await expect(page.locator(".idea-card")).toHaveCount(1);
  await expect(page.locator(".idea-card")).toContainText(`${prefix} plain`);
});

test("scrolls filter chips horizontally and opens the sidebar as a drawer on mobile (BDD-TM-050)", async ({ page }) => {
  await gotoIdeas(page);
  await page.setViewportSize({ width: 390, height: 844 });

  const sidebar = page.locator("[data-idea-sidebar]");
  await expect.poll(async () => (await sidebar.boundingBox())?.x ?? 0).toBeLessThan(0);
  await page.locator("[data-idea-sidebar-toggle]").click();
  await expect(page.locator("[data-idea-page]")).toHaveClass(/is-sidebar-open/);
  await expect.poll(async () => (await sidebar.boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  await expect(page.locator("[data-idea-sidebar-backdrop]")).toBeVisible();
  await page.locator("[data-idea-sidebar-close]").click();
  await expect(page.locator("[data-idea-sidebar-backdrop]")).toBeHidden();

  const chips = page.locator("[data-idea-chips]");
  const overflow = await chips.evaluate((element) => ({
    clientWidth: element.clientWidth,
    scrollWidth: element.scrollWidth,
    overflowX: getComputedStyle(element).overflowX,
  }));
  expect(overflow.overflowX).toBe("auto");
  expect(overflow.scrollWidth).toBeGreaterThan(overflow.clientWidth);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});
