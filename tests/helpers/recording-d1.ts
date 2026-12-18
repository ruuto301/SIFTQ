import type { D1Database, D1PreparedStatement, D1Result } from "@cloudflare/workers-types";

export type Execution = { query: string; values: readonly unknown[] };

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
    const row = this.recorder.firstRows.length > 0 ? this.recorder.firstRows.shift() : this.recorder.firstRow;
    return Promise.resolve(isRow<T>(row) ? row : null);
  }

  run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.recorder.record(this.query, this.values);
    if (this.recorder.throwError !== null) {
      return Promise.reject(this.recorder.throwError);
    }
    return Promise.resolve(successResult<T>([], this.recorder.nextChanges()));
  }

  all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.recorder.record(this.query, this.values);
    if (this.recorder.throwError !== null) {
      return Promise.reject(this.recorder.throwError);
    }
    const rows = this.recorder.allRows.shift();
    return Promise.resolve(successResult<T>(isRowArray<T>(rows) ? rows : [], this.recorder.nextChanges()));
  }

  raw<T = unknown[]>(_options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(_options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(_options?: { columnNames?: boolean }): Promise<T[]> {
    return Promise.reject(new Error("raw is not implemented in this test double"));
  }
}

/** Queue-backed D1 double that records every statement and supports batch calls. */
export class RecordingD1Database implements D1Database {
  readonly executions: Execution[] = [];
  readonly firstRows: unknown[] = [];
  readonly allRows: unknown[] = [];
  firstRow: unknown = null;
  runChanges = 1;
  throwError: Error | null = null;
  batchCalls = 0;
  private readonly changeQueue: number[];

  constructor(changes: number[] = []) {
    this.changeQueue = [...changes];
  }

  get resultRows(): unknown[] {
    return this.allRows;
  }

  get changes(): number {
    return this.runChanges;
  }

  set changes(value: number) {
    this.runChanges = value;
  }

  get queryCount(): number {
    return this.executions.length;
  }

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

  nextChanges(): number {
    return this.changeQueue.shift() ?? this.runChanges;
  }
}
