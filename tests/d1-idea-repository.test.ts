import { describe, expect, it } from "vite-plus/test";
import { RecordingD1Database } from "./helpers/recording-d1";
import { createD1IdeaRepository } from "../src/repository/d1-idea-repository";

const ROW = {
  id: "note-1",
  owner_id: "local",
  title: "note",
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

describe("D1 idea trash table moves (BDD-TM-063)", () => {
  it("moves a note to ideas_trash with INSERT then DELETE in one batch", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([ROW]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", true);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual([expect.objectContaining({ id: "note-1", deleted_at: expect.any(String) })]);
    expect(database.batchCalls).toBe(1);
    expect(database.executions).toHaveLength(3);
    expect(database.executions[1]?.query).toContain("INSERT INTO ideas_trash");
    expect(database.executions[1]?.query).toContain("SELECT");
    expect(database.executions[2]?.query).toContain("DELETE FROM ideas");
    expect(database.executions[2]?.values).toEqual(["note-1", "local"]);
  });

  it("restores a note from ideas_trash with INSERT then DELETE in one batch", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([{ ...ROW, deleted_at: "2026-01-10T00:00:00.000Z" }]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", false);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual([expect.objectContaining({ id: "note-1", deleted_at: null })]);
    expect(database.batchCalls).toBe(1);
    expect(database.executions[1]?.query).toContain("INSERT INTO ideas");
    expect(database.executions[2]?.query).toContain("DELETE FROM ideas_trash");
  });

  it("returns NOT_FOUND without mutating when a batch changes no rows", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([ROW]);
    database.changes = 0;
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", true);

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("returns NOT_FOUND before batching when the note is missing", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["missing"], "local", true);

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    expect(database.batchCalls).toBe(0);
  });

  it("lists expired trash using the deleted_at cutoff", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([{ ...ROW, deleted_at: "2026-01-01T00:00:00.000Z" }]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.listExpiredTrash("local", "2026-01-02T00:00:00.000Z");

    expect(result.ok).toBe(true);
    expect(database.executions[0]?.query).toContain("FROM ideas_trash");
    expect(database.executions[0]?.query).toContain("deleted_at <= ?");
    expect(database.executions[0]?.values).toEqual(["local", "2026-01-02T00:00:00.000Z"]);
  });
});

const IMAGE_ROW = {
  id: "link-1",
  note_id: "note-1",
  owner_id: "local",
  image_id: "image-1",
  position: 1,
  created_at: "2026-01-01T00:00:00.000Z",
};

const ATTACHMENT_ROW = {
  id: "attachment-1",
  owner_id: "local",
  note_id: "note-1",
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
};

describe("D1 idea screen aggregate reads", () => {
  it("reads note counts and trash counts in one query", async () => {
    const database = new RecordingD1Database();
    database.firstRows.push({ notes: 2, pinned: 1, unpinned: 1, trash: 3 });
    const repository = createD1IdeaRepository(database);

    const counts = await repository.counts("local");

    expect(counts).toEqual({ ok: true, value: { notes: 2, pinned: 1, unpinned: 1, trash: 3 } });
    expect(database.queryCount).toBe(1);
    expect(database.executions[0]?.query).toContain("FROM ideas_trash");
    expect(database.executions[0]?.values).toEqual(["local", "local"]);
  });

  it("loads images for many notes with one note_id IN query", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([IMAGE_ROW]);
    const repository = createD1IdeaRepository(database);

    const images = await repository.listImagesByNoteIds(["note-1", "note-2"], "local");

    expect(images.ok).toBe(true);
    if (!images.ok) return;
    expect(images.value.map((image) => image.id)).toEqual(["link-1"]);
    expect(database.queryCount).toBe(1);
    expect(database.executions[0]?.query).toContain("note_id IN");
    expect(database.executions[0]?.query).toContain("LIMIT 2000");
    expect(database.executions[0]?.values).toEqual(["local", '["note-1","note-2"]']);
  });

  it("loads attachments for many notes with one note_id IN query", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([ATTACHMENT_ROW]);
    const repository = createD1IdeaRepository(database);

    const attachments = await repository.listAttachmentsByNoteIds(["note-1", "note-2"], "local");

    expect(attachments.ok).toBe(true);
    if (!attachments.ok) return;
    expect(attachments.value.map((attachment) => attachment.id)).toEqual(["attachment-1"]);
    expect(database.queryCount).toBe(1);
    expect(database.executions[0]?.query).toContain("note_id IN");
    expect(database.executions[0]?.query).toContain("deleted_at IS NULL");
    expect(database.executions[0]?.values).toEqual(["local", '["note-1","note-2"]']);
  });

  it("does not query when there are no note ids", async () => {
    const database = new RecordingD1Database();
    const repository = createD1IdeaRepository(database);

    expect(await repository.listImagesByNoteIds([], "local")).toEqual({ ok: true, value: [] });
    expect(await repository.listAttachmentsByNoteIds([], "local")).toEqual({ ok: true, value: [] });
    expect(database.queryCount).toBe(0);
  });
});
