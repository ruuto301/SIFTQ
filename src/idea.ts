import { TASK_DESCRIPTION_MAX_CODE_POINTS, TASK_TITLE_MAX_CODE_POINTS, err, isTaskDescriptionValid, ok } from "./task";
import type { Result } from "./task";

export const IDEA_COLORS = ["default", "red", "orange", "yellow", "green", "blue", "purple"] as const;
export type IdeaColor = (typeof IDEA_COLORS)[number];

/** `notes` is the default view; only trashed notes leave it. */
export const IDEA_FILTERS = ["notes", "pinned", "unpinned", "trash"] as const;
export type IdeaFilter = (typeof IDEA_FILTERS)[number];

export const IDEA_TITLE_MAX_CODE_POINTS = TASK_TITLE_MAX_CODE_POINTS;
export const IDEA_BODY_MAX_CODE_POINTS = TASK_DESCRIPTION_MAX_CODE_POINTS;
export const IDEA_MAX_IMAGES = 10;

/** The link card metadata fetched from the first URL in a note. */
export type IdeaLinkPreview = {
  title: string;
  description: string;
  image: string | null;
  domain: string;
};

/** The link card metadata columns, shared by the note and its persistence layer. */
export type IdeaPreviewFields = {
  preview_title: string | null;
  preview_description: string | null;
  preview_image: string | null;
  preview_domain: string | null;
  preview_fetched_at: string | null;
};

/** Link preview metadata is empty until a preview is fetched. */
export const EMPTY_IDEA_PREVIEW = {
  preview_title: null,
  preview_description: null,
  preview_image: null,
  preview_domain: null,
  preview_fetched_at: null,
} as const;

export type IdeaNote = {
  id: string;
  owner_id: string;
  title: string;
  body: string;
  color: IdeaColor;
  pinned: boolean;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
} & IdeaPreviewFields;

export type IdeaImage = {
  id: string;
  note_id: string;
  owner_id: string;
  image_id: string;
  position: number;
  created_at: string;
};

export type IdeaErrorCode =
  | "INVALID_TITLE"
  | "INVALID_BODY"
  | "INVALID_COLOR"
  | "INVALID_FILTER"
  | "INVALID_PINNED"
  | "INVALID_INPUT"
  | "INVALID_BULK_INPUT"
  | "INVALID_IMAGE"
  | "INVALID_URL"
  | "PREVIEW_FAILED"
  | "INVALID_STATE"
  | "IMAGE_LIMIT_EXCEEDED"
  | "INVALID_ATTACHMENT"
  | "UNSUPPORTED_ATTACHMENT"
  | "ATTACHMENT_TOO_LARGE"
  | "ATTACHMENT_LIMIT_EXCEEDED"
  | "ATTACHMENT_TOTAL_EXCEEDED"
  | "ATTACHMENTS_UNAVAILABLE"
  | "INVALID_PREVIEW"
  | "CONFLICT"
  | "NOT_FOUND";

export type IdeaError = { code: IdeaErrorCode };

export function isIdeaRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

export function isIdeaColor(value: unknown): value is IdeaColor {
  return typeof value === "string" && IDEA_COLORS.some((color) => color === value);
}

function hasIdeaPreviewFields(value: Record<string, unknown>): boolean {
  return (
    isNullableString(value["preview_title"]) &&
    isNullableString(value["preview_description"]) &&
    isNullableString(value["preview_image"]) &&
    isNullableString(value["preview_domain"]) &&
    isNullableString(value["preview_fetched_at"])
  );
}

export function isIdeaNote(value: unknown): value is IdeaNote {
  if (!isIdeaRecord(value)) return false;
  return (
    typeof value["id"] === "string" &&
    typeof value["owner_id"] === "string" &&
    typeof value["title"] === "string" &&
    typeof value["body"] === "string" &&
    isIdeaColor(value["color"]) &&
    typeof value["pinned"] === "boolean" &&
    typeof value["created_at"] === "string" &&
    typeof value["updated_at"] === "string" &&
    isNullableString(value["deleted_at"]) &&
    hasIdeaPreviewFields(value)
  );
}

export function isIdeaFilter(value: unknown): value is IdeaFilter {
  return typeof value === "string" && IDEA_FILTERS.some((filter) => filter === value);
}

/** Reads a list of non-empty unique ids, or null when malformed or over the limit. */
export function parseIdeaIdList(value: unknown, max: number): string[] | null {
  if (!Array.isArray(value) || value.length > max) return null;
  const ids = new Set<string>();
  for (const item of value) {
    if (typeof item !== "string" || item === "") return null;
    ids.add(item);
  }
  return ids.size === value.length ? [...ids] : null;
}

/** Image positions are 1-based slots so the first attached image sorts first. */
export function isIdeaImagePositionValid(position: number): boolean {
  return Number.isInteger(position) && position >= 1;
}

export function isIdeaImage(value: unknown): value is IdeaImage {
  if (!isIdeaRecord(value)) return false;
  const { id, note_id, owner_id, image_id, position, created_at } = value;
  return (
    typeof id === "string" &&
    id !== "" &&
    typeof note_id === "string" &&
    note_id !== "" &&
    typeof owner_id === "string" &&
    owner_id !== "" &&
    typeof image_id === "string" &&
    image_id !== "" &&
    typeof position === "number" &&
    isIdeaImagePositionValid(position) &&
    typeof created_at === "string" &&
    created_at !== ""
  );
}

export type CreateIdeaImageInput = {
  id: string;
  note_id: string;
  owner_id: string;
  image_id: string;
  position: number;
  created_at: string;
};

/** The link row that attaches an uploaded image to a note. */
export function createIdeaImage(input: CreateIdeaImageInput): Result<IdeaImage, IdeaError> {
  if (!isIdeaImage(input)) return err({ code: "INVALID_IMAGE" });
  return ok(input);
}

