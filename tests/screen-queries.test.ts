import { describe, expect, it } from "vite-plus/test";
import app from "../src/index";
import { SESSION_COOKIE_NAME, createSession } from "../src/auth";
import { RecordingD1Database } from "./helpers/recording-d1";

const SECRET = "screen-query-secret";

function noteRow(index: number): Record<string, unknown> {
  return {
    id: `note-${String(index).padStart(2, "0")}`,
    owner_id: "local",
    title: `note ${index}`,
    body: "body",
    color: "default",
    pinned: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    deleted_at: null,
    preview_title: null,
    preview_description: null,
    preview_image: null,
    preview_domain: null,
    preview_fetched_at: null,
  };
}

function taskRow(index = 0): Record<string, unknown> {
  return {
    id: `task-${String(index).padStart(2, "0")}`,
    owner_id: "local",
    title: `task ${index}`,
    description: "description",
    status: "do",
    working: 0,
    order: index + 1,
    version: 1,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
}

async function request(path: string, database: RecordingD1Database): Promise<Response> {
  const cookie = await createSession(SECRET, Date.now() + 60_000);
  return app.request(
    path,
    { headers: { Cookie: `${SESSION_COOKIE_NAME}=${cookie}` } },
    { SESSION_SECRET: SECRET, DB: database },
  );
}

async function ideasRequest(noteCount: number): Promise<{ response: Response; database: RecordingD1Database }> {
  const database = new RecordingD1Database();
  const notes = Array.from({ length: noteCount }, (_, index) => noteRow(index));
  database.allRows.push(
    notes,
    [{ id: "image-1", note_id: "note-00", owner_id: "local", image_id: "img-1", position: 1, created_at: "2026-01-01T00:00:00.000Z" }],
    [
      {
        id: "attachment-1",
        owner_id: "local",
        note_id: "note-00",
        position: 1,
        kind: "file",
        name: "file.pdf",
        content_type: "application/pdf",
        bytes: 10,
        r2_key: "attachments/local/2026-01-01/attachment-1",
        sha256: "abc",
        preview: "inline",
        created_at: "2026-01-01T00:00:00.000Z",
        deleted_at: null,
      },
    ],
  );
  database.firstRows.push({ notes: noteCount, pinned: 0, unpinned: noteCount, trash: 0 });
  const response = await request("/ideas", database);
  return { response, database };
}

async function tasksRequest(taskCount: number): Promise<{ response: Response; database: RecordingD1Database }> {
  const database = new RecordingD1Database();
  database.allRows.push(Array.from({ length: taskCount }, (_, index) => taskRow(index)));
  const response = await request("/tasks", database);
  return { response, database };
}

async function dsRequest(taskCount: number): Promise<{ response: Response; database: RecordingD1Database }> {
  const database = new RecordingD1Database();
  database.firstRows.push({
    owner_id: "local",
    content: "memo",
    version: 1,
    updated_at: "2026-01-01T00:00:00.000Z",
  });
  database.allRows.push(Array.from({ length: taskCount }, (_, index) => taskRow(index)));
  const response = await request("/ds", database);
  return { response, database };
}

describe("screen D1 query counts (BDD-TM-064)", () => {
  it("keeps /ideas query count constant between 1 and 30 notes and at most 5", async () => {
    const one = await ideasRequest(1);
    const thirty = await ideasRequest(30);

    expect(one.response.status).toBe(200);
    expect(thirty.response.status).toBe(200);
    expect(thirty.response.headers.get("cache-control")).toBe("private, no-store");
    expect(await thirty.response.text()).toContain('data-idea-id="note-29"');
    expect(thirty.database.queryCount).toBe(one.database.queryCount);
    expect(thirty.database.queryCount).toBeLessThanOrEqual(5);

    const imageQueries = thirty.database.executions.filter((execution) =>
      execution.query.includes("FROM idea_images"),
    );
    const attachmentQueries = thirty.database.executions.filter((execution) =>
      execution.query.includes("FROM idea_attachments"),
    );
    expect(imageQueries).toHaveLength(1);
    expect(attachmentQueries).toHaveLength(1);
    expect(imageQueries[0]?.query).toContain("note_id IN");
    expect(attachmentQueries[0]?.query).toContain("note_id IN");
    expect(imageQueries[0]?.values[1]).toBe(JSON.stringify(Array.from({ length: 30 }, (_, index) => `note-${String(index).padStart(2, "0")}`)));
  });

  it("keeps /tasks query count constant between 1 and 30 tasks and within budget", async () => {
    const one = await tasksRequest(1);
    const thirty = await tasksRequest(30);

    expect(one.response.status).toBe(200);
    expect(thirty.response.status).toBe(200);
    expect(thirty.response.headers.get("cache-control")).toBe("private, no-store");
    expect(await thirty.response.text()).toContain("task 0");
    expect(thirty.database.queryCount).toBe(one.database.queryCount);
    expect(thirty.database.queryCount).toBeLessThanOrEqual(2);
  });

  it("uses one query for task detail", async () => {
    const database = new RecordingD1Database();
    database.firstRows.push(taskRow());
    const response = await request("/tasks/task-00", database);

    expect(response.status).toBe(200);
    expect(database.queryCount).toBe(1);
  });

  it("keeps /ds query count constant between 1 and 30 tasks and within budget", async () => {
    const one = await dsRequest(1);
    const thirty = await dsRequest(30);

    expect(one.response.status).toBe(200);
    expect(thirty.response.status).toBe(200);
    expect(thirty.database.queryCount).toBe(one.database.queryCount);
    expect(thirty.database.queryCount).toBeLessThanOrEqual(1);
  });
});
