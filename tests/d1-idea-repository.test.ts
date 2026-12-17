import { describe, expect, it } from "vite-plus/test";
import type { D1Database, D1PreparedStatement, D1Result } from "@cloudflare/workers-types";
import { createD1IdeaRepository } from "../src/repository/d1-idea-repository";

type Execution = { query: string; values: readonly unknown[] };

function isRow<T>(value: unknown): value is T {
  return typeof value === "object" && value !== null;
}

function isRowArray<T>(value: unknown): value is T[] {
  return Array.isArray(value);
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
      changed_db: changes > 0,
      changes,
    },
  };
}

class RecordingPreparedStatement implements D1PreparedStatement {
  values: readonly unknown[] = [];

  constructor(
    private readonly recorder: RecordingD1Database,
    private readonly query: string,
  ) {}

  bind(...values: unknown[]): D1PreparedStatement {
    this.values = values;
    return this;
  }

  first<T = Record<string, unknown>>(): Promise<T | null> {
    this.recorder.record(this.query, this.values);
    const row = this.recorder.firstRows.shift();
    return Promise.resolve(isRow<T>(row) ? row : null);
  }

  run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.recorder.record(this.query, this.values);
    return Promise.resolve(successResult<T>([], this.recorder.changes));
  }

  all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.recorder.record(this.query, this.values);
    const rows = this.recorder.allRows.shift();
    return Promise.resolve(successResult<T>(isRowArray<T>(rows) ? rows : []));
  }

  raw<T = unknown[]>(_options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(_options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(_options?: { columnNames?: boolean }): Promise<T[]> {
    return Promise.reject(new Error("raw is not implemented in this test double"));
  }
}

class RecordingD1Database implements D1Database {
  readonly executions: Execution[] = [];
  readonly allRows: unknown[] = [];
  readonly firstRows: unknown[] = [];
  changes = 1;
  batchCalls = 0;

  prepare(query: string): D1PreparedStatement {
    return new RecordingPreparedStatement(this, query);
  }

  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    this.batchCalls += 1;
    return Promise.all(statements.map((statement) => statement.run<T>()));
  }

  exec(): Promise<never> {
    return Promise.reject(new Error("exec is not implemented in this test double"));
  }

  withSession(): never {
    throw new Error("withSession is not implemented in this test double");
  }

  dump(): Promise<never> {
    return Promise.reject(new Error("dump is not implemented in this test double"));
  }

  record(query: string, values: readonly unknown[]): void {
    this.executions.push({ query, values: [...values] });
  }
}

const ROW = {
  id: "note-1",
  owner_id: "local",
  title: "note",
  body: "body",
  color: "default",
  pinned: 0,
  created_at: "2026-01-01T00:00:00.000Z",
  updated_at: "2026-01-01T00:00:00.000Z",
  deleted_at: null,
  preview_title: null,
  preview_description: null,
  preview_image: null,
  preview_domain: null,
  preview_fetched_at: null,
};

describe("D1 idea trash table moves (BDD-TM-063)", () => {
  it("moves a note to ideas_trash with INSERT then DELETE in one batch", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([ROW]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", true);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual([expect.objectContaining({ id: "note-1", deleted_at: expect.any(String) })]);
    expect(database.batchCalls).toBe(1);
    expect(database.executions).toHaveLength(3);
    expect(database.executions[1]?.query).toContain("INSERT INTO ideas_trash");
    expect(database.executions[1]?.query).toContain("SELECT");
    expect(database.executions[2]?.query).toContain("DELETE FROM ideas");
    expect(database.executions[2]?.values).toEqual(["note-1", "local"]);
  });

  it("restores a note from ideas_trash with INSERT then DELETE in one batch", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([{ ...ROW, deleted_at: "2026-01-10T00:00:00.000Z" }]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", false);

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value).toEqual([expect.objectContaining({ id: "note-1", deleted_at: null })]);
    expect(database.batchCalls).toBe(1);
    expect(database.executions[1]?.query).toContain("INSERT INTO ideas");
    expect(database.executions[2]?.query).toContain("DELETE FROM ideas_trash");
  });

  it("returns NOT_FOUND without mutating when a batch changes no rows", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([ROW]);
    database.changes = 0;
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["note-1"], "local", true);

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
  });

  it("returns NOT_FOUND before batching when the note is missing", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.bulkTrash(["missing"], "local", true);

    expect(result).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    expect(database.batchCalls).toBe(0);
  });

  it("lists expired trash using the deleted_at cutoff", async () => {
    const database = new RecordingD1Database();
    database.allRows.push([{ ...ROW, deleted_at: "2026-01-01T00:00:00.000Z" }]);
    const repository = createD1IdeaRepository(database);

    const result = await repository.listExpiredTrash("local", "2026-01-02T00:00:00.000Z");

    expect(result.ok).toBe(true);
    expect(database.executions[0]?.query).toContain("FROM ideas_trash");
    expect(database.executions[0]?.query).toContain("deleted_at <= ?");
    expect(database.executions[0]?.values).toEqual(["local", "2026-01-02T00:00:00.000Z"]);
  });
});
