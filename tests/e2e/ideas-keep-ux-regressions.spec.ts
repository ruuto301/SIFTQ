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

test("keeps detail editing and the open composer after an instant search swap (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `swap detail ${Date.now()}`;
  await createNote(page, title, "元の本文");
  await page.goto("/ideas");

  await page.locator("[data-idea-composer-trigger]").click();
  await expect(page.locator("[data-idea-composer-editor]")).toBeVisible();
  await page.locator("[data-idea-search-input]").fill(title);
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(page.locator(".idea-card")).toHaveCount(1);
  await expect(card).toHaveCount(1);
  await expect(page.locator("[data-idea-composer-editor]")).toBeVisible();

  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-detail-open]").click();
  const dialog = page.locator("[data-idea-detail-dialog]");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("メモの本文").fill("検索後の更新本文");
  await expect(card).toHaveAttribute("data-idea-body", "検索後の更新本文");
  await dialog.getByRole("button", { name: "閉じる" }).click();
  await page.reload();
  await expect(page.locator(".idea-card").filter({ hasText: title }).locator(".idea-card__body")).toHaveText("検索後の更新本文");
});

test("preserves inline image tokens and edited URL text when saving a card body (BDD-TM-044)", async ({ page }) => {
  await gotoIdeas(page);
  const imageTitle = `inline image ${Date.now()}`;
  const imageBody = "A![](/api/attachments/att1)B";
  await createNote(page, imageTitle, imageBody);
  await page.goto(`/ideas?q=${encodeURIComponent(imageTitle)}`);
  const imageCard = page.locator(".idea-card").filter({ hasText: imageTitle });
  const imageBodyField = imageCard.locator("[data-idea-inline-body]");
  await imageBodyField.click();
  await page.keyboard.press("End");
  await page.keyboard.type("C");
  await expect(imageCard).toHaveAttribute("data-idea-body", /!\[\]\(\/api\/attachments\/att1\)B$/);
  await expect(imageCard.locator("img.idea-card__image")).toHaveAttribute("src", "/api/attachments/att1");

  const urlTitle = `inline url ${Date.now()}`;
  await createNote(page, urlTitle, "https://example.com/a");
  await page.goto(`/ideas?q=${encodeURIComponent(urlTitle)}`);
  const urlCard = page.locator(".idea-card").filter({ hasText: urlTitle });
  const urlBodyField = urlCard.locator("[data-idea-inline-body]");
  await urlBodyField.click();
  await page.keyboard.press("End");
  await page.keyboard.type("/b");
  await expect(urlCard).toHaveAttribute("data-idea-body", "https://example.com/a/b");
});

test("keeps edits typed while the composer save and preview are still in flight (BDD-TM-037)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `inflight ${Date.now()}`;
  await page.route("**/api/ideas/notes/*/preview", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 400));
    const parts = new URL(route.request().url()).pathname.split("/");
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
        archived_at: null,
        deleted_at: null,
        preview_title: "Example post",
        preview_description: "説明",
        preview_domain: "example.com",
        preview_image: null,
        preview_fetched_at: now,
      }),
    });
  });

  const previewRequest = page.waitForRequest((request) => request.url().includes("/preview") && request.method() === "POST");
  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  await composer.getByLabel("メモのタイトル").fill(title);
  await composer.getByLabel("メモの本文").fill("https://example.com/article");
  await composer.locator("[data-idea-composer-save]").click();
  await previewRequest;
  await composer.getByLabel("メモの本文").fill("https://example.com/article 追加");

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toContainText("追加");
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(1);
  await expect(composer.locator("[data-idea-composer-body]")).toHaveValue("");
});

test("keeps the open composer when Escape finishes inline editing or closes the detail dialog (BDD-TM-054)", async ({ page }) => {
  await gotoIdeas(page);
  const title = `escape ${Date.now()}`;
  await createNote(page, title, "本文");
  await page.goto(`/ideas?q=${encodeURIComponent(title)}`);
  const card = page.locator(".idea-card").filter({ hasText: title });
  await page.locator("[data-idea-composer-trigger]").click();
  const composer = page.locator("[data-idea-composer]");
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();

  await card.locator("[data-idea-inline-body]").click();
  await page.keyboard.press("Escape");
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();

  await card.hover();
  await card.locator("[data-idea-card-more] summary").click();
  await card.locator("[data-idea-detail-open]").click();
  await expect(page.locator("[data-idea-detail-dialog]")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-idea-detail-dialog]")).toBeHidden();
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
});
