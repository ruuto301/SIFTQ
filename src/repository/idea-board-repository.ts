import type { IdeaError, IdeaImage, IdeaNote, IdeaNoteCounts, IdeaNoteQuery } from "../idea";
import type { IdeaAttachment } from "../idea-attachment";
import { ok } from "../task";
import type { Result } from "../task";

export type IdeaBoardRepositoryError = IdeaError;

/** Everything the Ideas screen renders, loaded in a fixed number of queries. */
export type IdeaBoardData = {
  readonly notes: readonly IdeaNote[];
  readonly counts: IdeaNoteCounts;
  readonly images: readonly IdeaImage[];
  readonly attachments: readonly IdeaAttachment[];
};

/**
 * The aggregated contract the Ideas screen depends on.
 * The screen route must not reach per-note image or attachment APIs.
 */
export interface IdeaBoardRepository {
  loadBoard(
    owner_id: string,
    query?: IdeaNoteQuery,
  ): Promise<Result<IdeaBoardData, IdeaBoardRepositoryError>>;
}

export type IdeaBoardLoader = {
  readonly notes: () => Promise<Result<IdeaNote[], IdeaBoardRepositoryError>>;
  readonly counts: () => Promise<Result<IdeaNoteCounts, IdeaBoardRepositoryError>>;
  readonly images: (noteIds: readonly string[]) => Promise<Result<IdeaImage[], IdeaBoardRepositoryError>>;
  readonly attachments: (
    noteIds: readonly string[],
  ) => Promise<Result<IdeaAttachment[], IdeaBoardRepositoryError>>;
};

/** Loads the four board parts with a fixed query pattern shared by adapters. */
export async function loadIdeaBoard(
  loader: IdeaBoardLoader,
): Promise<Result<IdeaBoardData, IdeaBoardRepositoryError>> {
  const [listed, counted] = await Promise.all([loader.notes(), loader.counts()]);
  if (!listed.ok) return listed;
  if (!counted.ok) return counted;
  const noteIds = listed.value.map((note) => note.id);
  const [images, attachments] = await Promise.all([loader.images(noteIds), loader.attachments(noteIds)]);
  if (!images.ok) return images;
  if (!attachments.ok) return attachments;
  return ok({
    notes: listed.value,
    counts: counted.value,
    images: images.value,
    attachments: attachments.value,
  });
}
