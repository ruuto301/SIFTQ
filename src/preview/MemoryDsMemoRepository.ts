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
    const { owner_id, content, version, updated_at } = input;
    if (!isDsMemoVersionValid(version)) {
      return err({ code: "INVALID_VERSION" });
    }

    const current = memos.get(owner_id);
    if (version === 0) {
      if (current !== undefined) return err({ code: "CONFLICT" });
      const created: DsMemo = { owner_id, content, version: 1, updated_at };
      memos.set(owner_id, created);
      return ok(created);
    }

    if (current === undefined || current.version !== version) {
      return err({ code: "CONFLICT" });
    }

    const updated: DsMemo = { owner_id, content, version: version + 1, updated_at };
    memos.set(owner_id, updated);
    return ok(updated);
  }

  return { get, update };
}
