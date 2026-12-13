import { describe, expect, it } from "vite-plus/test";
import type { D1Database, D1PreparedStatement, D1Result } from "@cloudflare/workers-types";
import { createD1DsMemoRepository } from "../src/repository/d1-ds-memo-repository";

type Execution = { query: string; values: readonly unknown[] };

function isRow<T>(value: unknown): value is T {
  return typeof value === "object" && value !== null;
}

function successResult<T>(results: T[], changes = 0): D1Result<T> {
  return {
    success: true,
    results,
    meta: {
      duration: 0,
      size_after: 0,
      rows_read: 0,
      rows_written: 0,
      last_row_id: 0,
      changed_db: false,
      changes,
    },
  };
}

class RecordingPreparedStatement implements D1PreparedStatement {
  private values: readonly unknown[] = [];

  constructor(
    private readonly recorder: RecordingD1Database,
    private readonly query: string,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    this.values = values;
    return this;
  }

  first<T = Record<string, unknown>>(_colName?: string): Promise<T | null> {
    this.recorder.record(this.query, this.values);
    if (this.recorder.throwError !== null) {
      return Promise.reject(this.recorder.throwError);
    }
    return Promise.resolve(isRow<T>(this.recorder.firstRow) ? this.recorder.firstRow : null);
  }

  run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.recorder.record(this.query, this.values);
    if (this.recorder.throwError !== null) {
      return Promise.reject(this.recorder.throwError);
    }
    return Promise.resolve(successResult<T>([], this.recorder.runChanges));
  }

  all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    return Promise.reject(new Error("all is not used in this test"));
  }

  raw<T = unknown[]>(_options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(_options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(_options?: { columnNames?: boolean }): Promise<T[]> {
    return Promise.reject(new Error("raw is not used in this test"));
  }
}

class RecordingD1Database implements D1Database {
  readonly executions: Execution[] = [];
  firstRow: Record<string, unknown> | null = null;
  runChanges = 1;
  throwError: Error | null = null;

  prepare(query: string): D1PreparedStatement {
    return new RecordingPreparedStatement(this, query);
  }

  batch<T = unknown>(): Promise<D1Result<T>[]> {
    return Promise.reject(new Error("batch is not used in this test"));
  }

  exec(): Promise<never> {
    return Promise.reject(new Error("exec is not used in this test"));
  }

  withSession(): never {
    throw new Error("withSession is not used in this test");
  }

  dump(): Promise<never> {
    return Promise.reject(new Error("dump is not used in this test"));
  }

  record(query: string, values: readonly unknown[]): void {
    this.executions.push({ query, values: [...values] });
  }
}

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
