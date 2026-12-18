import type { D1Database } from "@cloudflare/workers-types";
import { changeIdeaNoteColor, changeIdeaNotePinned, isIdeaColor, isIdeaImage } from "../idea";
import type {
  IdeaColor,
  IdeaImage,
  IdeaNote,
  IdeaNoteCounts,
  IdeaNoteQuery,
  IdeaPreviewFields,
} from "../idea";
import type { IdeaAttachment } from "../idea-attachment";
import { isIdeaAttachment } from "../idea-attachment";
import { err, ok } from "../task";
import { isRecord } from "../task";
import type { Result } from "../task";
import { loadIdeaBoard } from "./idea-board-repository";
import type { IdeaRepository, IdeaRepositoryError } from "./idea-repository";
import { changes, runMutation } from "./d1-changes";

const NOTE_COLUMNS =
  "id, owner_id, title, body, color, pinned, created_at, updated_at, preview_title, preview_description, preview_image, preview_domain, preview_fetched_at";
const NOTE_WRITE_COLUMNS =
  "id, owner_id, title, body, color, pinned, created_at, updated_at, preview_title, preview_description, preview_image, preview_domain, preview_fetched_at";
const IDEAS_SELECT = `SELECT ${NOTE_COLUMNS}, NULL AS deleted_at FROM ideas`;
const TRASH_SELECT = `SELECT ${NOTE_COLUMNS}, deleted_at FROM ideas_trash`;
const IDEA_IMAGE_COLUMNS = "id, note_id, owner_id, image_id, position, created_at";
const IDEA_IMAGE_SELECT = `SELECT ${IDEA_IMAGE_COLUMNS} FROM idea_images`;
const IDEA_ATTACHMENT_COLUMNS =
  "id, owner_id, note_id, position, kind, name, content_type, bytes, r2_key, sha256, preview, created_at, deleted_at";
const IDEA_ATTACHMENT_SELECT = `SELECT ${IDEA_ATTACHMENT_COLUMNS} FROM idea_attachments`;
/** 一覧系クエリの共通上限。 */
const IDEA_ROW_LIMIT = 50;
// 一覧の最大200件 × メモあたりの画像/添付上限10件。上限変更時はここも合わせる。
const IDEA_BATCH_ROW_LIMIT = 2000;
const IDEA_BULK_LIMIT = 50;
const IDEA_TRASH_PURGE_LIMIT = 200;

const NULLABLE_NOTE_COLUMNS = [
  "deleted_at",
  "preview_title",
  "preview_description",
  "preview_image",
  "preview_domain",
  "preview_fetched_at",
] as const;

type NullableNoteColumns = { deleted_at: string | null } & IdeaPreviewFields;

function isNullableText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function hasNullableNoteColumns(value: Record<string, unknown>): value is Record<string, unknown> & NullableNoteColumns {
  return NULLABLE_NOTE_COLUMNS.every((column) => isNullableText(value[column]));
}

export function toIdeaNote(value: unknown): IdeaNote | undefined {
  if (!isRecord(value)) return undefined;
  const { id, owner_id, title, body, color, pinned, created_at, updated_at } = value;
  if (
    typeof id !== "string" ||
    typeof owner_id !== "string" ||
    typeof title !== "string" ||
    typeof body !== "string" ||
    !isIdeaColor(color) ||
    (pinned !== 0 && pinned !== 1) ||
    typeof created_at !== "string" ||
    typeof updated_at !== "string"
  ) {
    return undefined;
  }
  if (!hasNullableNoteColumns(value)) return undefined;
  const {
    deleted_at,
    preview_title,
    preview_description,
    preview_image,
    preview_domain,
    preview_fetched_at,
  } = value;
  return {
    id,
    owner_id,
    title,
    body,
    color,
    pinned: pinned === 1,
    created_at,
    updated_at,
    deleted_at,
    preview_title,
    preview_description,
    preview_image,
    preview_domain,
    preview_fetched_at,
  };
}

export function toIdeaImage(value: unknown): IdeaImage | undefined {
  return isIdeaImage(value) ? value : undefined;
}

export function toIdeaAttachment(value: unknown): IdeaAttachment | undefined {
  return isIdeaAttachment(value) ? value : undefined;
}

function readCount(row: Record<string, unknown> | null, key: string): number {
  const value = row?.[key];
  return typeof value === "number" ? value : 0;
}

