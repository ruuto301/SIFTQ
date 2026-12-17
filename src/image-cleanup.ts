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

function unique(values: readonly string[]): string[] {
  return [...new Set(values)];
}

type ReferenceData = {
  taskDescriptions: readonly string[];
  ideaTexts: readonly string[];
  linkedImageIds: ReadonlySet<string>;
  dsMemoContent: string;
};

export type CleanupDeps = {
  tasks: TaskRepository;
  ideas: IdeaRepository;
  images: ImageRepository;
  dsMemos?: DsMemoRepository;
};

async function loadReferenceData(deps: CleanupDeps): Promise<ReferenceData | null> {
  const tasks = await deps.tasks.list();
  const activeIdeas = await deps.ideas.list("local", { filter: "notes" });
  const trashedIdeas = await deps.ideas.list("local", { filter: "trash" });
  const imageLinks = await deps.ideas.listAllImages("local");
  const dsMemo = deps.dsMemos ? await deps.dsMemos.get("local") : null;
  if (!tasks.ok || !activeIdeas.ok || !trashedIdeas.ok || !imageLinks.ok || (dsMemo !== null && !dsMemo.ok)) return null;
  return {
    taskDescriptions: tasks.value.map((task) => task.description),
    ideaTexts: [...activeIdeas.value, ...trashedIdeas.value].map((note) => `${note.title}\n${note.body}`),
    linkedImageIds: new Set(imageLinks.value.map((link) => link.image_id)),
    dsMemoContent: dsMemo !== null && dsMemo.ok ? dsMemo.value.content : "",
  };
}

function isReferenced(token: string, refs: ReferenceData): boolean {
  const id = token.startsWith(IMAGE_PATH_PREFIX) ? token.slice(IMAGE_PATH_PREFIX.length) : token;
  return (
    refs.taskDescriptions.some((description) => description.includes(token)) ||
    refs.ideaTexts.some((text) => text.includes(token)) ||
    refs.dsMemoContent.includes(token) ||
    refs.linkedImageIds.has(id)
  );
}

async function deleteUnreferencedTokens(
  tokens: readonly string[],
  deps: CleanupDeps,
): Promise<string[]> {
  if (tokens.length === 0) return [];
  const refs = await loadReferenceData(deps);
  if (refs === null) return [];
  const deleted: string[] = [];
  for (const token of tokens) {
    if (isReferenced(token, refs)) continue;
    const id = token.startsWith(IMAGE_PATH_PREFIX) ? token.slice(IMAGE_PATH_PREFIX.length) : token;
    const result = await deps.images.delete(id, "local");
    if (result.ok && result.value) deleted.push(id);
  }
  return deleted;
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
