import { expect, test } from "./fixtures";
import { signIn } from "./task-helpers";

const PIXEL_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
);

test("attaches an image through the composer and serves it from the attachments API", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.getByRole("heading", { name: "Ideas", exact: true })).toBeVisible();

  const title = `Ideas image e2e ${Date.now()}`;
  await page.locator("[data-idea-composer-trigger]").click();
  await page.locator("[data-idea-composer]").getByLabel("メモのタイトル").fill(title);
  const upload = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      /\/api\/ideas\/notes\/[^/]+\/attachments$/.test(new URL(response.url()).pathname),
  );
  await page.locator("[data-idea-composer-file]").setInputFiles({
    name: "pixel.png",
    mimeType: "image/png",
    buffer: PIXEL_PNG,
  });

  const pending = page.locator("[data-idea-composer-image]");
  await expect(pending).toHaveCount(1);
  await expect(pending.locator("img.idea-composer__image-thumb")).toHaveAttribute("src", /^blob:/);
  expect((await upload).status()).toBe(201);
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(0);
  await page.locator("[data-idea-composer-close]").click();

  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");
  const chip = card.locator("[data-idea-attachment-id]");
  await expect(chip).toHaveCount(1);
  await expect(chip.locator("img.idea-attachment__thumb")).toHaveAttribute("src", /^\/api\/attachments\//);

  await page.goto("/ideas");
  await page.locator(".idea-card").filter({ hasText: title }).locator("[data-idea-attachment-remove]").click();
  await expect(page.locator(".idea-card").filter({ hasText: title }).locator("[data-idea-attachment-id]")).toHaveCount(
    0,
  );
});

test("removes an auto-saved composer attachment from the draft before close", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");

  const title = `Ideas image remove ${Date.now()}`;
  await page.locator("[data-idea-composer-trigger]").click();
  await page.locator("[data-idea-composer]").getByLabel("メモのタイトル").fill(title);
  const upload = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      /\/api\/ideas\/notes\/[^/]+\/attachments$/.test(new URL(response.url()).pathname),
  );
  await page.locator("[data-idea-composer-file]").setInputFiles({
    name: "pixel.png",
    mimeType: "image/png",
    buffer: PIXEL_PNG,
  });
  expect((await upload).status()).toBe(201);
  const pending = page.locator("[data-idea-composer-image]");
  await expect(pending.locator("img.idea-composer__image-thumb")).toHaveCount(0);

  const removed = page.waitForResponse(
    (response) =>
      response.request().method() === "DELETE" &&
      /\/api\/ideas\/attachments\/[^/]+$/.test(new URL(response.url()).pathname),
  );
  await pending.locator("[data-idea-composer-image-remove]").click();
  expect((await removed).status()).toBe(204);
  await expect(pending).toHaveCount(0);

  await page.locator("[data-idea-composer-close]").click();
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(card.locator("[data-idea-attachment-id]")).toHaveCount(0);
  await page.reload();
  await expect(page.locator(".idea-card").filter({ hasText: title })).toHaveCount(1);
  await expect(page.locator(".idea-card").filter({ hasText: title }).locator("[data-idea-attachment-id]")).toHaveCount(0);
});


test("requires text before closing a composer that only has an attachment (BDD-TM-037)", async ({ page }) => {
  await signIn(page);
  await page.goto("/ideas");
  await expect(page.locator("[data-idea-page]")).toHaveAttribute("data-idea-initialized", "true");

  const title = `Ideas image only ${Date.now()}`;
  await page.locator("[data-idea-composer-trigger]").click();
  await page.locator("[data-idea-composer-file]").setInputFiles({
    name: "pixel.png",
    mimeType: "image/png",
    buffer: PIXEL_PNG,
  });
  const composer = page.locator("[data-idea-composer]");
  await expect(composer.locator("[data-idea-composer-image]")).toHaveCount(1);
  await composer.locator("[data-idea-composer-close]").click();
  await expect(composer.locator("[data-idea-composer-error]")).toHaveText(
    "添付を保存するにはタイトルまたは本文を入力してください。",
  );
  await expect(composer.locator("[data-idea-composer-editor]")).toBeVisible();
  await expect(composer.locator("[data-idea-composer-image]")).toHaveCount(1);

  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" && new URL(response.url()).pathname === "/api/ideas/notes",
  );
  await composer.getByLabel("メモのタイトル").fill(title);
  expect((await saved).status()).toBe(201);
  await expect(composer.locator("[data-idea-composer-error]")).toBeHidden();
  await composer.locator("[data-idea-composer-close]").click();
  const card = page.locator(".idea-card").filter({ hasText: title });
  await expect(card).toHaveCount(1);
  await expect(card.locator("[data-idea-attachment-id]")).toHaveCount(1);
});
