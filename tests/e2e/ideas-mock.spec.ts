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

  // Keep's single "take a note" card opens the composer and focuses the title.
  await page.locator("[data-idea-composer-trigger]").click();
  await expect(page.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(page.locator("[data-idea-composer]").getByLabel("メモのタイトル")).toBeFocused();
  await expect(page.locator("[data-idea-composer]").getByPlaceholder("タイトル")).toBeVisible();
  const editor = page.locator("[data-idea-composer] [data-idea-body-editor]");
  await expect(editor).toBeVisible();
  await expect(editor).toHaveAttribute("data-placeholder", "メモを取る...");
  await expect(page.locator("[data-idea-composer-toolbar]")).toBeVisible();
  await expect(page.locator("[data-idea-composer-image-add]")).toBeVisible();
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
  await page.goto("/ideas?q=zzz");

  await page.locator("[data-idea-search-clear]").click();
  await expect(page).not.toHaveURL(/[?&]q=/);
  await expect(page.locator("[data-idea-search-input]")).toHaveAttribute(
    "placeholder",
    "メモを検索（タイトル / 本文）",
  );
});

test("supports bulk selection and a full-width search (BDD-TM-045)", async ({ page }) => {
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

  // The search pill takes the toolbar width, so the box is much wider than its old 200px.
  const searchBox = await page.locator("[data-idea-search-input]").boundingBox();
  const toolbar = await page.locator(".idea-toolbar").boundingBox();
  if (searchBox === null || toolbar === null) throw new Error("the toolbar is missing");
  expect(searchBox.width).toBeGreaterThan(toolbar.width * 0.5);

  await firstCard.locator("[data-idea-select]").check();
  await expect(page.locator("[data-idea-search]")).toBeHidden();
  await expect(page.locator("[data-idea-bulk-bar]")).toBeVisible();
  await expect(page.locator(".idea-toolbar [data-idea-bulk-bar]")).toHaveCount(1);
  await page.locator("[data-idea-bulk-clear]").click();
  await expect(page.locator("[data-idea-bulk-bar]")).toBeHidden();
  await expect(page.locator("[data-idea-search]")).toBeVisible();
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

  const pageBox = await page.locator(".page--idea").boundingBox();
  if (pageBox === null) throw new Error("the page is missing");
  expect(pageBox.width).toBeLessThanOrEqual(1400);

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
