import { describe, expect, it } from "vite-plus/test";
import type { D1Database } from "@cloudflare/workers-types";
import { createMemoryDsMemoRepository } from "../src/preview/MemoryDsMemoRepository";
import { createD1DsMemoRepository } from "../src/repository/d1-ds-memo-repository";
import type { DsMemoRepository } from "../src/repository/ds-memo-repository";

const unusedD1Database = {
  prepare() {
    throw new Error("D1 is not used by this factory contract test.");
  },
  batch() {
    throw new Error("D1 is not used by this factory contract test.");
  },
  exec() {
    throw new Error("D1 is not used by this factory contract test.");
  },
  withSession() {
    throw new Error("D1 is not used by this factory contract test.");
  },
  dump() {
    throw new Error("D1 is not used by this factory contract test.");
  },
} satisfies D1Database;

describe("DsMemoRepository contract", () => {
  it("exposes the same contract from both repository factories", () => {
    const repositories: DsMemoRepository[] = [
      createMemoryDsMemoRepository(),
      createD1DsMemoRepository(unusedD1Database),
    ];

    for (const repository of repositories) {
      expect(Object.keys(repository).sort()).toEqual(["get", "update"]);
    }
  });

  it("supports get -> create (version 0) -> update (version 1) -> conflict", async () => {
    const repository: DsMemoRepository = createMemoryDsMemoRepository();

    expect(await repository.get("local")).toEqual({
      ok: true,
      value: { owner_id: "local", content: "", version: 0, updated_at: "" },
    });

    const created = await repository.update({
      owner_id: "local",
      content: "first",
      version: 0,
      updated_at: "2026-01-01T00:00:00.000Z",
    });
    expect(created).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "first",
        version: 1,
        updated_at: "2026-01-01T00:00:00.000Z",
      },
    });

    const stale = await repository.update({
      owner_id: "local",
      content: "stale",
      version: 0,
      updated_at: "2026-01-01T00:01:00.000Z",
    });
    expect(stale).toEqual({ ok: false, error: { code: "CONFLICT" } });

    const updated = await repository.update({
      owner_id: "local",
      content: "second",
      version: 1,
      updated_at: "2026-01-01T00:02:00.000Z",
    });
    expect(updated).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "second",
        version: 2,
        updated_at: "2026-01-01T00:02:00.000Z",
      },
    });
  });
});