function toIdeaNoteCounts(row: Record<string, unknown> | null): IdeaNoteCounts {
  return {
    notes: readCount(row, "notes"),
    pinned: readCount(row, "pinned"),
    unpinned: readCount(row, "unpinned"),
    trash: readCount(row, "trash"),
  };
}

/** Deletes/mutates one row and reports NOT_FOUND when nothing changed. */
function runMutationNotFound(
  db: D1Database,
  sql: string,
  args: readonly unknown[],
): Promise<Result<null, IdeaRepositoryError>> {
  return runMutation(db, sql, args, { code: "NOT_FOUND" });
}

export function createD1IdeaRepository(db: D1Database): IdeaRepository {
  return {
    loadBoard: (owner_id, query) =>
      loadIdeaBoard({
        notes: () => listNotes(db, owner_id, query),
        counts: () => countNotes(db, owner_id),
        images: (noteIds) => listImagesByNoteIds(db, noteIds, owner_id),
        attachments: (noteIds) => listAttachmentsByNoteIds(db, noteIds, owner_id),
      }),
    list: (owner_id, query) => listNotes(db, owner_id, query),
    counts: (owner_id) => countNotes(db, owner_id),
    find: (id, owner_id) => findNoteBySelect(db, IDEAS_SELECT, true, id, owner_id),
    findTrash: (id, owner_id) => findNoteBySelect(db, TRASH_SELECT, false, id, owner_id),
    insert: (note) => insertNote(db, note),
    update: (note) => updateNote(db, note),
    remove: (id, owner_id) =>
      bulkTrash(db, [id], owner_id, true).then((result) => (result.ok ? ok(null) : result)),
    bulkUpdateColor: (ids, owner_id, color) => bulkUpdateColor(db, ids, owner_id, color),
    bulkPin: (ids, owner_id, pinned) => bulkPin(db, ids, owner_id, pinned),
    bulkRemove: (ids, owner_id) =>
      bulkTrash(db, ids, owner_id, true).then((result) => (result.ok ? ok(null) : result)),
    bulkTrash: (ids, owner_id, deleted) => bulkTrash(db, ids, owner_id, deleted),
    purge: (ids, owner_id) => purgeNotes(db, ids, owner_id),
    listExpiredTrash: (owner_id, cutoff) => listExpiredTrash(db, owner_id, cutoff),
    listImages: (note_id, owner_id) => listImages(db, note_id, owner_id),
    listImagesByNoteIds: (note_ids, owner_id) => listImagesByNoteIds(db, note_ids, owner_id),
    referencesImage: (image_id, owner_id) => referencesImage(db, image_id, owner_id),
    insertImage: (link) => insertImage(db, link),
    removeImage: (id, owner_id) => runMutationNotFound(db, "DELETE FROM idea_images WHERE id = ? AND owner_id = ?", [id, owner_id]),
    countImages: (note_id, owner_id) => countOwnedRows(db, "idea_images", "", note_id, owner_id),
    listAttachments: (note_id, owner_id) => listAttachments(db, note_id, owner_id),
    listAttachmentsByNoteIds: (note_ids, owner_id) => listAttachmentsByNoteIds(db, note_ids, owner_id),
    insertAttachment: (attachment) => insertAttachment(db, attachment),
    removeAttachment: (id, owner_id) =>
      runMutationNotFound(db, "UPDATE idea_attachments SET deleted_at = ? WHERE id = ? AND owner_id = ? AND deleted_at IS NULL", [
        new Date().toISOString(),
        id,
        owner_id,
      ]),
    countAttachments: (note_id, owner_id) =>
      countOwnedRows(db, "idea_attachments", " AND deleted_at IS NULL", note_id, owner_id),
    findAttachment: (id, owner_id) => findAttachment(db, id, owner_id),
    updateAttachmentPreview: (id, owner_id, preview) =>
      runMutationNotFound(
        db,
        "UPDATE idea_attachments SET preview = ? WHERE id = ? AND owner_id = ? AND deleted_at IS NULL",
        [preview, id, owner_id],
      ),
  };
}

type SqlQuery = { sql: string; bindings: unknown[] };

function escapeLike(text: string): string {
  return text.replace(/[\\%_]/g, "\\$&");
}

