import { changeIdeaNoteColor, changeIdeaNotePinned, filterIdeaNotes, isDeleted, sortIdeaNotes } from "../idea";
import type { IdeaColor, IdeaNoteCounts, IdeaImage, IdeaNote, IdeaNoteQuery } from "../idea";
import type { IdeaAttachment, IdeaAttachmentPreview } from "../idea-attachment";
import { err, ok } from "../task";
import type { Result } from "../task";
import { loadIdeaBoard } from "../repository/idea-board-repository";
import type { IdeaRepository, IdeaRepositoryError } from "../repository/idea-repository";

export function createMemoryIdeaRepository(
  initialNotes: readonly IdeaNote[] = [],
  initialImages: readonly IdeaImage[] = [],
  initialAttachments: readonly IdeaAttachment[] = [],
): IdeaRepository {
  const notes = new Map(initialNotes.filter((note) => !isDeleted(note)).map((note) => [note.id, note]));
  const trash = new Map(initialNotes.filter(isDeleted).map((note) => [note.id, note]));
  const images = new Map(initialImages.map((image) => [image.id, image]));
  const attachments = new Map(initialAttachments.map((attachment) => [attachment.id, attachment]));

  return {
    loadBoard: (owner_id, query) =>
      loadIdeaBoard({
        notes: () => listNotes(notes, trash, owner_id, query),
        counts: () => countNotes(notes, trash, owner_id),
        images: (noteIds) => listImagesByNoteIds(images, noteIds, owner_id),
        attachments: (noteIds) => listAttachmentsByNoteIds(attachments, noteIds, owner_id),
      }),
    list: (owner_id, query) => listNotes(notes, trash, owner_id, query),
    counts: (owner_id) => countNotes(notes, trash, owner_id),
    find: (id, owner_id) => findNote(notes, id, owner_id),
    findTrash: (id, owner_id) => findTrashNote(trash, id, owner_id),
    insert: (note) => insertNote(notes, note),
    update: (note) => updateNote(notes, note),
    remove: (id, owner_id) => bulkTrash(notes, trash, [id], owner_id, true).then((result) => (result.ok ? ok(null) : result)),
    bulkUpdateColor: (ids, owner_id, color) => bulkChange(notes, ids, owner_id, { kind: "color", color }),
    bulkPin: (ids, owner_id, pinned) => bulkChange(notes, ids, owner_id, { kind: "pin", pinned }),
    bulkRemove: (ids, owner_id) => bulkTrash(notes, trash, ids, owner_id, true).then((result) => (result.ok ? ok(null) : result)),
    bulkTrash: (ids, owner_id, deleted) => bulkTrash(notes, trash, ids, owner_id, deleted),
    purge: (ids, owner_id) => purgeNotes(notes, trash, images, attachments, ids, owner_id),
    listExpiredTrash: (owner_id, cutoff) => listExpiredTrash(trash, owner_id, cutoff),
    listImages: (note_id, owner_id) => listImages(images, note_id, owner_id),
    listImagesByNoteIds: (note_ids, owner_id) => listImagesByNoteIds(images, note_ids, owner_id),
    referencesImage: (image_id, owner_id) => referencesImage(notes, trash, images, image_id, owner_id),
    insertImage: (link) => insertImage(images, link),
    removeImage: (id, owner_id) => removeImage(images, id, owner_id),
    countImages: (note_id, owner_id) => countImages(images, note_id, owner_id),
    listAttachments: (note_id, owner_id) => listAttachments(attachments, note_id, owner_id),
    listAttachmentsByNoteIds: (note_ids, owner_id) =>
      listAttachmentsByNoteIds(attachments, note_ids, owner_id),
    insertAttachment: (attachment) => insertAttachment(attachments, attachment),
    removeAttachment: (id, owner_id) => removeAttachment(attachments, id, owner_id),
    countAttachments: (note_id, owner_id) => countAttachments(attachments, note_id, owner_id),
    findAttachment: (id, owner_id) => findAttachment(attachments, id, owner_id),
    updateAttachmentPreview: (id, owner_id, preview) => updateAttachmentPreview(attachments, id, owner_id, preview),
  };
}

