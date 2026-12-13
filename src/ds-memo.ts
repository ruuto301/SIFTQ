import { isRecord } from "./records";
import { err, ok } from "./result";
import type { Result } from "./result";

export const DS_MEMO_CONTENT_MAX_CODE_POINTS = 100_000;

export type DsMemo = {
  owner_id: string;
  content: string;
  version: number;
  updated_at: string;
};

export type DsMemoErrorCode =
  | "INVALID_CONTENT"
  | "INVALID_VERSION"
  | "CONFLICT"
  | "DATABASE_ERROR";

export function emptyDsMemo(ownerId: string): DsMemo {
  return {
    owner_id: ownerId,
    content: "",
    version: 0,
    updated_at: "",
  };
}

export function isDsMemoContentValid(content: string): boolean {
  const iterator = content[Symbol.iterator]();
  let count = 0;
  while (!iterator.next().done) {
    count += 1;
    if (count > DS_MEMO_CONTENT_MAX_CODE_POINTS) return false;
  }
  return true;
}

export function isDsMemoVersionValid(version: unknown): version is number {
  return typeof version === "number" && Number.isSafeInteger(version) && version >= 0;
}

export function parseDsMemoUpdate(
  value: unknown,
): Result<{ content: string; version: number }, { code: "INVALID_CONTENT" | "INVALID_VERSION" }> {
  if (!isRecord(value)) return err({ code: "INVALID_CONTENT" });
  const content = value["content"];
  if (typeof content !== "string" || !isDsMemoContentValid(content)) {
    return err({ code: "INVALID_CONTENT" });
  }
  const version = value["version"];
  if (!isDsMemoVersionValid(version)) {
    return err({ code: "INVALID_VERSION" });
  }
  return ok({ content, version });
}

export function toDsMemo(value: unknown): DsMemo | undefined {
  if (!isRecord(value)) return undefined;

  const ownerId = value["owner_id"];
  const content = value["content"];
  const version = value["version"];
  const updatedAt = value["updated_at"];

  if (typeof ownerId !== "string" || ownerId.length === 0) return undefined;
  if (typeof content !== "string") return undefined;
  if (!isDsMemoVersionValid(version)) return undefined;
  if (typeof updatedAt !== "string") return undefined;

  return {
    owner_id: ownerId,
    content,
    version,
    updated_at: updatedAt,
  };
}
