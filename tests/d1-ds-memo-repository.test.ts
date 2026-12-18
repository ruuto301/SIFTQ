import { describe, expect, it } from "vite-plus/test";
import { RecordingD1Database } from "./helpers/recording-d1";
import { createD1DsMemoRepository } from "../src/repository/d1-ds-memo-repository";

describe("D1 ds-memo repository reads", () => {
  it("returns empty memo when no row exists", async () => {
    const db = new RecordingD1Database();
    const repo = createD1DsMemoRepository(db);

    const result = await repo.get("local");

    expect(result).toEqual({
      ok: true,
      value: { owner_id: "local", content: "", version: 0, updated_at: "" },
    });
    expect(db.executions[0]?.query).toContain("FROM ds_memos WHERE owner_id = ? LIMIT 1");
    expect(db.executions[0]?.values).toEqual(["local"]);
  });

  it("returns stored memo when row exists", async () => {
    const db = new RecordingD1Database();
    db.firstRow = {
      owner_id: "local",
      content: "notes",
      version: 4,
      updated_at: "2026-02-01T00:00:00.000Z",
    };

    const result = await createD1DsMemoRepository(db).get("local");

    expect(result).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "notes",
        version: 4,
        updated_at: "2026-02-01T00:00:00.000Z",
      },
    });
  });
});

describe("D1 ds-memo repository writes", () => {
  it("inserts with version 1 when input version is 0", async () => {
    const db = new RecordingD1Database();
    const repo = createD1DsMemoRepository(db);

    const result = await repo.update({
      owner_id: "local",
      content: "hello",
      version: 0,
      updated_at: "2026-02-01T00:00:00.000Z",
    });

    expect(result).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "hello",
        version: 1,
        updated_at: "2026-02-01T00:00:00.000Z",
      },
    });
    expect(db.executions[0]?.query).toContain("INSERT INTO ds_memos");
    expect(db.executions[0]?.query).toContain("ON CONFLICT(owner_id) DO NOTHING");
    expect(db.executions[0]?.values).toEqual(["local", "hello", "2026-02-01T00:00:00.000Z"]);
  });

  it("returns CONFLICT when version 0 insert has 0 changes", async () => {
    const db = new RecordingD1Database();
    db.runChanges = 0;

    const result = await createD1DsMemoRepository(db).update({
      owner_id: "local",
      content: "hello",
      version: 0,
      updated_at: "2026-02-01T00:00:00.000Z",
    });

    expect(result).toEqual({ ok: false, error: { code: "CONFLICT" } });
  });
});

describe("D1 ds-memo repository optimistic updates and errors", () => {
  it("updates and increments version when input version >= 1", async () => {
    const db = new RecordingD1Database();

    const result = await createD1DsMemoRepository(db).update({
      owner_id: "local",
      content: "updated",
      version: 2,
      updated_at: "2026-02-01T00:05:00.000Z",
    });

    expect(result).toEqual({
      ok: true,
      value: {
        owner_id: "local",
        content: "updated",
        version: 3,
        updated_at: "2026-02-01T00:05:00.000Z",
      },
    });
    expect(db.executions[0]?.query).toContain("UPDATE ds_memos SET content = ?, version = version + 1");
    expect(db.executions[0]?.values).toEqual([
      "updated",
      "2026-02-01T00:05:00.000Z",
      "local",
      2,
    ]);
  });

  it("returns CONFLICT when version >= 1 update has 0 changes", async () => {
    const db = new RecordingD1Database();
    db.runChanges = 0;

    const result = await createD1DsMemoRepository(db).update({
      owner_id: "local",
      content: "updated",
      version: 2,
      updated_at: "2026-02-01T00:05:00.000Z",
    });

    expect(result).toEqual({ ok: false, error: { code: "CONFLICT" } });
  });

  it("maps D1 errors to DATABASE_ERROR without leaking details", async () => {
    const db = new RecordingD1Database();
    db.throwError = new Error("SQLITE_BUSY: secret internal path");
    const repo = createD1DsMemoRepository(db);

    expect(await repo.get("local")).toEqual({ ok: false, error: { code: "DATABASE_ERROR" } });
    expect(
      await repo.update({
        owner_id: "local",
        content: "x",
        version: 0,
        updated_at: "2026-02-01T00:00:00.000Z",
      }),
    ).toEqual({ ok: false, error: { code: "DATABASE_ERROR" } });
  });
});