function ownedNotes(map: Map<string, IdeaNote>, owner_id: string): IdeaNote[] {
  return [...map.values()].filter((note) => note.owner_id === owner_id);
}

function toIdeaNoteCounts(active: readonly IdeaNote[], trashed: readonly IdeaNote[]): IdeaNoteCounts {
  return {
    notes: active.length,
    pinned: active.filter((note) => note.pinned).length,
    unpinned: active.filter((note) => !note.pinned).length,
    trash: trashed.length,
  };
}

async function listNotes(
  notes: Map<string, IdeaNote>,
  trash: Map<string, IdeaNote>,
  owner_id: string,
  query: IdeaNoteQuery | undefined,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const filter = query?.filter ?? "notes";
  const source = filter === "trash" ? ownedNotes(trash, owner_id) : ownedNotes(notes, owner_id);
  return ok(sortIdeaNotes(filterIdeaNotes(source, query ?? {})));
}

async function countNotes(
  notes: Map<string, IdeaNote>,
  trash: Map<string, IdeaNote>,
  owner_id: string,
): Promise<Result<IdeaNoteCounts, IdeaRepositoryError>> {
  return ok(toIdeaNoteCounts(ownedNotes(notes, owner_id), ownedNotes(trash, owner_id)));
}

async function findNote(
  notes: Map<string, IdeaNote>,
  id: string,
  owner_id: string,
): Promise<Result<IdeaNote | undefined, IdeaRepositoryError>> {
  const note = notes.get(id);
  return ok(note !== undefined && note.owner_id === owner_id ? note : undefined);
}

async function findTrashNote(
  trash: Map<string, IdeaNote>,
  id: string,
  owner_id: string,
): Promise<Result<IdeaNote | undefined, IdeaRepositoryError>> {
  const note = trash.get(id);
  return ok(note !== undefined && note.owner_id === owner_id ? note : undefined);
}

async function insertNote(notes: Map<string, IdeaNote>, note: IdeaNote): Promise<Result<IdeaNote, IdeaRepositoryError>> {
  notes.set(note.id, note);
  return ok(note);
}

async function updateNote(notes: Map<string, IdeaNote>, note: IdeaNote): Promise<Result<IdeaNote, IdeaRepositoryError>> {
  const current = notes.get(note.id);
  if (current === undefined || current.owner_id !== note.owner_id) return err({ code: "NOT_FOUND" });
  notes.set(note.id, note);
  return ok(note);
}

function selectedNotes(map: Map<string, IdeaNote>, ids: readonly string[], owner_id: string): IdeaNote[] | null {
  const selected: IdeaNote[] = [];
  for (const id of ids) {
    const note = map.get(id);
    if (note === undefined || note.owner_id !== owner_id) return null;
    selected.push(note);
  }
  return selected;
}

type BulkChange = { kind: "color"; color: IdeaColor } | { kind: "pin"; pinned: boolean };

function applyBulkChange(note: IdeaNote, change: BulkChange, updated_at: string): IdeaNote {
  if (change.kind === "color") return changeIdeaNoteColor(note, change.color, updated_at);
  return changeIdeaNotePinned(note, change.pinned, updated_at);
}

async function bulkChange(
  notes: Map<string, IdeaNote>,
  ids: readonly string[],
  owner_id: string,
  change: BulkChange,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const selected = selectedNotes(notes, ids, owner_id);
  if (selected === null) return err({ code: "NOT_FOUND" });
  const updated_at = new Date().toISOString();
  const changed = selected.map((note) => applyBulkChange(note, change, updated_at));
  changed.forEach((note) => notes.set(note.id, note));
  return ok(changed);
}

