import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Page } from "@playwright/test";

test("hides the removed filter panel and keeps the new memo button and agreed wording (BDD-TM-037)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");

  for (const selector of [
    "[data-idea-chips]",
    "[data-idea-color-filter]",
    "[data-idea-date-form]",
    "[data-idea-sort-field]",
    "[data-idea-saved-searches]",
  ]) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await expect(page.getByText("保存した検索")).toHaveCount(0);

  await expect(page.locator("[data-idea-search-input]")).toHaveAttribute(
    "placeholder",
    "メモを検索（タイトル / 本文）",
  );

  // Keep's collapsed composer opens on click and focuses the title.
  const composer = page.locator("[data-idea-composer]");
  await expect(composer.locator("[data-idea-composer-trigger]")).toHaveText("メモを入力...");
  await expect(composer.locator("[data-idea-composer-image-add]").first()).toBeVisible();
  await composer.locator("[data-idea-composer-trigger]").click();
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.getByLabel("メモのタイトル")).toBeFocused();
  await expect(composer.getByLabel("メモのタイトル")).toHaveAttribute("placeholder", "タイトル");
  await expect(composer.locator("[data-idea-body-editor]")).toHaveAttribute("data-placeholder", "メモを入力...");
  await expect(composer.locator("[data-idea-composer-pin]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-palette-menu]")).toBeHidden();
  await expect(composer.locator("[data-idea-composer-save]")).toHaveCount(0);
  await expect(composer.locator("[data-idea-composer-cancel]")).toHaveCount(0);
  await expect(composer.locator("[data-idea-composer-close]")).toHaveText("閉じる");
  await expect(composer.locator("[data-idea-composer-more] summary")).toHaveText("⋯");
});

test("keeps the removed filter state out of localStorage (BDD-TM-037)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas?color=red&sort=created:asc&dateKind=created&from=2000-01-01");

  await expect(page.locator("[data-idea-color-filter]")).toHaveCount(0);
  await expect(page.locator("[data-idea-chips]")).toHaveCount(0);
  const keys = await page.evaluate(() => Object.keys(window.localStorage));
  expect(keys).not.toContain("idea-sort:v1");
  expect(keys).not.toContain("idea-saved-searches:v1");
});

test("clears the search from the × control (BDD-TM-037)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas?filter=pinned&q=zzz");
  const search = page.locator(".topbar [data-idea-search]");
  const input = search.locator("[data-idea-search-input]");
  const clear = search.locator("[data-idea-search-clear]");

  await expect(clear).toHaveCount(1);
  await clear.click();
  await expect(page).not.toHaveURL(/[?&]q=/);
  await expect(page).toHaveURL(/filter=pinned/);
  await expect(clear).toHaveCount(0);
  await expect(input).toHaveAttribute("placeholder", "メモを検索（タイトル / 本文）");

  await input.fill("instant query");
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBe("instant query");
  await expect(clear).toHaveCount(1);
  await clear.click();
  await expect.poll(() => new URL(page.url()).searchParams.get("q")).toBeNull();
  await expect(clear).toHaveCount(0);
});

test("supports bulk selection with the search in the topbar (BDD-TM-045)", async ({ page }) => {
  await signIn(page);
  await page.evaluate(async () => {
    await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: `bulk control ${Date.now()}`, body: "本文" }),
    });
  });
  await page.goto("/ideas");

  const firstCard = page.locator(".idea-card").first();
  await firstCard.hover();
  await expect(firstCard.locator("[data-idea-select]")).toBeVisible();
  await expect(page.locator("[data-idea-bulk-bar]")).toBeHidden();

  await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
  await expect(page.locator(".idea-main [data-idea-search]")).toHaveCount(0);
  const search = await page.locator(".topbar [data-idea-search-input]").boundingBox();
  const topbar = await page.locator(".topbar").boundingBox();
  if (search === null || topbar === null) throw new Error("the topbar search is missing");
  expect(search.width).toBeGreaterThan(150);
  expect(search.x).toBeGreaterThanOrEqual(topbar.x);
  expect(search.y).toBeGreaterThanOrEqual(topbar.y);
  expect(search.y + search.height).toBeLessThanOrEqual(topbar.y + topbar.height);
});

