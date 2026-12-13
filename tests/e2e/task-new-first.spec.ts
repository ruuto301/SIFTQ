import { expect, test } from "./fixtures";
import { createTask, signIn } from "./task-helpers";

test("shows a task created from the task list at the top of the task list (BDD-TM-039)", async ({ page }) => {
  await signIn(page);

  const older = `older ${Date.now()}`;
  await createTask(page, older);
  const newest = `newest ${Date.now()}`;
  await createTask(page, newest);

  await page.goto("/tasks?status=do");
  const titles = page.locator(".task-row-title strong");
  await expect(titles.first()).toHaveText(newest);
  const texts = await titles.allTextContents();
  expect(texts.indexOf(older)).toBeGreaterThan(0);
});
