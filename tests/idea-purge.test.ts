import { describe, expect, it } from "vite-plus/test";
import { EMPTY_IDEA_PREVIEW } from "../src/idea";
import type { IdeaNote } from "../src/idea";
import type { IdeaAttachment } from "../src/idea-attachment";
import { ideaTrashCutoff, isIdeaTrashExpired, purgeExpiredIdeaTrash, purgeIdeaNotes } from "../src/idea-purge";
import { createMemoryIdeaRepository } from "../src/preview/MemoryIdeaRepository";
import { createMemoryDsMemoRepository } from "../src/preview/MemoryDsMemoRepository";
import { createMemoryTaskRepository } from "../src/preview/MemoryTaskRepository";
import { createMemoryImageRepository } from "../src/repository/image-repository";
import { createMemoryAttachmentBucket } from "./helpers/memory-attachment-bucket";

const NOW = new Date("2026-02-01T00:00:00.000Z");
const SIGNATURE = "2026-01-01T00:00:00.000Z";

function note(overrides: Partial<IdeaNote> & { id: string }): IdeaNote {
  return {
    owner_id: "local",
    title: overrides.id,
    body: "",
    color: "default",
    pinned: false,
    created_at: SIGNATURE,
    updated_at: SIGNATURE,
    deleted_at: null,
    ...EMPTY_IDEA_PREVIEW,
    ...overrides,
  };
}

function attachment(id: string, noteId: string): IdeaAttachment {
  return {
    id,
    owner_id: "local",
    note_id: noteId,
    position: 1,
    kind: "file",
    name: "a.txt",
    content_type: "text/plain",
    bytes: 3,
    r2_key: `attachments/local/202601/${id}`,
    sha256: "hash",
    preview: "inline",
    created_at: SIGNATURE,
    deleted_at: null,
  };
}

function image(id: string) {
  return {
    id,
    owner_id: "local",
    content_type: "image/png" as const,
    data: new Uint8Array([1]).buffer,
    created_at: SIGNATURE,
  };
}

async function seedImages(ideas: ReturnType<typeof createMemoryIdeaRepository>, images: ReturnType<typeof createMemoryImageRepository>, specs: readonly [string, string, string][]) {
  for (const [linkId, noteId, imageId] of specs) {
    await images.insert(image(imageId));
    await ideas.insertImage({
      id: linkId,
      note_id: noteId,
      owner_id: "local",
      image_id: imageId,
      position: 1,
      created_at: SIGNATURE,
    });
  }
}

async function createDeps(notes: readonly IdeaNote[]) {
  const ideas = createMemoryIdeaRepository(notes);
  const images = createMemoryImageRepository();
  const tasks = createMemoryTaskRepository();
  const dsMemos = createMemoryDsMemoRepository();
  const bucket = createMemoryAttachmentBucket();
  return { ideas, images, tasks, dsMemos, bucket };
}

async function createExpiredFixture() {
  const expired = note({ id: "expired", deleted_at: "2026-01-01T00:00:00.000Z", body: "expired" });
  const recent = note({ id: "recent", deleted_at: "2026-01-20T00:00:00.000Z" });
  const active = note({ id: "active", body: "active /api/images/img-body" });
  const deps = await createDeps([expired, recent, active]);
  await seedImages(deps.ideas, deps.images, [
    ["link-expired", "expired", "img-expired"],
    ["link-body", "expired", "img-body"],
    ["link-recent", "recent", "img-recent"],
  ]);
  const file = attachment("att-1", "expired");
  await deps.ideas.insertAttachment(file);
  await deps.bucket.put(file.r2_key, new Uint8Array([1, 2, 3]).buffer);
  return deps;
}

describe("idea trash retention boundary (BDD-TM-063)", () => {
  it("expires notes deleted at least 30 days before the UTC instant", () => {
    const cutoff = ideaTrashCutoff(NOW);
    expect(cutoff).toBe("2026-01-02T00:00:00.000Z");
    expect(isIdeaTrashExpired("2026-01-02T00:00:00.000Z", NOW)).toBe(true);
    expect(isIdeaTrashExpired("2026-01-02T00:00:00.001Z", NOW)).toBe(false);
    expect(isIdeaTrashExpired("2026-01-03T00:00:00.000Z", NOW)).toBe(false);
    expect(isIdeaTrashExpired(null, NOW)).toBe(false);
  });
});

