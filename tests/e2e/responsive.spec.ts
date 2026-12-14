import { expect, installHtmxRoute, test } from "./fixtures";
import { createTask } from "./task-helpers";

async function signIn(page: import("@playwright/test").Page) {
  await page.goto("/ideas");
  await expect(page).toHaveURL(/\/ideas$/);
}

async function expectNoHorizontalOverflow(page: import("@playwright/test").Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
}

test("keeps the task list and task forms usable at the responsive widths", async ({ page }) => {
  await installHtmxRoute(page);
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
