import type { Locator, Page } from "@playwright/test";
import { expect } from "./fixtures";

export async function signIn(page: Page) {
  await page.goto("/tasks");
  await page.waitForLoadState("domcontentloaded");
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
}

export function descriptionEditor(page: Page) {
  return page.getByRole("textbox", { name: "Description" });
}

/** Task detail opens on プレビュー when a description exists, so switch to 編集 before typing. */
export async function showDescriptionEditor(page: Page) {
  await waitForPageSettle(page);
  const editTab = page.getByRole("tab", { name: "編集" });
  await editTab.click();
  await expect(descriptionEditor(page)).toBeVisible();
}

export async function hasDraft(page: Page, title: string, description: string): Promise<boolean> {
  return page.evaluate(({ title, description }) => {
    for (let index = 0; index < localStorage.length; index += 1) {
      const value = localStorage.getItem(localStorage.key(index) ?? "");
      if (value !== null && value.includes(title) && value.includes(description)) return true;
    }
    return false;
  }, { title, description });
}

export async function getTaskDraftKey(page: Page): Promise<string> {
  return page.locator('form[data-task-form="edit"]').evaluate((form) => {
    const match = (form.getAttribute("action") ?? "").match(/\/tasks\/([^/?#]+)/);
    const taskId = match?.[1];
    if (!taskId) throw new Error("Task ID is missing from the edit form action");
    return `siftq.task-draft:${decodeURIComponent(taskId)}`;
  });
}

export async function expectDraftSaved(page: Page, title: string, description: string) {
  // The fake clock advances with real time, so keep a margin around the 500ms boundary.
  await page.clock.fastForward(400);
  expect(await hasDraft(page, title, description)).toBe(false);
  await page.clock.fastForward(200);
  expect(await hasDraft(page, title, description)).toBe(true);
}

export async function expectDraftNotSaved(page: Page, title: string, description: string) {
  // New task drafts are disabled; wait past the save debounce and assert nothing is stored.
  await page.clock.fastForward(600);
  expect(await hasDraft(page, title, description)).toBe(false);
}

export async function waitForPageSettle(page: Page) {
  // A full-page navigation runs its deferred scripts before `load`, so wait for
  // it to attach the form/description handlers before the test interacts.
  await page.waitForLoadState("load");
  // htmx swaps #page and settles (attaching submit handlers to the new form)
  // asynchronously; submitting before htmx:afterSettle falls back to a native
  // GET submit that stays on the form.
  await page.evaluate(() =>
    new Promise<void>((resolve) => {
      if (!document.querySelector(".htmx-settling")) {
        resolve();
        return;
      }
      document.addEventListener("htmx:afterSettle", () => resolve(), { once: true });
    }),
  );
}

export async function disableLocalStorage(page: Page) {
  await page.evaluate(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new Error("localStorage is unavailable");
      },
    });
  });
}

export async function createTask(page: Page, title: string, project?: string) {
  await page.getByRole("link", { name: "New task" }).click();
  await page.getByLabel("Title").fill(title);
  if (project !== undefined) await page.getByLabel("Project").selectOption(project);
  await page.getByRole("button", { name: "Create" }).click();
  await expect(page.getByRole("heading", { name: "Tasks" })).toBeVisible();
}

export async function gotoListPage(page: Page, status: string) {
  const target = `/tasks?status=${status}`;
  // A save navigation can still be settling when the list assertion starts.
  // Wait before starting the next navigation to avoid Playwright cancelling it.
  await page.waitForLoadState("load");
  try {
    await page.goto(target, { waitUntil: "load" });
  } catch {
    await page.waitForLoadState("load");
    await page.goto(target, { waitUntil: "load" });
  }
}

export async function expectTaskVisibleInList(page: Page, title: string, status: string) {
  await gotoListPage(page, status);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    if ((await page.getByText(title, { exact: true }).count()) > 0) return;
    const next = page.getByRole("link", { name: "Next page" });
    if ((await next.count()) === 0) break;
    await next.click();
  }
  await expect(page.getByText(title, { exact: true })).toBeVisible();
}

export async function openTaskFromList(page: Page, title: string, status: string) {
  await expectTaskVisibleInList(page, title, status);
  await page.getByText(title, { exact: true }).click();
  await expect(page.getByRole("heading", { name: "Task detail" })).toBeVisible();
}

export async function expectTaskAbsentFromList(page: Page, title: string, status: string) {
  await gotoListPage(page, status);
  for (let attempt = 0; attempt < 20; attempt += 1) {
    await expect(page.getByText(title, { exact: true })).toHaveCount(0);
    const next = page.getByRole("link", { name: "Next page" });
    if ((await next.count()) === 0) return;
    await next.click();
  }
  await expect(page.getByText(title, { exact: true })).toHaveCount(0);
}

export async function dismissPopover(page: Page, label: "status") {
  const applyLabel = `Apply ${label} to this task`;

  await page.getByRole("link", { name: /^Status/ }).click();
  const popover = page.locator(`[aria-label="${applyLabel}"]`);
  await expect(popover).toBeVisible();

  await page.getByLabel("Title").click();
  await expect(popover).toHaveCount(0);
}

type BoxRect = { left: number; right: number; top: number; bottom: number; width: number; height: number };

export async function expectTaskListCheckboxesAligned(preview: Locator): Promise<Array<{ checkbox: BoxRect; text: BoxRect }>> {
  const items = preview.locator("li.task-list-item");
  const count = await items.count();
  expect(count).toBeGreaterThan(0);

  const rects = await items.evaluateAll((elements) =>
    elements.map((item) => {
      const checkbox = item.querySelector('input[type="checkbox"]');
      if (!checkbox) throw new Error("Missing checkbox inside task-list-item");
      const walker = document.createTreeWalker(item, NodeFilter.SHOW_TEXT);
      let textNode: Node | null = null;
      while (walker.nextNode()) {
        if ((walker.currentNode.textContent ?? "").trim().length > 0) {
          textNode = walker.currentNode;
          break;
        }
      }
      if (!textNode) throw new Error("Missing label text inside task-list-item");
      const range = document.createRange();
      range.selectNodeContents(textNode);
      const cb = checkbox.getBoundingClientRect();
      const tx = range.getBoundingClientRect();
      return {
        checkbox: { left: cb.left, right: cb.right, top: cb.top, bottom: cb.bottom, width: cb.width, height: cb.height },
        text: { left: tx.left, right: tx.right, top: tx.top, bottom: tx.bottom, width: tx.width, height: tx.height },
      };
    }),
  );

  for (const { checkbox, text } of rects) {
    expect(checkbox.width).toBeGreaterThan(0);
    expect(checkbox.width).toBeLessThanOrEqual(20);
    expect(checkbox.height).toBeGreaterThan(0);
    expect(checkbox.height).toBeLessThanOrEqual(20);
    expect(checkbox.right).toBeLessThanOrEqual(text.left);
    const checkboxMidY = checkbox.top + checkbox.height / 2;
    const textMidY = text.top + text.height / 2;
    expect(Math.abs(checkboxMidY - textMidY)).toBeLessThanOrEqual(8);
  }

  return rects;
}