function activeViewClauses(filter: IdeaNoteQuery["filter"]): string[] {
  const clauses = ["archived_at IS NULL"];
  if (filter === "pinned") clauses.push("pinned = 1");
  if (filter === "unpinned") clauses.push("pinned = 0");
  return clauses;
}

function filterClauses(owner_id: string, query: IdeaNoteQuery): SqlQuery {
  const filter = query.filter ?? "notes";
  const clauses = ["owner_id = ?"];
  const bindings: unknown[] = [owner_id];
  if (filter !== "trash") clauses.push(...activeViewClauses(filter));
  const text = query.text?.trim() ?? "";
  if (text !== "") {
    const pattern = `%${escapeLike(text)}%`;
    clauses.push("(title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\')");
    bindings.push(pattern, pattern);
  }
  return { sql: `WHERE ${clauses.join(" AND ")}`, bindings };
}

function notesFromRows(rows: readonly unknown[]): IdeaNote[] {
  return rows.map(toIdeaNote).filter((note): note is IdeaNote => note !== undefined);
}

async function listNotes(
  db: D1Database,
  owner_id: string,
  query: IdeaNoteQuery | undefined,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const filter = filterClauses(owner_id, query ?? {});
  const select = (query?.filter ?? "notes") === "trash" ? TRASH_SELECT : IDEAS_SELECT;
  const result = await db
    .prepare(`${select} ${filter.sql} ORDER BY pinned DESC, updated_at DESC, id ASC LIMIT 200`)
    .bind(...filter.bindings)
    .all<Record<string, unknown>>();
  return ok(notesFromRows(result.results));
}

async function countNotes(db: D1Database, owner_id: string): Promise<Result<IdeaNoteCounts, IdeaRepositoryError>> {
  const row = await db
    .prepare(
      `SELECT
        COALESCE(SUM(CASE WHEN archived_at IS NULL THEN 1 ELSE 0 END), 0) AS notes,
        COALESCE(SUM(CASE WHEN archived_at IS NULL AND pinned = 1 THEN 1 ELSE 0 END), 0) AS pinned,
        COALESCE(SUM(CASE WHEN archived_at IS NULL AND pinned = 0 THEN 1 ELSE 0 END), 0) AS unpinned,
        COALESCE((SELECT COUNT(*) FROM ideas_trash WHERE owner_id = ?), 0) AS trash
      FROM ideas WHERE owner_id = ?`,
    )
    .bind(owner_id, owner_id)
    .first<Record<string, unknown>>();
  return ok(toIdeaNoteCounts(row));
}

async function findNoteBySelect(
  db: D1Database,
  select: string,
  activeOnly: boolean,
  id: string,
  owner_id: string,
): Promise<Result<IdeaNote | undefined, IdeaRepositoryError>> {
  const archived = activeOnly ? " AND archived_at IS NULL" : "";
  const row = await db
    .prepare(`${select} WHERE id = ? AND owner_id = ?${archived}`)
    .bind(id, owner_id)
    .first<Record<string, unknown>>();
  return ok(row === null ? undefined : toIdeaNote(row));
}

