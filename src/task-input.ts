import { isTaskDescriptionValid, isTaskTitleValid } from "./task";

export type ParsedBody = Record<string, unknown>;

export function parseVersion(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) return null;
  return value;
}

export function parseTaskVersion(value: unknown): number | null {
  if (typeof value !== "string" || value === "") return null;
  const version = Number(value);
  if (!Number.isInteger(version) || version < 1) return null;
  return version;
}

export function readTaskFields(body: ParsedBody): {
  title: string;
  description: string;
} {
  const title = typeof body["title"] === "string" ? body["title"].trim() : "";
  const description = typeof body["description"] === "string" ? body["description"] : "";
  return { title, description };
}

export function isInvalidTaskTitle(title: string): boolean {
  return !isTaskTitleValid(title);
}

export function isInvalidTaskDescription(description: string): boolean {
  return !isTaskDescriptionValid(description);
}