test("has no label controls (BDD-TM-047)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");

  for (const selector of [
    "[data-idea-label-manager]",
    "[data-idea-card-label]",
    "[data-idea-composer-labels]",
    "[data-idea-label-create-input]",
  ]) {
    await expect(page.locator(selector)).toHaveCount(0);
  }
  await expect(page.getByText("新しいラベル")).toHaveCount(0);
});

type GridMetrics = {
  readonly columns: number;
  readonly minWidth: number;
  readonly maxWidth: number;
  readonly leftGap: number;
  readonly rightGap: number;
  readonly gridWidth: number;
};

async function gridMetrics(page: Page): Promise<GridMetrics> {
  return page.locator(".idea-grid").evaluate((element) => {
    const grid = element.getBoundingClientRect();
    const cards = Array.from(element.querySelectorAll(".idea-card")).map((card) => card.getBoundingClientRect());
    const lefts = new Set(cards.map((card) => Math.round(card.left)));
    const widths = cards.map((card) => card.width);
    return {
      columns: lefts.size,
      minWidth: Math.min(...widths),
      maxWidth: Math.max(...widths),
      leftGap: Math.min(...cards.map((card) => card.left)) - grid.left,
      rightGap: grid.right - Math.max(...cards.map((card) => card.right)),
      gridWidth: grid.width,
    };
  });
}

async function createMasonryNotes(page: Page, prefix: string): Promise<void> {
  await page.evaluate(async (name) => {
    for (let index = 0; index < 9; index += 1) {
      await fetch("/api/ideas/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: `${name} ${index}`, body: `本文 ${index}` }),
      });
    }
  }, prefix);
}

test("uses full-width content, a centered composer, and 240px masonry columns (BDD-TM-050)", async ({ page }) => {
  await signIn(page);
  const prefix = `masonry ${Date.now()}`;
  await createMasonryNotes(page, prefix);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");

  const contentBox = await page.locator(".idea-content").boundingBox();
  if (contentBox === null) throw new Error("the content column is missing");
  expect(contentBox.width).toBeGreaterThan(1400);
  const composerBox = await page.locator("[data-idea-composer]").boundingBox();
  const gridBox = await page.locator("[data-idea-grid]").boundingBox();
  if (composerBox === null || gridBox === null) throw new Error("the composer or grid is missing");
  expect(Math.abs(composerBox.width - 600)).toBeLessThanOrEqual(1);
  expect(Math.abs(composerBox.x + composerBox.width / 2 - (gridBox.x + gridBox.width / 2))).toBeLessThanOrEqual(1);

  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(6);
  const desktop = await gridMetrics(page);
  expect(Math.abs(desktop.minWidth - 240)).toBeLessThanOrEqual(1);
  expect(Math.abs(desktop.maxWidth - 240)).toBeLessThanOrEqual(1);
  expect(Math.abs(desktop.leftGap - desktop.rightGap)).toBeLessThanOrEqual(2);
  expect(Math.abs(desktop.gridWidth - desktop.leftGap - desktop.rightGap - 1520)).toBeLessThanOrEqual(2);

  await page.setViewportSize({ width: 1024, height: 1080 });
  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(3);
  await page.setViewportSize({ width: 1009, height: 1080 });
  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(3);
  await page.setViewportSize({ width: 390, height: 1080 });
  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(1);
  const mobile = await gridMetrics(page);
  expect(mobile.minWidth).toBeGreaterThanOrEqual(mobile.gridWidth - 1);
  expect(mobile.leftGap).toBeLessThanOrEqual(1);
  expect(mobile.rightGap).toBeLessThanOrEqual(1);
});

