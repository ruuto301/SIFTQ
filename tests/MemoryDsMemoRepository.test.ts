import { describe, expect, it } from "vite-plus/test";
import { createMemoryDsMemoRepository } from "../src/preview/MemoryDsMemoRepository";

describe("MemoryDsMemoRepository", () => {
  it("returns an empty memo when uninitialized", async () => {
    const repo = createMemoryDsMemoRepository();

    expect(await repo.get("local")).toEqual({
      ok: true,
      value: { owner_id: "local", content: "", version: 0, updated_at: "" },
    });
  });

  it("returns the seeded initial memo", async () => {
    const initial = {
      owner_id: "local",
      content: "seeded",
      version: 3,
      updated_at: "2026-01-01T00:00:00.000Z",
    };
    const repo = createMemoryDsMemoRepository(initial);

    expect(await repo.get("local")).toEqual({ ok: true, value: initial });
  });

  it("creates version 1 when updating from version 0 and rejects duplicate version 0", async () => {
    const repo = createMemoryDsMemoRepository();

    const created = await repo.update({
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

    expect(
      await repo.update({
        owner_id: "local",
        content: "conflict",
        version: 0,
        updated_at: "2026-01-01T00:01:00.000Z",
      }),
    ).toEqual({ ok: false, error: { code: "CONFLICT" } });
  });
});

describe("MemoryDsMemoRepository optimistic updates", () => {

  it("updates when version matches and returns CONFLICT on mismatch or missing row", async () => {
    const repo = createMemoryDsMemoRepository();

    expect(
      await repo.update({
        owner_id: "local",
        content: "missing",
        version: 1,
        updated_at: "2026-01-01T00:00:00.000Z",
      }),
    ).toEqual({ ok: false, error: { code: "CONFLICT" } });

    await repo.update({
      owner_id: "local",
      content: "v1",
      version: 0,
      updated_at: "2026-01-01T00:00:00.000Z",
    });

    const v2 = await repo.update({
      owner_id: "local",
      content: "v2",
      version: 1,
      updated_at: "2026-01-01T00:01:00.000Z",
    });
    expect(v2).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "v2",
        version: 2,
        updated_at: "2026-01-01T00:01:00.000Z",
      },
    });

    expect(
      await repo.update({
        owner_id: "local",
        content: "stale",
        version: 1,
        updated_at: "2026-01-01T00:02:00.000Z",
      }),
    ).toEqual({ ok: false, error: { code: "CONFLICT" } });
  });
});
