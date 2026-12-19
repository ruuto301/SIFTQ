import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import app from "../../src/index";
import { SESSION_COOKIE_NAME, createSession } from "../../src/auth";
import { createMemoryIdeaRepository } from "../../src/preview/MemoryIdeaRepository";
import { createMemoryImageRepository } from "../../src/repository/image-repository";
import { createMemoryTaskRepository } from "../../src/preview/MemoryTaskRepository";
import { createMemoryDsMemoRepository } from "../../src/preview/MemoryDsMemoRepository";
import { IDEA_MAX_IMAGES, createIdeaNote, isIdeaNote } from "../../src/idea";
import type { IdeaNote } from "../../src/idea";
import type { IdeaRepository } from "../../src/repository/idea-repository";
import type { ImageRepository } from "../../src/repository/image-repository";
import { clientAssetHref } from "../../src/client/scripts";

const SECRET = "idea-contract-secret";

let repo: IdeaRepository;
let images: ImageRepository;
let tasks: ReturnType<typeof createMemoryTaskRepository>;
let dsMemos: ReturnType<typeof createMemoryDsMemoRepository>;

beforeEach(() => {
  repo = createMemoryIdeaRepository();
  images = createMemoryImageRepository();
  tasks = createMemoryTaskRepository();
  dsMemos = createMemoryDsMemoRepository();
});

async function request(path: string, init: RequestInit = {}) {
  const cookie = await createSession(SECRET, Date.now() + 60_000);
  const headers = new Headers(init.headers);
  headers.set("Cookie", `${SESSION_COOKIE_NAME}=${cookie}`);
  return app.request(path, { ...init, headers }, { SESSION_SECRET: SECRET, IDEA_REPOSITORY: repo, IMAGE_REPOSITORY: images, TASK_REPOSITORY: tasks, DS_MEMO_REPOSITORY: dsMemos });
}

