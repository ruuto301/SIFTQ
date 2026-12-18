import type { DsMemoRepository } from "./repository/ds-memo-repository";
import type { IdeaRepository } from "./repository/idea-repository";
import type { ImageRepository } from "./repository/image-repository";
import type { TaskRepository } from "./repository/task-repository";

const IMAGE_TOKEN = /\/api\/images\/[0-9A-Za-z_-]+/g;
const IMAGE_PATH_PREFIX = "/api/images/";

/** Image tokens (paths) contained in a description, in order. */
export function descriptionImageTokens(description: string): string[] {
  return description.match(IMAGE_TOKEN) ?? [];
}

export function imageIdFromToken(token: string): string {
  return token.startsWith(IMAGE_PATH_PREFIX) ? token.slice(IMAGE_PATH_PREFIX.length) : token;
}

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

export type CleanupDeps = {
  tasks: TaskRepository;
  ideas: IdeaRepository;
  images: ImageRepository;
  dsMemos?: DsMemoRepository;
  ownerId?: string;
};

async function isTokenReferenced(
  token: string,
  deps: CleanupDeps,
  ownerId: string,
  taskDescriptions: readonly string[],
  dsMemoContent: string,
): Promise<boolean> {
  if (taskDescriptions.some((description) => description.includes(token))) return true;
  if (dsMemoContent.includes(token)) return true;
  const referenced = await deps.ideas.referencesImage(imageIdFromToken(token), ownerId);
  return !referenced.ok || referenced.value;
}

async function deleteUnreferencedTokens(tokens: readonly string[], deps: CleanupDeps): Promise<string[]> {
  if (tokens.length === 0) return [];
  const ownerId = deps.ownerId ?? "local";
  const tasks = await deps.tasks.list();
  const dsMemo = deps.dsMemos ? await deps.dsMemos.get(ownerId) : null;
  if (!tasks.ok || (dsMemo !== null && !dsMemo.ok)) return [];
  const taskDescriptions = tasks.value.map((task) => task.description);
  const dsMemoContent = dsMemo !== null && dsMemo.ok ? dsMemo.value.content : "";
  const checks = await Promise.all(
    tokens.map(async (token) => ({
      token,
      referenced: await isTokenReferenced(token, deps, ownerId, taskDescriptions, dsMemoContent),
    })),
  );
  const unreferenced = checks.filter((check) => !check.referenced).map((check) => imageIdFromToken(check.token));
  const deletions = await Promise.all(
    unreferenced.map(async (id) => ({ id, result: await deps.images.delete(id, ownerId) })),
  );
  return deletions.flatMap(({ id, result }) => (result.ok && result.value ? [id] : []));
}

/**
 * Deletes images that disappeared from a description and are no longer referenced
 * by any task, idea (active or trashed), or DS memo. Best effort: repository
 * failures leave the image in place.
 */
export async function cleanupRemovedImages(
  previous: string,
  next: string,
  deps: CleanupDeps,
): Promise<string[]> {
  const removed = unique(descriptionImageTokens(previous).filter((token) => !next.includes(token)));
  return deleteUnreferencedTokens(removed, deps);
}

/** Deletes images that are no longer referenced anywhere, returning deleted ids. */
export async function cleanupUnreferencedImages(
  ids: readonly string[],
  deps: CleanupDeps,
): Promise<string[]> {
  const tokens = unique(ids).map((id) => `${IMAGE_PATH_PREFIX}${id}`);
  const deleted = await deleteUnreferencedTokens(tokens, deps);
  const deletedSet = new Set(deleted);
  return unique(ids).filter((id) => deletedSet.has(id));
}
