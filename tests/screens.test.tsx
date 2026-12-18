import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vite-plus/test";
import { SCREENS, htmlPageIds, pageEntities, screenByFile } from "../src/screens";
import app from "../src/index";
import { SESSION_COOKIE_NAME, createSession } from "../src/auth";
import { parseRoutes } from "../scripts/domain-model/extract";

async function previewHtml(path: string): Promise<string> {
  const secret = "screens-test-session-secret";
  const session = await createSession(secret, Date.now() + 60_000);
  const response = await app.request(
    path,
    { headers: { Cookie: `${SESSION_COOKIE_NAME}=${session}` } },
    { PREVIEW_MODE: "true", SESSION_SECRET: secret },
  );
  return response.text();
}

function topbarHtml(html: string): string {
  return html.slice(html.indexOf("<header"), html.indexOf("</header>"));
}

function mainHtml(html: string): string {
  return html.slice(html.indexOf("<main"));
}

function registeredPaths(): Set<string> {
  const dir = new URL("../src/routes/", import.meta.url);
  const paths = new Set<string>();
  for (const name of readdirSync(dir)) {
    if (!name.endsWith(".ts") && !name.endsWith(".tsx")) continue;
    const source = readFileSync(new URL(name, dir), "utf8");
    for (const route of parseRoutes(source)) paths.add(route.path);
  }
  return paths;
}

describe("screen registry", () => {
  it("registers a route for every screen path", () => {
    const paths = registeredPaths();
    for (const screen of SCREENS) {
      expect(paths, screen.path).toContain(screen.path);
    }
  });

  it("aggregates client files to presentation screens in screen order", () => {
    expect(screenByFile()).toEqual({
      "task-list-scripts.ts": ["P02"],
      "task-form-scripts.ts": ["P03", "P04"],
      "description-tabs-scripts.ts": ["P03", "P04", "P10"],
      "ds-scripts.ts": ["P10"],
      "idea-scripts.ts": ["P14"],
    });
  });

  it("renders the Ideas search in the topbar only for the Ideas screen", async () => {
    const ideas = await previewHtml("/ideas");
    const tasks = await previewHtml("/tasks");
    const ds = await previewHtml("/ds");

    expect(topbarHtml(ideas)).toContain("data-idea-search");
    expect(mainHtml(ideas)).not.toContain("data-idea-search");
    expect(ideas).not.toContain('class="page-title">Ideas');
    expect(tasks).not.toContain("data-idea-search");
    expect(ds).not.toContain("data-idea-search");
  });

  it("derives html page ids and entities from the registry", () => {
    expect(htmlPageIds()).toEqual({
      "/ds": "html_ds_page",
      "/login": "html_login_page",
      "/ideas": "html_ideas_page",
      "/tasks": "html_tasks_page",
      "/tasks/new": "html_new_task_page",
      "/tasks/:id": "html_task_page",
    });
    expect(pageEntities()).toEqual({
      "/ds": "ds_memos",
      "/ideas": "ideas",
      "/tasks": "tasks",
      "/tasks/:id": "tasks",
    });
  });
});