/** Ideas のタイトルは任意。長さの上限だけを検証する。 */
export function isIdeaTitleValid(title: string): boolean {
  const length = Array.from(title).length;
  return length <= IDEA_TITLE_MAX_CODE_POINTS;
}

export function hasIdeaNoteContent(title: string, body: string): boolean {
  return title.trim() !== "" || body.trim() !== "";
}

export function isIdeaBodyValid(body: string): boolean {
  return isTaskDescriptionValid(body);
}

export function isDeleted(note: IdeaNote): boolean {
  return note.deleted_at !== null;
}

/** A note belongs to exactly one view: trashed notes only appear in `trash`. */
export function noteMatchesFilter(note: IdeaNote, filter: IdeaFilter): boolean {
  if (isDeleted(note)) return filter === "trash";
  if (filter === "trash") return false;
  if (filter === "pinned") return note.pinned;
  if (filter === "unpinned") return !note.pinned;
  return true;
}

/** Pinned notes first, then most recently updated, then id for a stable order. */
export function compareIdeaNotes(left: IdeaNote, right: IdeaNote): number {
  const pinned = Number(right.pinned) - Number(left.pinned);
  if (pinned !== 0) return pinned;
  const values = right.updated_at.localeCompare(left.updated_at);
  return values !== 0 ? values : left.id.localeCompare(right.id);
}

export function sortIdeaNotes<T extends IdeaNote>(notes: readonly T[]): T[] {
  return [...notes].sort(compareIdeaNotes);
}

export type IdeaNoteQuery = {
  filter?: IdeaFilter;
  text?: string;
};

function matchesText(note: IdeaNote, text: string): boolean {
  const needle = text.trim().toLowerCase();
  if (needle === "") return true;
  return `${note.title}\n${note.body}`.toLowerCase().includes(needle);
}

export function matchesIdeaNoteQuery(note: IdeaNote, query: IdeaNoteQuery): boolean {
  if (!noteMatchesFilter(note, query.filter ?? "notes")) return false;
  return matchesText(note, query.text ?? "");
}

export function filterIdeaNotes<T extends IdeaNote>(notes: readonly T[], query: IdeaNoteQuery): T[] {
  return notes.filter((note) => matchesIdeaNoteQuery(note, query));
}

export type IdeaNotePatch = {
  title?: string;
  body?: string;
  color?: IdeaColor;
  pinned?: boolean;
};


/** Preview metadata keeps empty fields null so the card can fall back to a plain link. */
export function applyIdeaNotePreview(note: IdeaNote, preview: IdeaLinkPreview, fetched_at: string): IdeaNote {
  return {
    ...note,
    preview_title: preview.title === "" ? null : preview.title,
    preview_description: preview.description === "" ? null : preview.description,
    preview_image: preview.image,
    preview_domain: preview.domain === "" ? null : preview.domain,
    preview_fetched_at: fetched_at,
  };
}

export function parseIdeaNotePatch(body: Record<string, unknown>): Result<IdeaNotePatch, IdeaError> {
  const patch: IdeaNotePatch = {};

  if (typeof body["title"] === "string") {
    const title = body["title"].trim();
    if (!isIdeaTitleValid(title)) return err({ code: "INVALID_TITLE" });
    patch.title = title;
  }
  if (typeof body["body"] === "string") {
    if (!isIdeaBodyValid(body["body"])) return err({ code: "INVALID_BODY" });
    patch.body = body["body"];
  }
  if (body["color"] !== undefined) {
    const color = body["color"];
    if (!isIdeaColor(color)) return err({ code: "INVALID_COLOR" });
    patch.color = color;
  }
  if (body["pinned"] !== undefined) {
    const pinned = body["pinned"];
    if (typeof pinned !== "boolean") return err({ code: "INVALID_PINNED" });
    patch.pinned = pinned;
  }

  return ok(patch);
}

export function applyIdeaNotePatch(note: IdeaNote, patch: IdeaNotePatch, updated_at: string): IdeaNote {
  return { ...note, ...patch, updated_at };
}

export function changeIdeaNoteColor(note: IdeaNote, color: IdeaColor, updated_at: string): IdeaNote {
  return { ...note, color, updated_at };
}

export function changeIdeaNotePinned(note: IdeaNote, pinned: boolean, updated_at: string): IdeaNote {
  return { ...note, pinned, updated_at };
}

export function setNoteDeleted(note: IdeaNote, deleted: boolean, updated_at: string): IdeaNote {
  return { ...note, deleted_at: deleted ? updated_at : null, updated_at };
}

export type IdeaNoteCounts = {
  notes: number;
  pinned: number;
  unpinned: number;
  trash: number;
};

/** Sidebar counts: note views plus one entry per label id. */


export type CreateIdeaNoteInput = {
  id: string;
  owner_id: string;
  title: string;
  body?: string;
  color?: IdeaColor;
  pinned?: boolean;
  created_at: string;
};

export function createIdeaNote(input: CreateIdeaNoteInput): Result<IdeaNote, IdeaError> {
  if (!isIdeaTitleValid(input.title)) return err({ code: "INVALID_TITLE" });
  const body = input.body ?? "";
  if (!isIdeaBodyValid(body)) return err({ code: "INVALID_BODY" });
  if (!hasIdeaNoteContent(input.title, body)) return err({ code: "INVALID_INPUT" });
  return ok({
    id: input.id,
    owner_id: input.owner_id,
    title: input.title,
    body,
    color: input.color ?? "default",
    pinned: input.pinned ?? false,
    created_at: input.created_at,
    updated_at: input.created_at,
    deleted_at: null,
    ...EMPTY_IDEA_PREVIEW,
  });
}