test("widens the sidebar and margins to 4 columns at 1440px and 8 at 2560px (BDD-TM-050)", async ({ page }) => {
  await signIn(page);
  const prefix = `wide masonry ${Date.now()}`;
  await createMasonryNotes(page, prefix);
  await page.setViewportSize({ width: 1440, height: 1080 });
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");

  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(4);
  const laptop = await gridMetrics(page);
  expect(Math.abs(laptop.gridWidth - 1064)).toBeLessThanOrEqual(2);
  expect(Math.abs(laptop.gridWidth - laptop.leftGap - laptop.rightGap - 1008)).toBeLessThanOrEqual(2);

  await page.setViewportSize({ width: 2560, height: 1080 });
  await expect.poll(async () => (await gridMetrics(page)).columns).toBe(8);
  const wide = await gridMetrics(page);
  expect(Math.abs(wide.minWidth - 240)).toBeLessThanOrEqual(1);
  expect(Math.abs(wide.maxWidth - 240)).toBeLessThanOrEqual(1);
  expect(Math.abs(wide.gridWidth - 2184)).toBeLessThanOrEqual(2);
  expect(Math.abs(wide.gridWidth - wide.leftGap - wide.rightGap - 2032)).toBeLessThanOrEqual(2);
  expect(Math.abs(wide.leftGap - wide.rightGap)).toBeLessThanOrEqual(2);
  const wideSidebar = await page.locator("[data-idea-sidebar]").boundingBox();
  const wideGrid = await page.locator("[data-idea-grid]").boundingBox();
  if (wideSidebar === null || wideGrid === null) throw new Error("the sidebar or grid is missing");
  expect(Math.abs(wideSidebar.width - 280)).toBeLessThanOrEqual(1);
  const leftMargin = wideGrid.x + wide.leftGap - (wideSidebar.x + wideSidebar.width);
  const rightMargin = 2560 - (wideGrid.x + wideGrid.width - wide.rightGap);
  expect(Math.abs(leftMargin - 124)).toBeLessThanOrEqual(2);
  expect(Math.abs(rightMargin - 124)).toBeLessThanOrEqual(2);
});

test("removes the global focus outline from the detail title (Issue #851)", async ({ page }) => {
  await signIn(page);
  const title = `detail focus ${Date.now()}`;
  await page.evaluate(async (value) => {
    await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title: value, body: "本文" }),
    });
  }, title);
  await page.goto("/ideas");

  const card = page.locator(".idea-card").filter({ hasText: title });
  await card.locator(".idea-card__title").click();
  const input = page.locator(".idea-detail__title");
  await expect(input).toBeVisible();
  await expect(input).toBeFocused();

  const styles = await input.evaluate((element) => {
    const computed = window.getComputedStyle(element);
    return { outlineStyle: computed.outlineStyle, outlineWidth: computed.outlineWidth };
  });
  expect(styles.outlineStyle).toBe("none");
  expect(styles.outlineWidth).toBe("0px");
});

test("places the desktop search after DS and caps its width at 720px (Issue #849)", async ({ page }) => {
  await signIn(page);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");

  const nav = await page.locator(".nav").boundingBox();
  const ds = await page.locator('.nav a[href="/ds"]').boundingBox();
  const search = await page.locator(".topbar [data-idea-search]").boundingBox();
  const searchContainer = await page.locator("[data-idea-topbar]").boundingBox();
  const actions = await page.locator(".topbar-actions").boundingBox();
  if (nav === null || ds === null || search === null || searchContainer === null || actions === null) {
    throw new Error("the topbar layout is missing");
  }
  expect(search.x).toBeGreaterThan(ds.x + ds.width);
  expect(search.x).toBeGreaterThan(nav.x + nav.width - 1);
  expect(search.x + search.width).toBeLessThanOrEqual(actions.x);
  expect(Math.abs(searchContainer.width - 720)).toBeLessThanOrEqual(1);
  expect(search.width).toBeGreaterThan(150);
});
