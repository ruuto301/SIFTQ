import { describe, expect, it } from "vite-plus/test";
import { EMPTY_IDEA_PREVIEW } from "../src/idea";
import type { IdeaNote } from "../src/idea";
import type { IdeaAttachment } from "../src/idea-attachment";
import { createMemoryIdeaRepository } from "../src/preview/MemoryIdeaRepository";
import { createD1IdeaRepository } from "../src/repository/d1-idea-repository";
import { RecordingD1Database } from "./helpers/recording-d1";

const CREATED_AT = "2026-01-01T00:00:00.000Z";

function note(id: string): IdeaNote {
  return {
    id,
    owner_id: "local",
    title: id,
    body: "body",
    color: "default",
    pinned: false,
    created_at: CREATED_AT,
    updated_at: CREATED_AT,
    deleted_at: null,
    ...EMPTY_IDEA_PREVIEW,
  };
}

function attachment(id: string, noteId: string): IdeaAttachment {
  return {
    id,
    owner_id: "local",
    note_id: noteId,
    position: 1,
    kind: "file",
    name: "file.txt",
    content_type: "text/plain",
    bytes: 1,
    r2_key: `attachments/local/2026-01-01/${id}`,
    sha256: "abc",
    preview: "inline",
    created_at: CREATED_AT,
    deleted_at: null,
  };
}

function noteRow(id: string): Record<string, unknown> {
  return {
    ...note(id),
    pinned: 0,
  };
}

describe("IdeaBoardRepository contract (BDD-TM-064)", () => {
  it("returns notes, counts, images, and attachments from one memory call", async () => {
    const repository = createMemoryIdeaRepository(
      [note("note-1")],
      [{ id: "link-1", note_id: "note-1", owner_id: "local", image_id: "image-1", position: 1, created_at: CREATED_AT }],
      [attachment("attachment-1", "note-1")],
    );

    const board = await repository.loadBoard("local", { filter: "notes" });

    expect(board).toEqual({
      ok: true,
      value: {
        notes: [note("note-1")],
        counts: { notes: 1, pinned: 0, unpinned: 1, trash: 0 },
        images: [{ id: "link-1", note_id: "note-1", owner_id: "local", image_id: "image-1", position: 1, created_at: CREATED_AT }],
        attachments: [attachment("attachment-1", "note-1")],
      },
    });
  });

  it("loads the D1 board with a fixed four queries", async () => {
    const database = new RecordingD1Database();
    database.allRows.push(
      [noteRow("note-1"), noteRow("note-2")],
      [{ id: "link-1", note_id: "note-1", owner_id: "local", image_id: "image-1", position: 1, created_at: CREATED_AT }],
      [{ ...attachment("attachment-1", "note-1") }],
    );
    database.firstRows.push({ notes: 2, pinned: 0, unpinned: 2, trash: 0 });
    const repository = createD1IdeaRepository(database);

    const board = await repository.loadBoard("local", { filter: "notes" });

    expect(board.ok).toBe(true);
    if (!board.ok) return;
    expect(board.value.notes.map((item) => item.id)).toEqual(["note-1", "note-2"]);
    expect(board.value.counts).toEqual({ notes: 2, pinned: 0, unpinned: 2, trash: 0 });
    expect(board.value.images.map((item) => item.id)).toEqual(["link-1"]);
    expect(board.value.attachments.map((item) => item.id)).toEqual(["attachment-1"]);
    expect(database.queryCount).toBe(4);
  });
});
