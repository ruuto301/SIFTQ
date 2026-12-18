import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";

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

test("caps the content width and uses masonry columns (BDD-TM-050)", async ({ page }) => {
  await signIn(page);
  const prefix = `masonry ${Date.now()}`;
  await page.evaluate(async (name) => {
    for (let index = 0; index < 8; index += 1) {
      await fetch("/api/ideas/notes", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ title: `${name} ${index}`, body: `本文 ${index}` }),
      });
    }
  }, prefix);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/ideas?q=${encodeURIComponent(prefix)}`);

  const contentBox = await page.locator(".idea-content").boundingBox();
  if (contentBox === null) throw new Error("the content column is missing");
  expect(contentBox.width).toBeLessThanOrEqual(1120);
  const pageBox = await page.locator(".page--idea").boundingBox();
  if (pageBox === null) throw new Error("the page is missing");
  expect(pageBox.width).toBeGreaterThan(1400);

  const columnsAt = async (width: number) => {
    await page.setViewportSize({ width, height: 1080 });
    await expect
      .poll(() =>
        page.locator(".idea-grid").evaluate((el) => {
          const lefts = new Set(
            Array.from(el.querySelectorAll(".idea-card")).map((card) => Math.round(card.getBoundingClientRect().left)),
          );
          return lefts.size;
        }),
      )
      .toBe(width >= 1920 ? 4 : 3);
  };
  await columnsAt(1920);
  await columnsAt(1024);
});