async function bulkTrash(
  notes: Map<string, IdeaNote>,
  trash: Map<string, IdeaNote>,
  ids: readonly string[],
  owner_id: string,
  deleted: boolean,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const selected = selectedNotes(deleted ? notes : trash, ids, owner_id);
  if (selected === null) return err({ code: "NOT_FOUND" });
  const deleted_at = new Date().toISOString();
  const changed = selected.map((note) => ({ ...note, deleted_at: deleted ? deleted_at : null }));
  for (const note of selected) {
    (deleted ? notes : trash).delete(note.id);
    (deleted ? trash : notes).set(note.id, changed.find((item) => item.id === note.id) ?? note);
  }
  return ok(changed);
}

function dropNoteLinks(
  images: Map<string, IdeaImage>,
  attachments: Map<string, IdeaAttachment>,
  selected: readonly IdeaNote[],
): void {
  for (const note of selected) {
    for (const image of images.values()) {
      if (image.note_id === note.id) images.delete(image.id);
    }
    for (const attachment of attachments.values()) {
      if (attachment.note_id === note.id) attachments.delete(attachment.id);
    }
  }
}

async function purgeNotes(
  notes: Map<string, IdeaNote>,
  trash: Map<string, IdeaNote>,
  images: Map<string, IdeaImage>,
  attachments: Map<string, IdeaAttachment>,
  ids: readonly string[],
  owner_id: string,
): Promise<Result<null, IdeaRepositoryError>> {
  const selected = selectedNotes(trash, ids, owner_id);
  if (selected === null) {
    const active = selectedNotes(notes, ids, owner_id);
    return active !== null ? err({ code: "INVALID_STATE" }) : err({ code: "NOT_FOUND" });
  }
  dropNoteLinks(images, attachments, selected);
  selected.forEach((note) => trash.delete(note.id));
  return ok(null);
}

async function listExpiredTrash(
  trash: Map<string, IdeaNote>,
  owner_id: string,
  cutoff: string,
): Promise<Result<IdeaNote[], IdeaRepositoryError>> {
  const expired = ownedNotes(trash, owner_id)
    .filter((note) => note.deleted_at !== null && note.deleted_at <= cutoff)
    .sort((left, right) => (left.deleted_at ?? "").localeCompare(right.deleted_at ?? "") || left.id.localeCompare(right.id));
  return ok(expired);
}

function ownedImages(images: Map<string, IdeaImage>, note_id: string, owner_id: string): IdeaImage[] {
  return [...images.values()]
    .filter((image) => image.note_id === note_id && image.owner_id === owner_id)
    .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id));
}

async function listImages(
  images: Map<string, IdeaImage>,
  note_id: string,
  owner_id: string,
): Promise<Result<IdeaImage[], IdeaRepositoryError>> {
  return ok(ownedImages(images, note_id, owner_id));
}

type OrderedNoteItem = { id: string; owner_id: string; note_id: string; position: number };

function compareNoteItems(left: OrderedNoteItem, right: OrderedNoteItem): number {
  return (
    left.note_id.localeCompare(right.note_id) ||
    left.position - right.position ||
    left.id.localeCompare(right.id)
  );
}

function itemsByNoteIds<T extends OrderedNoteItem>(
  items: Map<string, T>,
  note_ids: readonly string[],
  owner_id: string,
  include: (item: T) => boolean = () => true,
): T[] {
  const ids = new Set(note_ids);
  return [...items.values()]
    .filter((item) => item.owner_id === owner_id && ids.has(item.note_id) && include(item))
    .sort(compareNoteItems);
}

async function listImagesByNoteIds(
  images: Map<string, IdeaImage>,
  note_ids: readonly string[],
  owner_id: string,
): Promise<Result<IdeaImage[], IdeaRepositoryError>> {
  return ok(itemsByNoteIds(images, note_ids, owner_id));
}

async function referencesImage(
  notes: Map<string, IdeaNote>,
  trash: Map<string, IdeaNote>,
  images: Map<string, IdeaImage>,
  image_id: string,
  owner_id: string,
): Promise<Result<boolean, IdeaRepositoryError>> {
  const token = `/api/images/${image_id}`;
  const texts = [...notes.values(), ...trash.values()].filter((note) => note.owner_id === owner_id);
  const textReferenced = texts.some((note) => note.title.includes(token) || note.body.includes(token));
  const linked = [...images.values()].some((image) => image.owner_id === owner_id && image.image_id === image_id);
  return ok(textReferenced || linked);
}