async function insertNote(db: D1Database, note: IdeaNote): Promise<Result<IdeaNote, IdeaRepositoryError>> {
  await db
    .prepare(`INSERT INTO ideas (${NOTE_WRITE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      note.id,
      note.owner_id,
      note.title,
      note.body,
      note.color,
      note.pinned ? 1 : 0,
      note.created_at,
      note.updated_at,
      note.preview_title,
      note.preview_description,
      note.preview_image,
      note.preview_domain,
      note.preview_fetched_at,
    )
    .run();
  return ok(note);
}

async function updateNote(db: D1Database, note: IdeaNote): Promise<Result<IdeaNote, IdeaRepositoryError>> {
  const result = await db
    .prepare(
      "UPDATE ideas SET title = ?, body = ?, color = ?, pinned = ?, updated_at = ?, preview_title = ?, preview_description = ?, preview_image = ?, preview_domain = ?, preview_fetched_at = ? WHERE id = ? AND owner_id = ? AND archived_at IS NULL",
    )
    .bind(note.title, note.body, note.color, note.pinned ? 1 : 0, note.updated_at, note.preview_title, note.preview_description, note.preview_image, note.preview_domain, note.preview_fetched_at, note.id, note.owner_id)
    .run();
  return changes(result) === 0 ? err({ code: "NOT_FOUND" }) : ok(note);
}

function orderedBy<T extends { id: string }>(items: readonly T[], ids: readonly string[]): T[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  const ordered: T[] = [];
  for (const id of ids) {
    const item = byId.get(id);
    if (item !== undefined) ordered.push(item);
  }
  return ordered;
}

async function findNotesByIds(
  db: D1Database,
  select: string,
  activeOnly: boolean,
  ids: readonly string[],
  owner_id: string,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const placeholders = ids.map(() => "?").join(", ");
  const archived = activeOnly ? " AND archived_at IS NULL" : "";
  const result = await db
    .prepare(`${select} WHERE owner_id = ?${archived} AND id IN (${placeholders}) LIMIT ${IDEA_BULK_LIMIT}`)
    .bind(owner_id, ...ids)
    .all<Record<string, unknown>>();
  const found = notesFromRows(result.results);
  return found.length === ids.length ? ok(orderedBy(found, ids)) : err({ code: "NOT_FOUND" });
}

type BulkValue = string | number | null;
type BulkChange = (notes: readonly IdeaNote[], updated_at: string) => IdeaNote[];

async function runBulkChange(
  db: D1Database,
  ids: readonly string[],
  owner_id: string,
  sql: string,
  value: (updated_at: string) => BulkValue,
  change: BulkChange,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const current = await findNotesByIds(db, IDEAS_SELECT, true, ids, owner_id);
  if (!current.ok) return current;
  const updated_at = new Date().toISOString();
  const bound = value(updated_at);
  const results = await db.batch(ids.map((id) => db.prepare(sql).bind(bound, updated_at, id, owner_id)));
  if (results.some((result) => changes(result) === 0)) return err({ code: "NOT_FOUND" });
  return ok(change(current.value, updated_at));
}

async function bulkUpdateColor(
  db: D1Database,
  ids: readonly string[],
  owner_id: string,
  color: IdeaColor,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  return runBulkChange(
    db,
    ids,
    owner_id,
    "UPDATE ideas SET color = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND archived_at IS NULL",
    () => color,
    (notes, updated_at) => notes.map((note) => changeIdeaNoteColor(note, color, updated_at)),
  );
}

async function bulkPin(
  db: D1Database,
  ids: readonly string[],
  owner_id: string,
  pinned: boolean,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  return runBulkChange(
    db,
    ids,
    owner_id,
    "UPDATE ideas SET pinned = ?, updated_at = ? WHERE id = ? AND owner_id = ? AND archived_at IS NULL",
    () => (pinned ? 1 : 0),
    (notes, updated_at) => notes.map((note) => changeIdeaNotePinned(note, pinned, updated_at)),
  );
}

const TRASH_INSERT_SQL = `INSERT INTO ideas_trash (${NOTE_WRITE_COLUMNS}, deleted_at)
SELECT ${NOTE_COLUMNS}, ? FROM ideas WHERE id = ? AND owner_id = ? AND archived_at IS NULL`;
const TRASH_DELETE_SQL = "DELETE FROM ideas WHERE id = ? AND owner_id = ?";
const RESTORE_INSERT_SQL = `INSERT INTO ideas (${NOTE_WRITE_COLUMNS})
SELECT ${NOTE_COLUMNS} FROM ideas_trash WHERE id = ? AND owner_id = ?`;
const RESTORE_DELETE_SQL = "DELETE FROM ideas_trash WHERE id = ? AND owner_id = ?";

async function bulkTrash(
  db: D1Database,
  ids: readonly string[],
  owner_id: string,
  toTrash: boolean,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const current = toTrash
    ? await findNotesByIds(db, IDEAS_SELECT, true, ids, owner_id)
    : await findNotesByIds(db, TRASH_SELECT, false, ids, owner_id);
  if (!current.ok) return current;
  const deleted_at = new Date().toISOString();
  const statements = toTrash
    ? ids.flatMap((id) => [
        db.prepare(TRASH_INSERT_SQL).bind(deleted_at, id, owner_id),
        db.prepare(TRASH_DELETE_SQL).bind(id, owner_id),
      ])
    : ids.flatMap((id) => [
        db.prepare(RESTORE_INSERT_SQL).bind(id, owner_id),
        db.prepare(RESTORE_DELETE_SQL).bind(id, owner_id),
      ]);
  const results = await db.batch(statements);
  for (let index = 0; index < ids.length; index += 1) {
    if (changes(results[index * 2] ?? {}) === 0 || changes(results[index * 2 + 1] ?? {}) === 0) return err({ code: "NOT_FOUND" });
  }
  return ok(current.value.map((note) => ({ ...note, deleted_at: toTrash ? deleted_at : null })));
}

async function hasActiveNote(db: D1Database, ids: readonly string[], owner_id: string): Promise<boolean> {
  if (ids.length === 0) return false;
  const placeholders = ids.map(() => "?").join(", ");
  const row = await db
    .prepare(`SELECT COUNT(*) AS total FROM ideas WHERE owner_id = ? AND archived_at IS NULL AND id IN (${placeholders})`)
    .bind(owner_id, ...ids)
    .first<{ total: number }>();
  return (row?.total ?? 0) > 0;
}

async function purgeNotes(
  db: D1Database,
  ids: readonly string[],
  owner_id: string,
): Promise<Result<null, IdeaRepositoryError>> {
  const current = await findNotesByIds(db, TRASH_SELECT, false, ids, owner_id);
  if (!current.ok) {
    return (await hasActiveNote(db, ids, owner_id)) ? err({ code: "INVALID_STATE" }) : err({ code: "NOT_FOUND" });
  }
  const statements = ids.flatMap((id) => [
    db.prepare("DELETE FROM idea_images WHERE note_id = ? AND owner_id = ?").bind(id, owner_id),
    db.prepare("DELETE FROM idea_attachments WHERE note_id = ? AND owner_id = ?").bind(id, owner_id),
    db.prepare("DELETE FROM ideas_trash WHERE id = ? AND owner_id = ?").bind(id, owner_id),
  ]);
  const results = await db.batch(statements);
  for (let index = 0; index < ids.length; index += 1) {
    if (changes(results[index * 3 + 2] ?? {}) === 0) return err({ code: "NOT_FOUND" });
  }
  return ok(null);
}

async function listExpiredTrash(
  db: D1Database,
  owner_id: string,
  cutoff: string,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const result = await db
    .prepare(
      `${TRASH_SELECT} WHERE owner_id = ? AND deleted_at <= ? ORDER BY deleted_at ASC, id ASC LIMIT ${IDEA_TRASH_PURGE_LIMIT}`,
    )
    .bind(owner_id, cutoff)
    .all<Record<string, unknown>>();
  return ok(notesFromRows(result.results));
}

/** 呼び出し元の SQL に LIMIT 句は無く、ここで上限を付ける。 */
async function listOwnedRows(
  db: D1Database,
  sql: string,
  note_id: string,
  owner_id: string,
): Promise<Record<string, unknown>[]> {
  const result = await db
    .prepare(`${sql} LIMIT ${IDEA_ROW_LIMIT}`)
    .bind(note_id, owner_id)
    .all<Record<string, unknown>>();
  return result.results;
}

async function countOwnedRows(
  db: D1Database,
  table: string,
  filter: string,
  note_id: string,
  owner_id: string,
): Promise<Result<number, IdeaRepositoryError>> {
  const row = await db
    .prepare(`SELECT COUNT(*) AS total FROM ${table} WHERE note_id = ? AND owner_id = ?${filter}`)
    .bind(note_id, owner_id)
    .first<{ total: number }>();
  return ok(row === null ? 0 : row.total);
}

async function listImages(
  db: D1Database,
  note_id: string,
  owner_id: string,
): Promise<Result<IdeaImage[], IdeaRepositoryError>> {
  const rows = await listOwnedRows(
    db,
    `${IDEA_IMAGE_SELECT} WHERE note_id = ? AND owner_id = ? ORDER BY position ASC, id ASC`,
    note_id,
    owner_id,
  );
  return ok(rows.map(toIdeaImage).filter((link): link is IdeaImage => link !== undefined));
}

async function listImagesByNoteIds(
  db: D1Database,
  note_ids: readonly string[],
  owner_id: string,
): Promise<Result<IdeaImage[], IdeaRepositoryError>> {
  if (note_ids.length === 0) return ok([]);
  const result = await db
    .prepare(
      `${IDEA_IMAGE_SELECT} WHERE owner_id = ? AND note_id IN (SELECT value FROM json_each(?)) ORDER BY note_id ASC, position ASC, id ASC LIMIT ${IDEA_BATCH_ROW_LIMIT}`,
    )
    .bind(owner_id, JSON.stringify(note_ids))
    .all<Record<string, unknown>>();
  return ok(result.results.map(toIdeaImage).filter((link): link is IdeaImage => link !== undefined));
}

async function referencesImage(
  db: D1Database,
  image_id: string,
  owner_id: string,
): Promise<Result<boolean, IdeaRepositoryError>> {
  const token = `/api/images/${image_id}`;
  const pattern = `%${escapeLike(token)}%`;
  const row = await db
    .prepare(
      `SELECT (
        EXISTS(SELECT 1 FROM ideas WHERE owner_id = ? AND archived_at IS NULL AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\'))
        OR EXISTS(SELECT 1 FROM ideas_trash WHERE owner_id = ? AND (title LIKE ? ESCAPE '\\' OR body LIKE ? ESCAPE '\\'))
        OR EXISTS(SELECT 1 FROM idea_images WHERE owner_id = ? AND image_id = ?)
      ) AS referenced`,
    )
    .bind(owner_id, pattern, pattern, owner_id, pattern, pattern, owner_id, image_id)
    .first<{ referenced: number }>();
  return ok(row?.referenced === 1);
}

async function insertImage(db: D1Database, link: IdeaImage): Promise<Result<IdeaImage, IdeaRepositoryError>> {
  await db
    .prepare(`INSERT INTO idea_images (${IDEA_IMAGE_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(link.id, link.note_id, link.owner_id, link.image_id, link.position, link.created_at)
    .run();
  return ok(link);
}

async function listAttachments(
  db: D1Database,
  note_id: string,
  owner_id: string,
): Promise<Result<IdeaAttachment[], IdeaRepositoryError>> {
  const rows = await listOwnedRows(
    db,
    `${IDEA_ATTACHMENT_SELECT} WHERE note_id = ? AND owner_id = ? AND deleted_at IS NULL ORDER BY position ASC, id ASC`,
    note_id,
    owner_id,
  );
  return ok(rows.map(toIdeaAttachment).filter((attachment): attachment is IdeaAttachment => attachment !== undefined));
}

async function listAttachmentsByNoteIds(
  db: D1Database,
  note_ids: readonly string[],
  owner_id: string,
): Promise<Result<IdeaAttachment[], IdeaRepositoryError>> {
  if (note_ids.length === 0) return ok([]);
  const result = await db
    .prepare(
      `${IDEA_ATTACHMENT_SELECT} WHERE owner_id = ? AND note_id IN (SELECT value FROM json_each(?)) AND deleted_at IS NULL ORDER BY note_id ASC, position ASC, id ASC LIMIT ${IDEA_BATCH_ROW_LIMIT}`,
    )
    .bind(owner_id, JSON.stringify(note_ids))
    .all<Record<string, unknown>>();
  return ok(
    result.results
      .map(toIdeaAttachment)
      .filter((attachment): attachment is IdeaAttachment => attachment !== undefined),
  );
}

async function insertAttachment(
  db: D1Database,
  attachment: IdeaAttachment,
): Promise<Result<IdeaAttachment, IdeaRepositoryError>> {
  await db
    .prepare(`INSERT INTO idea_attachments (${IDEA_ATTACHMENT_COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .bind(
      attachment.id,
      attachment.owner_id,
      attachment.note_id,
      attachment.position,
      attachment.kind,
      attachment.name,
      attachment.content_type,
      attachment.bytes,
      attachment.r2_key,
      attachment.sha256,
      attachment.preview,
      attachment.created_at,
      attachment.deleted_at,
    )
    .run();
  return ok(attachment);
}

async function findAttachment(
  db: D1Database,
  id: string,
  owner_id: string,
): Promise<Result<IdeaAttachment | undefined, IdeaRepositoryError>> {
  const row = await db
    .prepare(`${IDEA_ATTACHMENT_SELECT} WHERE id = ? AND owner_id = ? AND deleted_at IS NULL`)
    .bind(id, owner_id)
    .first<Record<string, unknown>>();
  return ok(row === null ? undefined : toIdeaAttachment(row));
}