function jsonRequest(path: string, method: string, body: unknown) {
  return request(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
}

function uploadImage() {
  const form = new FormData();
  form.append("file", new File([new Uint8Array([137, 80, 78, 71])], "pixel.png", { type: "image/png" }));
  return request("/api/images", { method: "POST", body: form });
}

async function readNote(response: Response): Promise<IdeaNote> {
  const value: unknown = await response.json();
  if (!isIdeaNote(value)) throw new Error("expected an Ideas note");
  return value;
}

async function readNotes(response: Response): Promise<IdeaNote[]> {
  const value: unknown = await response.json();
  if (!Array.isArray(value)) throw new Error("expected Ideas notes");
  return value.filter(isIdeaNote);
}

async function createNote(title: string, body = "", color = "default"): Promise<IdeaNote> {
  const response = await jsonRequest("/api/ideas/notes", "POST", { title, body, color });
  expect(response.status).toBe(201);
  return readNote(response);
}

async function insertNoteAt(
  id: string,
  title: string,
  created_at: string,
  updated_at: string,
  pinned = false,
): Promise<void> {
  const created = createIdeaNote({ id, owner_id: "local", title, pinned, created_at });
  if (!created.ok) throw new Error("expected a valid note fixture");
  const inserted = await repo.insert({ ...created.value, updated_at });
  if (!inserted.ok) throw new Error("expected the fixture insert to succeed");
}

async function bulk(action: string, ids: readonly string[]) {
  return jsonRequest("/api/ideas/notes/bulk", "POST", { ids, action });
}

describe("Ideas notes API", () => {
  it("discards an active draft permanently without moving it to trash", async () => {
    const note = await createNote("draft", "書きかけ");

    const discarded = await request(`/api/ideas/notes/${note.id}/draft`, { method: "DELETE" });
    expect(discarded.status).toBe(204);
    expect(await readNotes(await request("/api/ideas/notes"))).toEqual([]);
    expect(await readNotes(await request("/api/ideas/notes?filter=trash"))).toEqual([]);
    expect((await request(`/api/ideas/notes/${note.id}/draft`, { method: "DELETE" })).status).toBe(404);
  });

  it("creates, lists, updates, and deletes a note", async () => {
    const created = await createNote("買い物", "牛乳", "blue");
    expect(created).toEqual(expect.objectContaining({ title: "買い物", body: "牛乳", color: "blue", pinned: false }));

    const patched = await jsonRequest(`/api/ideas/notes/${created.id}`, "PATCH", { title: "買い物2", pinned: true });
    expect(patched.status).toBe(200);
    expect(await readNote(patched)).toEqual(
      expect.objectContaining({ id: created.id, title: "買い物2", pinned: true, color: "blue" }),
    );

    expect(await readNotes(await request("/api/ideas/notes"))).toEqual([
      expect.objectContaining({ id: created.id, pinned: true }),
    ]);

    expect((await request(`/api/ideas/notes/${created.id}`, { method: "DELETE" })).status).toBe(204);
    expect(await readNotes(await request("/api/ideas/notes"))).toEqual([]);
  });

  it("rejects invalid input", async () => {
    expect((await jsonRequest("/api/ideas/notes", "POST", { title: "" })).status).toBe(400);
    expect((await jsonRequest("/api/ideas/notes", "POST", { title: "", body: "   " })).status).toBe(400);
    expect((await jsonRequest("/api/ideas/notes", "POST", { title: "ok", color: "cyan" })).status).toBe(400);
    expect((await jsonRequest("/api/ideas/notes/missing", "PATCH", { title: "x" })).status).toBe(404);
    expect((await request("/api/ideas/notes?filter=unknown")).status).toBe(400);
  });

  it("accepts a note with only a body", async () => {
    const response = await jsonRequest("/api/ideas/notes", "POST", { title: "", body: "本文だけのメモ" });

    expect(response.status).toBe(201);
    expect(await readNote(response)).toEqual(expect.objectContaining({ title: "", body: "本文だけのメモ" }));
  });

  it("filters by pin state and text", async () => {
    const alpha = await createNote("Alpha", "first", "blue");
    const beta = await createNote("Beta", "second", "red");
    await jsonRequest(`/api/ideas/notes/${beta.id}`, "PATCH", { pinned: true });

    expect((await readNotes(await request("/api/ideas/notes?filter=pinned"))).map((note) => note.id)).toEqual([beta.id]);
    expect((await readNotes(await request("/api/ideas/notes?filter=unpinned"))).map((note) => note.id)).toEqual([alpha.id]);
    expect((await readNotes(await request("/api/ideas/notes?q=second"))).map((note) => note.id)).toEqual([beta.id]);
  });
});

describe("Ideas notes bulk API", () => {
  it("changes color, pins, and deletes selected notes", async () => {
    const first = await createNote("one");
    const second = await createNote("two");

    const recolored = await jsonRequest("/api/ideas/notes/bulk", "POST", {
      ids: [first.id, second.id],
      action: "color",
      color: "green",
    });
    expect(recolored.status).toBe(200);
    expect((await readNotes(recolored)).map((note) => note.color)).toEqual(["green", "green"]);

    const pinned = await jsonRequest("/api/ideas/notes/bulk", "POST", { ids: [first.id], action: "pin", pinned: true });
    expect(pinned.status).toBe(200);
    expect(await readNotes(pinned)).toEqual([expect.objectContaining({ id: first.id, pinned: true })]);

    const removed = await jsonRequest("/api/ideas/notes/bulk", "POST", { ids: [first.id, second.id], action: "delete" });
    expect(removed.status).toBe(204);
    expect(await readNotes(await request("/api/ideas/notes"))).toEqual([]);
  });

  it("rejects an invalid bulk payload", async () => {
    const note = await createNote("one");

    expect((await jsonRequest("/api/ideas/notes/bulk", "POST", { ids: [], action: "delete" })).status).toBe(400);
    expect((await jsonRequest("/api/ideas/notes/bulk", "POST", { ids: [note.id], action: "color", color: "cyan" })).status).toBe(400);
    expect((await jsonRequest("/api/ideas/notes/bulk", "POST", { ids: ["missing"], action: "delete" })).status).toBe(404);
  });
});

describe("Ideas trash API", () => {
  it("removes the archive action and filter", async () => {
    const note = await createNote("アーカイブなし");

    expect((await bulk("archive", [note.id])).status).toBe(400);
    expect((await bulk("unarchive", [note.id])).status).toBe(400);
    expect((await request("/api/ideas/notes?filter=archived")).status).toBe(400);
  });

  it("trashes, restores, and purges notes with their image links", async () => {
    const note = await createNote("ゴミ箱へ");
    const uploaded = await uploadImage();
    const image: { id: string } = await uploaded.json();
    const link: { id: string } = await (await jsonRequest(`/api/ideas/notes/${note.id}/images`, "POST", { imageId: image.id })).json();

    const trashed = await bulk("trash", [note.id]);
    expect(trashed.status).toBe(200);
    expect(await readNotes(trashed)).toEqual([expect.objectContaining({ id: note.id, deleted_at: expect.any(String) })]);
    expect(await readNotes(await request("/api/ideas/notes"))).toEqual([]);
    expect((await readNotes(await request("/api/ideas/notes?filter=trash"))).map((item) => item.id)).toEqual([note.id]);

    const restored = await bulk("restore", [note.id]);
    expect(restored.status).toBe(200);
    expect(await readNotes(restored)).toEqual([expect.objectContaining({ id: note.id, deleted_at: null })]);
    expect(await (await request("/ideas")).text()).toContain(`/api/images/${image.id}`);
    await bulk("trash", [note.id]);

    const active = await createNote("まだ生きている");
    expect((await bulk("purge", [active.id])).status).toBe(409);

    expect((await bulk("purge", [note.id])).status).toBe(204);
    expect(await readNotes(await request("/api/ideas/notes?filter=trash"))).toEqual([]);
    expect((await jsonRequest(`/api/ideas/notes/${note.id}`, "PATCH", { title: "x" })).status).toBe(404);
    expect((await request(`/api/ideas/images/${link.id}`, { method: "DELETE" })).status).toBe(404);
    expect((await request(`/api/images/${image.id}`)).status).toBe(404);
  });

  it("counts notes per view", async () => {
    await createNote("active");
    const trashed = await createNote("trashed");
    await bulk("trash", [trashed.id]);
    const counts = await repo.counts("local");
    expect(counts.ok).toBe(true);
    if (!counts.ok) return;
    expect(counts.value).toEqual({ notes: 1, pinned: 0, unpinned: 1, trash: 1 });
  });
});

describe("Ideas page", () => {
  it("renders cards, color classes, sidebar counts, and the Ideas nav", async () => {
    const note = await createNote("ページ表示", "本文", "purple");
    await jsonRequest(`/api/ideas/notes/${note.id}`, "PATCH", { pinned: true });

    const response = await request("/ideas");
    const body = await response.text();

    expect(response.status).toBe(200);
    expect(body).toContain(`data-idea-id="${note.id}"`);
    expect(body).toContain("idea-card idea-card--purple");
    expect(body).toContain("ページ表示");
    expect(body).not.toContain("アーカイブ");
    expect(body).toContain("ゴミ箱");
    expect(body).toContain('data-idea-count="notes"');
    expect(body).toContain('data-idea-count="pinned"');
    expect(body).toContain('data-idea-count="unpinned"');
    expect(body).toContain('data-idea-count="trash"');
    expect(body).not.toContain('data-idea-count="archived"');
    expect(body).toContain(`src="${clientAssetHref("/idea.js")}"`);
    expect(body).toContain(">Ideas<");
  });

  it("loads the board without calling per-note image or attachment APIs (BDD-TM-064)", async () => {
    const created = createIdeaNote({
      id: "guarded-note",
      owner_id: "local",
      title: "guarded note",
      created_at: "2026-01-01T00:00:00.000Z",
    });
    if (!created.ok) throw new Error("expected a valid guarded note");
    const forbidden = createMemoryIdeaRepository([{ ...created.value, updated_at: "2026-01-01T00:00:00.000Z" }]);
    const guarded: IdeaRepository = {
      ...forbidden,
      listImages: () => Promise.reject(new Error("per-note listImages must not be called by the screen")),
      listAttachments: () => Promise.reject(new Error("per-note listAttachments must not be called by the screen")),
    };
    const original = repo;
    repo = guarded;
    try {
      const response = await request("/ideas");
      expect(response.status).toBe(200);
      expect(await response.text()).toContain("guarded note");
    } finally {
      repo = original;
    }
  });

  it("filters the rendered cards through query params", async () => {
    await createNote("Alpha", "hidden", "blue");
    await createNote("Beta", "shown", "red");

    const body = await (await request("/ideas?q=shown")).text();

    expect(body).toContain("Beta");
    expect(body).not.toContain("Alpha");
  });
});

describe("Ideas client script", () => {
  it("serves /idea.js with the note endpoints", async () => {
    const response = await request("/idea.js");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("application/javascript");
    const body = await response.text();
    expect(body).toContain("/api/ideas/notes");
    expect(body).toContain("/api/ideas/notes/bulk");
    expect(body).toContain("/api/ideas/images/");
    expect(body).toContain("/api/ideas/attachments/");
    expect(body).toContain('"/attachments"');
  });
});

describe("Ideas note images API", () => {
  async function noteId(title = "画像メモ"): Promise<string> {
    return (await createNote(title)).id;
  }

  async function linkImage(note: string, imageId: string) {
    return jsonRequest(`/api/ideas/notes/${note}/images`, "POST", { imageId });
  }

  it("uploads an image, links it, renders the thumbnail, and unlinks it", async () => {
    const id = await noteId();
    const uploaded = await uploadImage();
    expect(uploaded.status).toBe(201);
    const image: { id: string; url: string } = await uploaded.json();

    const linked = await linkImage(id, image.id);
    expect(linked.status).toBe(201);
    const link: { id: string; url: string } = await linked.json();
    expect(link.url).toBe(`/api/images/${image.id}`);

    const rendered = await (await request("/ideas")).text();
    expect(rendered).toContain("idea-card__image");
    expect(rendered).toContain(`/api/images/${image.id}`);
    expect(rendered).toContain(`data-idea-image-remove="${link.id}"`);
    expect(rendered).toContain('loading="lazy"');
    expect(rendered).toContain('decoding="async"');

    expect((await request(`/api/ideas/images/${link.id}`, { method: "DELETE" })).status).toBe(204);
    const afterRemoval = await (await request("/ideas")).text();
    expect(afterRemoval).not.toContain(`/api/images/${image.id}`);
    // The stored blob survives unlinking.
    expect((await request(`/api/images/${image.id}`)).status).toBe(200);
    expect((await request(`/api/ideas/images/${link.id}`, { method: "DELETE" })).status).toBe(404);
  });

  it("rejects unknown notes, unknown images, and missing image ids", async () => {
    const id = await noteId();

    expect((await linkImage("missing", "image-1")).status).toBe(404);
    expect((await linkImage(id, "missing")).status).toBe(400);
    expect((await linkImage(id, "")).status).toBe(400);
    expect((await jsonRequest(`/api/ideas/notes/${id}/images`, "POST", {})).status).toBe(400);
    expect((await request(`/api/ideas/notes/${id}/images`, { method: "POST", body: "not json" })).status).toBe(400);
  });

  it("rejects an attachment beyond the ten image limit", async () => {
    const id = await noteId();
    const uploaded = await uploadImage();
    const image: { id: string } = await uploaded.json();

    for (let index = 0; index < IDEA_MAX_IMAGES; index += 1) {
      expect((await linkImage(id, image.id)).status).toBe(201);
    }

    const overflow = await linkImage(id, image.id);
    expect(overflow.status).toBe(400);
    expect(await overflow.json()).toEqual({ code: "IMAGE_LIMIT_EXCEEDED" });
  });

  it("keeps positions increasing after an unlink", async () => {
    const id = await noteId();
    const first: { id: string } = await (await uploadImage()).json();
    const second: { id: string } = await (await uploadImage()).json();

    const firstLink: { id: string } = await (await linkImage(id, first.id)).json();
    await linkImage(id, second.id);
    await request(`/api/ideas/images/${firstLink.id}`, { method: "DELETE" });

    const relinked = await linkImage(id, first.id);
    expect(relinked.status).toBe(201);

    const rendered = await (await request("/ideas")).text();
    expect(rendered).toContain(`/api/images/${second.id}`);
  });
});

describe("Ideas screen follows the agreed mock (BDD-TM-037)", () => {
  it("does not render the removed filter panel", async () => {
    const html = await (await request("/ideas")).text();

    for (const selector of [
      "data-idea-chips",
      "data-idea-color-filter",
      "data-idea-date-form",
      "data-idea-date-kind",
      "data-idea-sort-field",
      "data-idea-sort-direction",
      "data-idea-saved-searches",
      "data-idea-saved-list",
    ]) {
      expect(html).not.toContain(selector);
    }
    expect(html).not.toContain("保存した検索");
    expect(html).not.toContain("期間");
    expect(html).not.toContain("並び順");
    expect(html).not.toContain("色で絞り込む");
  });

  it("renders the Keep-style composer and search wording", async () => {
    const html = await (await request("/ideas")).text();

    expect(html).toContain("メモを入力...");
    expect(html).not.toContain("メモを取る...");
    expect(html).not.toContain("data-idea-side-new");
    expect(html).toContain('placeholder="メモを検索（タイトル / 本文）"');
    expect(html).toContain('placeholder="タイトル"');
    expect(html).toContain('data-placeholder="メモを入力..."');
    expect(html).toContain("data-idea-composer-pin");
    expect(html).toContain("data-idea-composer-palette");
    expect(html).toContain("data-idea-composer-discard");
    expect(html).toContain("data-idea-composer-close");
    expect(html).not.toContain("data-idea-composer-save");
    expect(html).not.toContain("data-idea-composer-cancel");
    expect(html).toContain('data-idea-composer-palette-menu="true" hidden=""');
  });

  it("shows the search clear control only when a query is present", async () => {
    expect(await (await request("/ideas")).text()).not.toContain("data-idea-search-clear");

    const filtered = await (await request("/ideas?q=memo")).text();
    expect(filtered).toContain("data-idea-search-clear");
    expect(filtered).toContain('value="memo"');
  });
});

describe("Ideas fixed order and removed query params", () => {
  it("orders pinned notes first and then by updated_at descending", async () => {
    await insertNoteAt("old", "古いメモ", "2026-01-01T00:00:00.000Z", "2026-01-01T00:00:00.000Z");
    await insertNoteAt("new", "新しいメモ", "2026-01-02T00:00:00.000Z", "2026-02-01T00:00:00.000Z");
    await insertNoteAt("pinned", "ピン留め", "2026-01-03T00:00:00.000Z", "2026-01-01T00:00:00.000Z", true);

    const notes = await readNotes(await request("/api/ideas/notes"));
    expect(notes.map((note) => note.id)).toEqual(["pinned", "new", "old"]);
  });

  it("ignores removed color, date, and sort query parameters", async () => {
    const red = await createNote("Red", "body", "red");
    const blue = await createNote("Blue", "body", "blue");

    const response = await request("/api/ideas/notes?color=red&dateKind=updated&from=2999-01-01&sort=created:asc");
    expect(response.status).toBe(200);
    expect((await readNotes(response)).map((note) => note.id).sort()).toEqual([blue.id, red.id].sort());
  });
});

describe("Ideas link preview API", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubPreviewFetch(body: string): void {
    vi.stubGlobal(
      "fetch",
      async () => new Response(body, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } }),
    );
  }

  it("fetches and stores the metadata of the first note URL", async () => {
    const note = await createNote("リンク", "参考 https://example.com/post");
    stubPreviewFetch(
      `<meta property="og:title" content="Example post"><meta property="og:description" content="説明"><meta property="og:image" content="https://cdn.example.com/a.png">`,
    );

    const response = await request(`/api/ideas/notes/${note.id}/preview`, { method: "POST" });
    expect(response.status).toBe(200);
    expect(await readNote(response)).toEqual(
      expect.objectContaining({
        id: note.id,
        preview_title: "Example post",
        preview_description: "説明",
        preview_image: "https://cdn.example.com/a.png",
        preview_domain: "example.com",
      }),
    );

    const rendered = await (await request("/ideas")).text();
    const preview = /<a[^>]*class="idea-card__preview"[^>]*>[\s\S]*?<\/a>/.exec(rendered)?.[0] ?? "";
    expect(preview).not.toBe("");
    expect(preview).toContain('href="https://example.com/post"');
    expect(preview).toContain('target="_blank"');
    expect(preview).toContain('rel="noopener noreferrer nofollow"');
    expect(preview).toContain("data-idea-preview");
    expect(preview).toContain("data-idea-link");
    expect(preview).toContain('<span class="idea-card__link">example.com</span>');
    expect(preview.match(/<a /g) ?? []).toHaveLength(1);
  });

  it("rejects a note without a URL and a note with a local URL", async () => {
    const plain = await createNote("URL なし", "本文だけ");
    expect((await request(`/api/ideas/notes/${plain.id}/preview`, { method: "POST" })).status).toBe(400);

    const local = await createNote("ローカル", "http://127.0.0.1/secret");
    expect((await request(`/api/ideas/notes/${local.id}/preview`, { method: "POST" })).status).toBe(400);
    expect((await request("/api/ideas/notes/missing/preview", { method: "POST" })).status).toBe(404);
  });

  it("records nothing when the fetch fails", async () => {
    const note = await createNote("失敗", "https://example.com/down");
    vi.stubGlobal("fetch", async () => {
      throw new Error("down");
    });

    expect((await request(`/api/ideas/notes/${note.id}/preview`, { method: "POST" })).status).toBe(502);
    const listed = await readNotes(await request("/api/ideas/notes"));
    expect(listed[0]?.preview_fetched_at).toBeNull();
    expect(listed[0]?.preview_title).toBeNull();
  });
});