describe("idea trash purge (BDD-TM-063)", () => {
  it("purges expired notes with their R2 attachment and trash row", async () => {
    const deps = await createExpiredFixture();
    const result = await purgeExpiredIdeaTrash({ ...deps, attachments: deps.bucket, now: NOW });
    expect(result).toEqual({ ok: true, value: { notes: 1, attachments: 1, images: ["img-expired"] } });
    expect(deps.bucket.keys()).toEqual([]);
    expect(await deps.ideas.list("local", { filter: "trash" })).toEqual({
      ok: true,
      value: [expect.objectContaining({ id: "recent" })],
    });
    expect(await deps.ideas.listAttachments("expired", "local")).toEqual({ ok: true, value: [] });
  });

  it("deletes only image blobs that no active or trashed note references", async () => {
    const deps = await createExpiredFixture();
    await purgeExpiredIdeaTrash({ ...deps, attachments: deps.bucket, now: NOW });
    expect(await deps.images.find("img-expired", "local")).toEqual({ ok: true, value: undefined });
    for (const id of ["img-body", "img-recent"]) {
      expect(await deps.images.find(id, "local")).toEqual({ ok: true, value: expect.objectContaining({ id }) });
    }
  });

});

describe("idea trash purge image references (BDD-TM-063)", () => {
  it("keeps image blobs referenced by task, DS memo, or another note link", async () => {
    const expired = note({ id: "expired", deleted_at: "2026-01-01T00:00:00.000Z" });
    const active = note({ id: "active" });
    const deps = await createDeps([expired, active]);
    await seedImages(deps.ideas, deps.images, [
      ["link-expired-active", "expired", "img-active-link"],
      ["link-active", "active", "img-active-link"],
      ["link-expired-task", "expired", "img-task"],
      ["link-expired-ds", "expired", "img-ds"],
    ]);
    const task = await deps.tasks.insert({
      id: "task-1",
      owner_id: "local",
      title: "task",
      description: "task /api/images/img-task",
      status: "do",
      working: false,
      order: 1,
      version: 1,
      created_at: SIGNATURE,
      updated_at: SIGNATURE,
    });
    expect(task.ok).toBe(true);
    const ds = await deps.dsMemos.update({
      owner_id: "local",
      content: "ds /api/images/img-ds",
      version: 0,
      updated_at: SIGNATURE,
    });
    expect(ds.ok).toBe(true);

    const result = await purgeExpiredIdeaTrash({ ...deps, attachments: deps.bucket, now: NOW });

    expect(result.ok).toBe(true);
    for (const id of ["img-active-link", "img-task", "img-ds"]) {
      expect(await deps.images.find(id, "local")).toEqual({ ok: true, value: expect.objectContaining({ id }) });
    }
  });

  it("deletes image blobs referenced only in the purged note body", async () => {
    const expired = note({ id: "expired", deleted_at: "2026-01-01T00:00:00.000Z", body: "![](/api/images/img-body-only)" });
    const deps = await createDeps([expired]);
    await deps.images.insert(image("img-body-only"));

    const result = await purgeExpiredIdeaTrash({ ...deps, attachments: deps.bucket, now: NOW });

    expect(result).toEqual({ ok: true, value: { notes: 1, attachments: 0, images: ["img-body-only"] } });
    expect(await deps.images.find("img-body-only", "local")).toEqual({ ok: true, value: undefined });
  });

  it("does not purge active notes or remove their attachments", async () => {
    const deps = await createDeps([note({ id: "active" })]);
    const file = attachment("att-active", "active");
    await deps.ideas.insertAttachment(file);
    await deps.bucket.put(file.r2_key, new Uint8Array([1]).buffer);

    const result = await purgeIdeaNotes(["active"], { ...deps, attachments: deps.bucket });

    expect(result).toEqual({ ok: false, error: { code: "INVALID_STATE" } });
    expect(deps.bucket.keys()).toEqual([file.r2_key]);
    expect(await deps.ideas.find("active", "local")).toEqual({ ok: true, value: expect.objectContaining({ id: "active" }) });
  });
});
