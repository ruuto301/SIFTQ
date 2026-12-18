import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";
import type { Page } from "@playwright/test";

async function openDetail(page: Page, title: string) {
  const card = page.locator(".idea-card").filter({ hasText: title });
  await card.locator(".idea-card__title").click();
  await expect(page.locator("[data-idea-detail-dialog]")).toBeVisible();
}

test("creates, pins, searches, and deletes an Ideas note without reloading the page", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator(".topbar [data-idea-search]")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ideas", exact: true })).toHaveCount(0);

  const title = `Ideas e2e ${Date.now()}`;
  await page.locator("[data-idea-composer-trigger]").click();
  await page.locator("[data-idea-composer]").getByLabel("メモのタイトル").fill(title);
  await page.locator("[data-idea-composer]").getByLabel("メモの本文").fill("e2e body");
  await page.locator("[data-idea-composer-palette]").click();
  await page.locator('[data-idea-composer-color="blue"]').click();
  await page.locator("[data-idea-composer-close]").click();

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(card).toHaveAttribute("data-idea-color", "blue");
  await expect(card.locator(".idea-card__body")).toHaveText("e2e body");

  await card.hover();
  await card.locator("[data-idea-pin]").click();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveAttribute("data-idea-pinned", "true");

  await page.getByLabel("メモを検索").fill(title);
  await expect(page).toHaveURL(/[?&]q=/);
  await expect(page.locator(".idea-card")).toHaveCount(1);
  await expect(page.locator(".idea-card").filter({ hasText: title })).toBeVisible();

  await page.goto("/ideas");
  await openDetail(page, title);
  await page.locator(".idea-detail__more summary").click();
  await page.locator("[data-idea-detail-delete]").click();
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);
  await expect(page.locator("[data-idea-snackbar]")).toBeVisible();
});

test("uses the real note colors in the palette and shows the hover action bar (BDD-TM-054)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");

  const pairs = ["default", "red", "orange", "yellow", "green", "blue", "purple"];
  const cardColors = await page.evaluate((colors) => {
    const measure = (selector: string) => {
      const target = document.querySelector(selector);
      if (target === null) throw new Error("missing element: " + selector);
      const probe = document.createElement("div");
      probe.style.background = getComputedStyle(target).background;
      document.body.appendChild(probe);
      const value = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return value;
    };
    const card = document.createElement("article");
    card.className = "idea-card";
    document.body.appendChild(card);
    const result: Record<string, string> = {};
    for (const color of colors) {
      card.className = "idea-card idea-card--" + color;
      result[color] = measure(".idea-card--" + color);
    }
    card.remove();
    return result;
  }, pairs);

  const swatches = await page.evaluate((colors) => {
    const holder = document.createElement("div");
    holder.className = "idea-detail__swatches";
    document.body.appendChild(holder);
    const result: Record<string, string> = {};
    for (const color of colors) {
      const button = document.createElement("button");
      button.className = "idea-swatch idea-swatch--" + color;
      holder.appendChild(button);
      result[color] = getComputedStyle(button).backgroundColor;
    }
    holder.remove();
    return result;
  }, pairs);

  expect(swatches).toEqual(cardColors);

  await page.locator("[data-idea-composer-trigger]").click();
  const title = `Ideas actions ${Date.now()}`;
  await page.locator("[data-idea-composer]").getByLabel("メモのタイトル").fill(title);
  await page.locator("[data-idea-composer-close]").click();

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(card.locator("[data-idea-pin]")).toHaveCount(1);
  await expect(card.locator("[data-idea-palette]")).toHaveCount(1);
  await expect(card.locator("[data-idea-card-more]")).toHaveCount(1);
  await expect(card.locator("[data-idea-card-more] [data-idea-card-trash]")).toHaveCount(1);
  await expect(card.locator(".idea-card__actions")).toBeHidden();

  await card.hover();
  await expect(card.locator(".idea-card__actions")).toBeVisible();
  await card.locator("[data-idea-palette]").click();
  await card.locator('[data-idea-card-color="red"]').click();
  await expect(card).toHaveAttribute("data-idea-color", "red");
});

test("keeps the detail bar minimal and previews a saved link on the card (BDD-TM-054)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");

  const title = `Ideas preview ${Date.now()}`;
  await page.route("**/api/ideas/notes/*/preview", async (route) => {
    const url = new URL(route.request().url());
    const parts = url.pathname.split("/");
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
  await page.locator("[data-idea-composer]").getByLabel("メモのタイトル").fill(title);
  await page.locator("[data-idea-composer]").getByLabel("メモの本文").fill("https://example.com/article");
  await page.locator("[data-idea-composer-close]").click();

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card.locator("[data-idea-preview]")).toContainText("Example post");
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();

  await openDetail(page, title);
  const bar = page.locator(".idea-detail__bar");
  await expect(bar.locator("[data-idea-detail-close]")).toBeVisible();
  await expect(bar.locator("[data-idea-detail-palette]")).toBeVisible();
  await expect(bar.locator("[data-idea-detail-archive]")).toHaveCount(0);
  await bar.locator("summary").click();
  await expect(bar.locator("[data-idea-detail-trash]")).toBeVisible();
  await expect(bar.locator("[data-idea-detail-delete]")).toBeVisible();
});