describe("Ideas phase 3 screen controls", () => {
  it("renders the sidebar links without the removed filter panel", async () => {
    const html = await (await request("/ideas")).text();

    expect(html).not.toContain("data-idea-chips");
    expect(html).not.toContain("data-idea-filter-menu");
    expect(html).not.toContain("data-idea-menu");
    expect(html).not.toContain("data-idea-date-form");
    expect(html).not.toContain("data-idea-date-kind");
    expect(html).not.toContain("data-idea-sort-field");
    expect(html).not.toContain("data-idea-saved-searches");
    expect(html).toContain('href="/ideas?filter=pinned"');
    expect(html).toContain('href="/ideas?filter=unpinned"');
    expect(html).not.toContain("data-idea-theme");
    expect(html).not.toContain("data-idea-sort=");
  });

  it("renders non-editable cards with click-to-open detail and hover actions", async () => {
    const note = await createNote("カード操作", "https://example.com/article", "blue");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).not.toContain("data-idea-inline-title");
    expect(html).not.toContain("data-idea-inline-body");
    expect(html).not.toContain("data-idea-detail-open");
    expect(html).toContain("data-idea-pin");
    expect(html).toContain("data-idea-palette");
    expect(html).toContain("data-idea-card-trash");
    expect(html).toContain("data-idea-card-more");
    expect(html).toContain("data-idea-open");
    expect(html).toContain("data-idea-sidebar-toggle");
    const cardActions = /<div class="idea-card__actions"[\s\S]*?<h2 class="idea-card__title">/.exec(html)?.[0] ?? "";
    expect(cardActions).not.toContain("🎨");
    expect(cardActions).not.toContain("🗑");
    expect(cardActions).not.toContain("<path d=\"M16 12V4h1V2H7v2h1v8l-2 2v2h5.8v6h2.4v-6H20v-2z\" fill=");
  });

  it("drops removed parameters from the sidebar links", async () => {
    const html = await (await request("/ideas?q=memo&color=red&sort=created:asc&dateKind=updated&from=2026-01-01")).text();

    expect(html).toContain("q=memo");
    expect(html).not.toContain("color=red");
    expect(html).not.toContain("sort=created");
    expect(html).not.toContain("dateKind=updated");
    expect(html).not.toContain("from=2026-01-01");
  });

  it("serves the phase 3 client hooks in /idea.js without the removed panel", async () => {
    const body = await (await request("/idea.js")).text();

    expect(body).toContain("/preview");
    expect(body).not.toContain("idea-saved-searches:v1");
    expect(body).not.toContain("idea-sort:v1");
    expect(body).not.toContain("idea-theme:v1");
    expect(body).not.toContain("data-idea-date-form");
    expect(body).not.toContain("data-idea-saved-searches");
    expect(body).toContain("data-idea-detail");
  });
});

