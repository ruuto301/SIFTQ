import { emptyDsMemo, isDsMemoVersionValid } from "../ds-memo";
import type { DsMemo, DsMemoErrorCode } from "../ds-memo";
import type { DsMemoRepository, DsMemoUpdateInput } from "../repository/ds-memo-repository";
import { err, ok } from "../result";
import type { Result } from "../result";

export function createMemoryDsMemoRepository(initial?: DsMemo): DsMemoRepository {
  const memos = new Map<string, DsMemo>();
  if (initial !== undefined) {
    memos.set(initial.owner_id, initial);
  }

  async function get(ownerId: string): Promise<Result<DsMemo, { code: DsMemoErrorCode }>> {
    return ok(memos.get(ownerId) ?? emptyDsMemo(ownerId));
  }

  async function update(
    input: DsMemoUpdateInput,
  ): Promise<Result<DsMemo, { code: DsMemoErrorCode }>> {
    if (!isDsMemoVersionValid(input.version)) return err({ code: "INVALID_VERSION" });
    const currentVersion = memos.get(input.owner_id)?.version ?? 0;
    if (currentVersion !== input.version) return err({ code: "CONFLICT" });
    const next: DsMemo = {
      owner_id: input.owner_id,
      content: input.content,
      version: input.version + 1,
      updated_at: input.updated_at,
    };
    memos.set(input.owner_id, next);
    return ok(next);
  }

  return { get, update };
}
