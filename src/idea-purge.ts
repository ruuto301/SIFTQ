import { cleanupUnreferencedImages, descriptionImageTokens, imageIdFromToken } from "./image-cleanup";
import type { CleanupDeps } from "./image-cleanup";
import type { IdeaError, IdeaNote } from "./idea";
import { ok } from "./task";
import type { Result } from "./task";
import type { IdeaRepository } from "./repository/idea-repository";

export const IDEA_TRASH_RETENTION_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;
const IDEA_TRASH_RETENTION_MS = IDEA_TRASH_RETENTION_DAYS * DAY_MS;
const PURGE_CHUNK_SIZE = 50;

/** Attachments older than 30 days at the UTC instant are permanently removed. */
export function ideaTrashCutoff(now: Date): string {
  return new Date(now.getTime() - IDEA_TRASH_RETENTION_MS).toISOString();
}

export function isIdeaTrashExpired(deleted_at: string | null, now: Date): boolean {
  if (deleted_at === null) return false;
  const deleted = Date.parse(deleted_at);
  return Number.isFinite(deleted) && deleted <= now.getTime() - IDEA_TRASH_RETENTION_MS;
}

export type IdeaAttachmentDeleter = { delete: (key: string) => Promise<unknown> };

export type IdeaPurgeDeps = CleanupDeps & {
  attachments?: IdeaAttachmentDeleter | null;
  ownerId?: string;
};

export type IdeaPurgeResult = {
  notes: number;
  attachments: number;
  images: string[];
};

type PurgeTargets = {
  attachmentKeys: Set<string>;
  imageIds: Set<string>;
};

function addNoteImageTokens(note: IdeaNote, imageIds: Set<string>): void {
  for (const token of descriptionImageTokens(`${note.title}\n${note.body}`)) {
    imageIds.add(imageIdFromToken(token));
  }
}

async function collectTargets(
  ideas: IdeaRepository,
  ids: readonly string[],
  ownerId: string,
): Promise<Result<PurgeTargets, IdeaError>> {
  const attachmentKeys = new Set<string>();
  const imageIds = new Set<string>();
  for (const id of ids) {
    const note = await ideas.findTrash(id, ownerId);
    if (!note.ok) return note;
    if (note.value !== undefined) addNoteImageTokens(note.value, imageIds);
    const attachments = await ideas.listAttachments(id, ownerId);
    if (!attachments.ok) return attachments;
    for (const attachment of attachments.value) attachmentKeys.add(attachment.r2_key);
    const images = await ideas.listImages(id, ownerId);
    if (!images.ok) return images;
    for (const image of images.value) imageIds.add(image.image_id);
  }
  return ok({ attachmentKeys, imageIds });
}

async function deleteAttachmentObjects(
  attachments: IdeaAttachmentDeleter | null | undefined,
  keys: ReadonlySet<string>,
): Promise<number> {
  if (attachments === null || attachments === undefined) return 0;
  let deleted = 0;
  for (const key of keys) {
    await attachments.delete(key);
    deleted += 1;
  }
  return deleted;
}

/**
 * Permanently removes trashed notes, their link rows, R2 attachments, and
 * unreferenced image blobs. Repository validation keeps active notes untouched.
 */
export async function purgeIdeaNotes(
  ids: readonly string[],
  deps: IdeaPurgeDeps,
): Promise<Result<IdeaPurgeResult, IdeaError>> {
  const uniqueIds = [...new Set(ids)];
  if (uniqueIds.length === 0) return ok({ notes: 0, attachments: 0, images: [] });
  const ownerId = deps.ownerId ?? "local";
  const targets = await collectTargets(deps.ideas, uniqueIds, ownerId);
  if (!targets.ok) return targets;
  const purged = await deps.ideas.purge(uniqueIds, ownerId);
  if (!purged.ok) return purged;
  const attachments = await deleteAttachmentObjects(deps.attachments, targets.value.attachmentKeys);
  const images = await cleanupUnreferencedImages([...targets.value.imageIds], { ...deps, ownerId });
  return ok({ notes: uniqueIds.length, attachments, images });
}

/** Removes every trashed note whose deleted_at is at least 30 days before `now`. */
export async function purgeExpiredIdeaTrash(
  deps: IdeaPurgeDeps & { now: Date },
): Promise<Result<IdeaPurgeResult, IdeaError>> {
  const ownerId = deps.ownerId ?? "local";
  const cutoff = ideaTrashCutoff(deps.now);
  const total: IdeaPurgeResult = { notes: 0, attachments: 0, images: [] };
  let guard = 0;
  while (guard < 1000) {
    guard += 1;
    const expired = await deps.ideas.listExpiredTrash(ownerId, cutoff);
    if (!expired.ok) return expired;
    if (expired.value.length === 0) break;
    for (let index = 0; index < expired.value.length; index += PURGE_CHUNK_SIZE) {
      const chunk = expired.value.slice(index, index + PURGE_CHUNK_SIZE).map((note) => note.id);
      const result = await purgeIdeaNotes(chunk, deps);
      if (!result.ok) return result;
      total.notes += result.value.notes;
      total.attachments += result.value.attachments;
      total.images.push(...result.value.images);
    }
  }
  return ok(total);
}