describe("Ideas inline image paste (BDD-TM-058)", () => {
  it("renders a pasted attachment image inside the card body", async () => {
    const note = await createNote("貼り付けメモ", "前半![](/api/attachments/abc-123)後半", "default");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).toContain('class="idea-card__image"');
    expect(html).toContain('src="/api/attachments/abc-123"');
    expect(html).toContain("前半");
    expect(html).toContain("後半");
  });

  it("keeps a bare image path and a link in the card body", async () => {
    const note = await createNote("素の画像", "/api/attachments/def-456 https://example.com/docs", "default");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).toContain('src="/api/attachments/def-456"');
    expect(html).toContain('href="https://example.com/docs"');
  });
});

describe("Ideas detail dialog (BDD-TM-044)", () => {
  it("renders the Keep-style detail dialog with every editable control", async () => {
    const html = await (await request("/ideas")).text();

    expect(html).toContain("data-idea-detail");
    expect(html).toContain("data-idea-detail-dialog");
    expect(html).toContain("data-idea-detail-title");
    expect(html).toContain("data-idea-detail-body");
    expect(html).toContain("data-idea-detail-pin");
    expect(html).toContain("data-idea-detail-color=");
    expect(html).not.toContain("data-idea-detail-archive");
    expect(html).not.toContain("アーカイブ");
    expect(html).toContain("data-idea-detail-trash");
    expect(html).toContain("data-idea-detail-delete");
    expect(html).toContain("data-idea-detail-close");
  });

  it("gives each card the data the dialog needs to open", async () => {
    const note = await createNote("ダイアログ用", "本文です", "green");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).toContain('data-idea-open');
    expect(html).toContain('data-idea-title="ダイアログ用"');
    expect(html).toContain('data-idea-body="本文です"');
    expect(html).toContain("data-idea-images=");
  });

  it("drops the theme switch and keeps the memo colours fixed", async () => {
    const html = await (await request("/ideas")).text();
    const css = await (await request("/styles.css")).text();

    expect(html).not.toContain("data-idea-theme");
    expect(css).not.toContain('html[data-theme="dark"]');
    expect(css).toMatch(/\.idea-card--default\s*\{\s*background: #2c2e31;/);
    expect(css).toMatch(/\.idea-card--blue\s*\{\s*background: #2c4059;/);
  });
});

describe("Ideas multi-select and bulk actions (BDD-TM-045)", () => {
  it("renders card checkboxes and the bulk action bar", async () => {
    const note = await createNote("選択あり", "", "default");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).toContain("data-idea-select");
    expect(html).toContain("data-idea-bulk-bar");
    expect(html).toContain("data-idea-bulk-trash");
    expect(html).toContain("data-idea-bulk-pin");
    expect(html).toContain("data-idea-bulk-color=");
    expect(html).toContain("data-idea-snackbar");
  });

  it("shows restore and purge instead of color, pin and trash in the trash view", async () => {
    const note = await createNote("ゴミ箱一括");
    await bulk("trash", [note.id]);
    const html = await (await request("/ideas?filter=trash")).text();

    expect(html).toContain("data-idea-bulk-restore");
    expect(html).toContain("data-idea-bulk-purge");
    expect(html).not.toContain("data-idea-bulk-trash");
    expect(html).not.toContain("data-idea-bulk-color=");
    expect(html).not.toContain("data-idea-bulk-pin");
    expect(html).toContain("30日後に自動削除");
    expect(html).not.toContain('data-idea-pin="');
    expect(html).not.toContain('data-idea-palette="');
  });

  it("orders the bulk bar controls for normal and trash views", async () => {
    const normal = await (await request("/ideas")).text();
    expect(normal.indexOf("data-idea-bulk-clear")).toBeLessThan(normal.indexOf("data-idea-bulk-count"));
    expect(normal.indexOf("data-idea-bulk-count")).toBeLessThan(normal.indexOf("data-idea-bulk-color="));
    expect(normal.indexOf("data-idea-bulk-color=")).toBeLessThan(normal.indexOf("data-idea-bulk-pin"));
    expect(normal.indexOf("data-idea-bulk-pin")).toBeLessThan(normal.indexOf("data-idea-bulk-trash"));

    const note = await createNote("ゴミ箱順序");
    await bulk("trash", [note.id]);
    const trash = await (await request("/ideas?filter=trash")).text();
    expect(trash.indexOf("data-idea-bulk-clear")).toBeLessThan(trash.indexOf("data-idea-bulk-count"));
    expect(trash.indexOf("data-idea-bulk-count")).toBeLessThan(trash.indexOf("data-idea-bulk-restore"));
    expect(trash.indexOf("data-idea-bulk-restore")).toBeLessThan(trash.indexOf("data-idea-bulk-purge"));
  });
});

describe("Ideas without labels (BDD-TM-047)", () => {
  it("renders no label UI on the screen", async () => {
    const note = await createNote("ラベルなし");
    const html = await (await request("/ideas")).text();

    expect(html).toContain(`data-idea-id="${note.id}"`);
    expect(html).not.toContain("idea-label-manager");
    expect(html).not.toContain("data-idea-card-label");
    expect(html).not.toContain("data-idea-detail-label-add");
    expect(html).not.toContain("data-idea-composer-labels");
    expect(html).not.toContain("新しいラベル");
  });

  it("returns 404 for every label endpoint", async () => {
    expect((await request("/api/ideas/labels")).status).toBe(404);
    expect((await jsonRequest("/api/ideas/labels", "POST", { name: "x" })).status).toBe(404);
    expect((await jsonRequest("/api/ideas/labels/l1", "PATCH", { name: "x" })).status).toBe(404);
    expect((await request("/api/ideas/labels/l1", { method: "DELETE" })).status).toBe(404);
    const note = await createNote("ラベル API なし");
    expect((await jsonRequest(`/api/ideas/notes/${note.id}/labels`, "POST", { labelIds: [] })).status).toBe(404);
  });
});

describe("Ideas Keep layout (BDD-TM-050)", () => {
  it("uses full-width content, a centered composer, fixed masonry columns, and clamped card bodies", async () => {
    const css = await (await request("/styles.css")).text();

    expect(css).not.toMatch(/\.page--idea\s*\{[^}]*max-width: 1400px/);
    expect(css).toMatch(/\.idea-content\s*\{[^}]*max-width: none/);
    expect(css).not.toMatch(/\.idea-content\s*\{[^}]*max-width: 1120px/);
    expect(css).toMatch(/\.idea-composer\s*\{[^}]*max-width: 600px/);
    expect(css).toMatch(/\.idea-composer\s*\{[^}]*margin: 0 auto/);
    expect(css).toMatch(/\.idea-grid\s*\{[^}]*position: relative/);
    expect(css).toMatch(/\.idea-card__body\s*\{[^}]*max-height: 400px/);
    expect(css).toMatch(/\.idea-card__body\s*\{[^}]*-webkit-line-clamp: 18/);
    expect(css).not.toMatch(/\.idea-card\s*\{[^}]*overflow: hidden/);
    expect(css).not.toContain("columns: 3;");
    expect(css).not.toContain("columns: 4;");
  });

  it("renders the search in the topbar, removes the Ideas heading, and keeps the sidebar at the page edge", async () => {
    const html = await (await request("/ideas")).text();
    const topbar = html.slice(html.indexOf("<header"), html.indexOf("</header>"));
    const main = html.slice(html.indexOf("<main"));

    expect(topbar).toContain("data-idea-search");
    expect(topbar).toContain("data-idea-sidebar-toggle");
    expect(topbar).toContain("data-idea-bulk-bar");
    expect(main).not.toContain("data-idea-search");
    expect(main).not.toContain("data-idea-bulk-bar");
    expect(main).not.toContain("<h1 class=\"page-title\">Ideas</h1>");
    expect(main).toContain("data-idea-sidebar");
    expect(main).toContain("data-idea-composer");
    expect(main).toContain("data-idea-grid");
  });
});
