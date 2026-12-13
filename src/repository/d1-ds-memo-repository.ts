import type { D1Database, D1Result } from "@cloudflare/workers-types";
import { emptyDsMemo, isDsMemoVersionValid, toDsMemo } from "../ds-memo";
import type { DsMemo, DsMemoErrorCode } from "../ds-memo";
import { err, ok } from "../result";
import type { Result } from "../result";
import type { DsMemoRepository, DsMemoUpdateInput } from "./ds-memo-repository";

function changes(result: D1Result): number {
  return result.meta?.changes ?? 0;
}

export function createD1DsMemoRepository(db: D1Database): DsMemoRepository {
  return {
    get: (ownerId) => getDsMemo(db, ownerId),
    update: (input) => updateDsMemo(db, input),
  };
}

async function getDsMemo(
  db: D1Database,
  ownerId: string,
): Promise<Result<DsMemo, { code: DsMemoErrorCode }>> {
  try {
    const row = await db
      .prepare("SELECT owner_id, content, version, updated_at FROM ds_memos WHERE owner_id = ? LIMIT 1")
      .bind(ownerId)
      .first<Record<string, unknown>>();
    if (row === null) return ok(emptyDsMemo(ownerId));
    const memo = toDsMemo(row);
    return memo === undefined ? err({ code: "DATABASE_ERROR" }) : ok(memo);
  } catch {
    return err({ code: "DATABASE_ERROR" });
  }
}

async function updateDsMemo(
  db: D1Database,
  input: DsMemoUpdateInput,
): Promise<Result<DsMemo, { code: DsMemoErrorCode }>> {
  const { owner_id, content, version, updated_at } = input;
  if (!isDsMemoVersionValid(version)) {
    return err({ code: "INVALID_VERSION" });
  }

  try {
    if (version === 0) {
      const result = await db
        .prepare(
          "INSERT INTO ds_memos (owner_id, content, version, updated_at) VALUES (?, ?, 1, ?) ON CONFLICT(owner_id) DO NOTHING",
        )
        .bind(owner_id, content, updated_at)
        .run();
      if (changes(result) === 0) return err({ code: "CONFLICT" });
      return ok({ owner_id, content, version: 1, updated_at });
    }

    const result = await db
      .prepare(
        "UPDATE ds_memos SET content = ?, version = version + 1, updated_at = ? WHERE owner_id = ? AND version = ?",
      )
      .bind(content, updated_at, owner_id, version)
      .run();
    if (changes(result) === 0) return err({ code: "CONFLICT" });
    return ok({ owner_id, content, version: version + 1, updated_at });
  } catch {
    return err({ code: "DATABASE_ERROR" });
  }
}
