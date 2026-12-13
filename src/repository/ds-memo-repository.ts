import type { DsMemo, DsMemoErrorCode } from "../ds-memo";
import type { Result } from "../result";

export type DsMemoUpdateInput = {
  owner_id: string;
  content: string;
  version: number;
  updated_at: string;
};

export type DsMemoRepository = {
  get(ownerId: string): Promise<Result<DsMemo, { code: DsMemoErrorCode }>>;
  update(input: DsMemoUpdateInput): Promise<Result<DsMemo, { code: DsMemoErrorCode }>>;
};