async function insertImage(
  images: Map<string, IdeaImage>,
  link: IdeaImage,
): Promise<Result<IdeaImage, IdeaRepositoryError>> {
  images.set(link.id, link);
  return ok(link);
}

async function removeImage(
  images: Map<string, IdeaImage>,
  id: string,
  owner_id: string,
): Promise<Result<null, IdeaRepositoryError>> {
  const image = images.get(id);
  if (image === undefined || image.owner_id !== owner_id) return err({ code: "NOT_FOUND" });
  images.delete(id);
  return ok(null);
}

async function countImages(
  images: Map<string, IdeaImage>,
  note_id: string,
  owner_id: string,
): Promise<Result<number, IdeaRepositoryError>> {
  return ok(ownedImages(images, note_id, owner_id).length);
}

function ownedAttachments(
  attachments: Map<string, IdeaAttachment>,
  note_id: string,
  owner_id: string,
): IdeaAttachment[] {
  return [...attachments.values()]
    .filter(
      (attachment) =>
        attachment.note_id === note_id && attachment.owner_id === owner_id && attachment.deleted_at === null,
    )
    .sort((left, right) => left.position - right.position || left.id.localeCompare(right.id));
}

async function listAttachments(
  attachments: Map<string, IdeaAttachment>,
  note_id: string,
  owner_id: string,
): Promise<Result<IdeaAttachment[], IdeaRepositoryError>> {
  return ok(ownedAttachments(attachments, note_id, owner_id));
}

async function listAttachmentsByNoteIds(
  attachments: Map<string, IdeaAttachment>,
  note_ids: readonly string[],
  owner_id: string,
): Promise<Result<IdeaAttachment[], IdeaRepositoryError>> {
  return ok(
    itemsByNoteIds(
      attachments,
      note_ids,
      owner_id,
      (attachment) => attachment.deleted_at === null,
    ),
  );
}

async function insertAttachment(
  attachments: Map<string, IdeaAttachment>,
  attachment: IdeaAttachment,
): Promise<Result<IdeaAttachment, IdeaRepositoryError>> {
  attachments.set(attachment.id, attachment);
  return ok(attachment);
}

/** 生きている添付だけを対象にする。削除済み・他人のものは null。 */
function activeAttachment(
  attachments: Map<string, IdeaAttachment>,
  id: string,
  owner_id: string,
): IdeaAttachment | null {
  const attachment = attachments.get(id);
  if (attachment === undefined || attachment.owner_id !== owner_id || attachment.deleted_at !== null) return null;
  return attachment;
}

async function removeAttachment(
  attachments: Map<string, IdeaAttachment>,
  id: string,
  owner_id: string,
): Promise<Result<null, IdeaRepositoryError>> {
  const attachment = activeAttachment(attachments, id, owner_id);
  if (attachment === null) return err({ code: "NOT_FOUND" });
  attachments.set(id, { ...attachment, deleted_at: new Date().toISOString() });
  return ok(null);
}

async function countAttachments(
  attachments: Map<string, IdeaAttachment>,
  note_id: string,
  owner_id: string,
): Promise<Result<number, IdeaRepositoryError>> {
  return ok(ownedAttachments(attachments, note_id, owner_id).length);
}

async function findAttachment(
  attachments: Map<string, IdeaAttachment>,
  id: string,
  owner_id: string,
): Promise<Result<IdeaAttachment | undefined, IdeaRepositoryError>> {
  return ok(activeAttachment(attachments, id, owner_id) ?? undefined);
}

async function updateAttachmentPreview(
  attachments: Map<string, IdeaAttachment>,
  id: string,
  owner_id: string,
  preview: IdeaAttachmentPreview,
): Promise<Result<null, IdeaRepositoryError>> {
  const attachment = activeAttachment(attachments, id, owner_id);
  if (attachment === null) return err({ code: "NOT_FOUND" });
  attachments.set(id, { ...attachment, preview });
  return ok(null);
}
