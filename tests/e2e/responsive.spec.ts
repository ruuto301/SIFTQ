import { expect, test } from "./fixtures";
import { createTask } from "./task-helpers";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/ideas");
  await expect(page).toHaveURL(/\/ideas$/);
}

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

async function createIdeasLayoutNote(page: import("@playwright/test").Page) {
  await page.evaluate(async (title) => {
    const response = await fetch("/api/ideas/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ title, body: "レイアウト確認" }),
    });
    if (!response.ok) throw new Error(`create note failed: ${response.status}`);
  }, `layout ${Date.now()}`);
}

async function boxOf(page: import("@playwright/test").Page, selector: string) {
  const bounds = await page.locator(selector).boundingBox();
  if (bounds === null) throw new Error(`missing element: ${selector}`);
  return bounds;
}

async function gotoIdeasAt(page: import("@playwright/test").Page, width: number) {
  await page.setViewportSize({ width, height: 960 });
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
}

function expectSameHorizontalEdges(
  left: { x: number; width: number },
  right: { x: number; width: number },
) {
  expect(Math.abs(left.x - right.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(left.x + left.width - (right.x + right.width))).toBeLessThanOrEqual(1);
}

function rectsOverlap(
  left: { x: number; y: number; width: number; height: number },
  right: { x: number; y: number; width: number; height: number },
) {
  return left.x < right.x + right.width && left.x + left.width > right.x
    && left.y < right.y + right.height && left.y + left.height > right.y;
}

test("keeps the task list and task forms usable at the responsive widths", async ({ page }) => {
  await signIn(page);

  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/tasks");
    await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
    await expectNoHorizontalOverflow(page);

    await page.goto("/tasks/new");
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    expect(await page.locator(".detail-grid").evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
    )).toBe(1);
    await page.locator('details[data-popover-close="status"] > summary').click();
    const popover = page.locator('[aria-label="Apply status to this task"]');
    await expect(popover).toBeVisible();
    const box = await popover.boundingBox();
    if (box === null) throw new Error("Status popover bounds are missing");
    expect(box.x + box.width).toBeLessThanOrEqual(width);
  }

  for (const width of [640, 768, 1024, 1280]) {
    await page.setViewportSize({ width, height: 960 });
    await page.goto("/tasks/new");
    await expect(page.getByRole("heading", { name: "New task" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
    const columns = await page.locator(".detail-grid").evaluate((element) =>
      getComputedStyle(element).gridTemplateColumns.trim().split(/\s+/).length,
    );
    expect(columns).toBe(width >= 768 ? 2 : 1);
  }
});

test("keeps every screen free of horizontal scrolling across the breakpoints (Issue #804)", async ({ page, context }) => {
  await signIn(page);

  // A task detail needs a real id; create one so `/tasks/<id>` is covered too.
  await page.goto("/tasks");
  const title = `responsive detail ${Date.now()}`;
  await createTask(page, title);
  const detailPath = await page
    .locator("[data-task-row]", { hasText: title })
    .locator(".task-row-link")
    .getAttribute("href");
  if (detailPath === null) throw new Error("The task detail path is missing");

  const paths = ["/ideas", "/tasks", "/tasks/new", detailPath, "/ds", "/connections"];
  for (const width of [320, 360, 390, 412, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    for (const path of paths) {
      await page.goto(path);
      await expectNoHorizontalOverflow(page);
    }
  }

  // `/login` renders outside the session, so check it in a signed-out context.
  await context.clearCookies();
  for (const width of [320, 360, 390, 412, 768, 960, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/login");
    await expect(page.getByRole("link", { name: "Sign in with GitHub" })).toBeVisible();
    await expectNoHorizontalOverflow(page);
  }
});

test("lays out the Ideas search, sidebar, and content column like Keep on desktop (Issue #843)", async ({ page }) => {
  await signIn(page);
  await createIdeasLayoutNote(page);
  await gotoIdeasAt(page, 1440);
  await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
  await expect(page.locator(".idea-main [data-idea-search]")).toHaveCount(0);
  await expect(page.locator(".topbar [data-idea-sidebar-toggle]")).toBeHidden();
  await expect(page.getByRole("heading", { name: "Ideas", exact: true })).toHaveCount(0);

  const viewport = page.viewportSize();
  if (viewport === null) throw new Error("the viewport is missing");
  const topbar = await boxOf(page, ".topbar");
  const search = await boxOf(page, "[data-idea-search]");
  const nav = await boxOf(page, ".nav");
  const sidebar = await boxOf(page, "[data-idea-sidebar]");
  const content = await boxOf(page, ".idea-content");
  const composer = await boxOf(page, "[data-idea-composer]");
  const grid = await boxOf(page, "[data-idea-grid]");
  expect(search.x).toBeGreaterThanOrEqual(topbar.x);
  expect(search.y).toBeGreaterThanOrEqual(topbar.y);
  expect(search.y + search.height).toBeLessThanOrEqual(topbar.y + topbar.height + 1);
  expect(search.x).toBeGreaterThan(nav.x + nav.width);
  const head = await boxOf(page, ".idea-sidebar__head");
  const filters = await boxOf(page, ".idea-filters");
  expect(sidebar.x).toBeLessThanOrEqual(1);
  expect(sidebar.y).toBeGreaterThanOrEqual(topbar.y + topbar.height - 1);
  expect(Math.abs(sidebar.width - 280)).toBeLessThanOrEqual(1);
  expect(head.height).toBeLessThan(60);
  expect(filters.y).toBeLessThan(sidebar.y + 120);
  expect(filters.height).toBeLessThan(240);
  expect(content.width).toBeGreaterThan(1120);
  const mainLeft = sidebar.x + sidebar.width;
  expect(content.x).toBeGreaterThanOrEqual(mainLeft);
  expect(Math.abs((content.x - mainLeft) - (viewport.width - (content.x + content.width)))).toBeLessThanOrEqual(2);
  expect(Math.abs(composer.width - 600)).toBeLessThanOrEqual(1);
  expect(Math.abs(composer.x + composer.width / 2 - (grid.x + grid.width / 2))).toBeLessThanOrEqual(1);
});

test("keeps the Ideas layout full width with a topbar drawer on mobile (Issue #843)", async ({ page }) => {
  await signIn(page);
  await createIdeasLayoutNote(page);
  await gotoIdeasAt(page, 390);
  await expect(page.locator(".topbar [data-idea-search]")).toBeVisible();
  await expect(page.locator(".topbar [data-idea-sidebar-toggle]")).toBeVisible();
  const topbar = await boxOf(page, ".topbar");
  const search = await boxOf(page, "[data-idea-search]");
  const sidebar = await boxOf(page, "[data-idea-sidebar]");
  const composer = await boxOf(page, "[data-idea-composer]");
  const grid = await boxOf(page, "[data-idea-grid]");
  const input = await boxOf(page, "[data-idea-search-input]");
  expect(search.x).toBeGreaterThanOrEqual(topbar.x);
  expect(search.y).toBeGreaterThanOrEqual(topbar.y);
  expect(search.y + search.height).toBeLessThanOrEqual(topbar.y + topbar.height + 1);
  expect(input.width).toBeGreaterThan(150);
  expect(sidebar.x).toBeLessThan(0);
  expect(composer.x).toBeGreaterThanOrEqual(15);
  expect(composer.x).toBeLessThanOrEqual(17);
  expect(390 - (composer.x + composer.width)).toBeGreaterThanOrEqual(15);
  expect(390 - (composer.x + composer.width)).toBeLessThanOrEqual(17);
  expectSameHorizontalEdges(composer, grid);

  await page.locator("[data-idea-sidebar-toggle]").click();
  await expect(page.locator("[data-idea-page]")).toHaveClass(/is-sidebar-open/);
  await expect.poll(async () => (await page.locator("[data-idea-sidebar]").boundingBox())?.x ?? -1).toBeGreaterThanOrEqual(0);
  await expect(page.locator("[data-idea-sidebar-backdrop]")).toBeVisible();
  await page.locator("[data-idea-sidebar-close]").click();
  await expect(page.locator("[data-idea-sidebar-backdrop]")).toBeHidden();
  await expect.poll(async () => (await page.locator("[data-idea-sidebar]").boundingBox())?.x ?? 0).toBeLessThan(0);

  await page.setViewportSize({ width: 768, height: 960 });
  const tabletComposer = await boxOf(page, "[data-idea-composer]");
  const tabletGrid = await boxOf(page, "[data-idea-grid]");
  expect(tabletComposer.width).toBeGreaterThan(600);
  expectSameHorizontalEdges(tabletComposer, tabletGrid);
});

test("switches the Ideas layout at 60rem and omits its search on Tasks and DS (Issue #843)", async ({ page }) => {
  await signIn(page);
  await createIdeasLayoutNote(page);
  for (const width of [959, 960]) {
    await gotoIdeasAt(page, width);
    await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
    const sidebar = await boxOf(page, "[data-idea-sidebar]");
    const content = await boxOf(page, ".idea-content");
    if (width < 960) {
      await expect(page.locator("[data-idea-sidebar-toggle]")).toBeVisible();
      expect(sidebar.x).toBeLessThan(0);
      expect(content.x).toBe(0);
      expect(content.width).toBe(width);
    } else {
      await expect(page.locator("[data-idea-sidebar-toggle]")).toBeHidden();
      expect(sidebar.x).toBe(0);
      expect(content.x).toBeGreaterThanOrEqual(sidebar.width);
      expect(Math.abs(content.x + content.width - width)).toBeLessThanOrEqual(2);
    }
    await expectNoHorizontalOverflow(page);
  }

  for (const width of [320, 390, 640, 959, 960, 1440]) {
    await gotoIdeasAt(page, width);
    await expect(page.locator(".topbar [data-idea-search]")).toHaveCount(1);
    await expectNoHorizontalOverflow(page);
  }

  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/tasks");
  await expect(page.locator("[data-idea-search]")).toHaveCount(0);
  await page.goto("/ds");
  await expect(page.locator("[data-idea-search]")).toHaveCount(0);
});

test("keeps the Ideas topbar usable at the 40rem and 60rem breakpoints (Issue #843)", async ({ page }) => {
  await signIn(page);
  await createIdeasLayoutNote(page);
  for (const width of [640, 768, 959, 960, 1024]) {
    await gotoIdeasAt(page, width);
    const input = await boxOf(page, "[data-idea-search-input]");
    const brand = await boxOf(page, ".brand");
    const nav = await boxOf(page, ".nav");
    expect(input.width).toBeGreaterThan(140);
    expect(brand.height).toBeLessThan(45);
    expect(nav.height).toBeLessThan(52);
    await expectNoHorizontalOverflow(page);
  }

  for (const width of [640, 768, 960, 1024]) {
    await gotoIdeasAt(page, width);
    const card = page.locator(".idea-card").first();
    await card.hover();
    await card.locator("[data-idea-select]").check();
    const bar = page.locator("[data-idea-bulk-bar]");
    await expect(bar).toBeVisible();
    await expect(page.locator(".topbar [data-idea-search]")).toBeHidden();
    const barBox = await boxOf(page, "[data-idea-bulk-bar]");
    const navBox = await boxOf(page, ".nav");
    expect(barBox.x).toBeGreaterThanOrEqual(0);
    expect(barBox.x + barBox.width).toBeLessThanOrEqual(width + 1);
    expect(barBox.y + barBox.height).toBeLessThanOrEqual(960);
    expect(await bar.evaluate((element) => element.scrollWidth <= element.clientWidth + 1)).toBe(true);
    expect(rectsOverlap(barBox, navBox)).toBe(false);
    await expectNoHorizontalOverflow(page);
    await bar.locator("[data-idea-bulk-clear]").click();
    await expect(bar).toBeHidden();
  }
});

test("keeps the DS memo editor usable inside the viewport on narrow screens (Issue #804)", async ({ page }) => {
  for (const width of [320, 360, 390, 412]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto("/ds");
    await expect(page.locator(".ds-board")).toBeVisible();
    await expect(page.locator("#ds-memo-save")).toBeVisible();
    await expectNoHorizontalOverflow(page);

    const viewport = page.viewportSize();
    if (viewport === null) throw new Error("The viewport is missing");
    expect(await page.locator(".ds").evaluate((element) => element.getBoundingClientRect().height))
      .toBeLessThanOrEqual(viewport.height);
  }

  // 390px (Issue AC): the page itself stays about one viewport tall and defaults to edit tab.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/ds");
  await expect(page.getByRole("tab", { name: "編集のみ" })).toHaveAttribute("aria-selected", "true");
  await expect(page.locator("#ds-mode-tab-split")).toBeHidden();
  await expect(page.locator("#ds-editor-mount .cm-content")).toBeVisible();
  await expect(page.locator("#ds-editor-mount .cm-content")).toBeFocused();
  await expect(page.locator("[data-description-preview]")).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollHeight))
    .toBeLessThanOrEqual(844 + 24);
  await expectNoHorizontalOverflow(page);
});
