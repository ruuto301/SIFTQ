import { describe, expect, it } from "vite-plus/test";
import type { D1Database } from "@cloudflare/workers-types";
import { RecordingD1Database } from "./helpers/recording-d1";
import type { Execution } from "./helpers/recording-d1";
import { createMemoryTaskRepository } from "./helpers/memory-task-repository";
import { taskFixture } from "./helpers/task-fixture";
import { createD1TaskRepository } from "../src/repository/d1-task-repository";
import type { TaskRepository } from "../src/repository/task-repository";
import type { Task } from "../src/task";

function expectInsertExecution(execution: Execution | undefined, task: Task): void {
  expect(execution?.query).toContain("INSERT INTO tasks");
  expect(execution?.values).toEqual([
    task.id,
    "local",
    task.title,
    task.description,
    task.status,
    0,
    task.order,
    task.version,
    task.created_at,
    task.updated_at,
  ]);
}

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

const repositoryMethods = ["bulkRemove", "bulkUpdateStatus", "find", "insert", "list", "move", "remove", "update"];

describe("TaskRepository contract", () => {
  it("inserts and reads a task through the in-memory double", async () => {
    const repository = createMemoryTaskRepository();
    const task = taskFixture({ id: "task-1" });

    const inserted = await repository.insert(task);
    const listed = await repository.list();

    expect(inserted.ok).toBe(true);
    expect(listed.ok).toBe(true);
    if (!inserted.ok || !listed.ok) return;
    expect(inserted.value.id).toBe("task-1");
    expect(listed.value.map((item) => item.id)).toContain("task-1");
  });

  it("exposes the contract from both repository factories", () => {
    const repositories: TaskRepository[] = [
      createMemoryTaskRepository(),
      createD1TaskRepository(unusedD1Database),
    ];

    for (const repository of repositories) {
      expect(Object.keys(repository).sort()).toEqual(repositoryMethods);
    }
  });

  it("maps inserts through the D1 adapter", async () => {
    const database = new RecordingD1Database([1, 1]);
    const repository = createD1TaskRepository(database);
    const task = taskFixture({ id: "task-1", version: 1 });

    const inserted = await repository.insert(task);

    expect(inserted.ok).toBe(true);
    expect(database.executions).toHaveLength(1);
    expectInsertExecution(database.executions[0], task);
  });

  it("maps updates through the D1 adapter", async () => {
    const database = new RecordingD1Database([1]);
    const repository = createD1TaskRepository(database);
    const task = taskFixture({ id: "task-1", version: 1 });

    const updated = await repository.update(task);

    expect(updated.ok).toBe(true);
    expect(database.executions[0]?.query).toContain("UPDATE tasks SET title");
  });

  it("returns conflicts from failed D1 updates", async () => {
    const updateDatabase = new RecordingD1Database([0]);
    const updateRepository = createD1TaskRepository(updateDatabase);
    const task = taskFixture({ id: "task-1", version: 1 });

    const updated = await updateRepository.update(task);

    expect(updated).toEqual({ ok: false, error: { code: "CONFLICT" } });
  });
});

describe("Task list ordering by updated_at", () => {
  it("lists the most recently updated task first through the in-memory double", async () => {
    const repository = createMemoryTaskRepository();
    await repository.insert(taskFixture({ id: "old", updated_at: "2026-01-01T00:00:00.000Z" }));
    await repository.insert(taskFixture({ id: "new", updated_at: "2026-03-01T00:00:00.000Z" }));
    await repository.insert(taskFixture({ id: "mid", updated_at: "2026-02-01T00:00:00.000Z" }));

    const listed = await repository.list();

    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    expect(listed.value.map((task) => task.id)).toEqual(["new", "mid", "old"]);
  });

  it("orders the D1 task list query by updated_at descending", async () => {
    const database = new RecordingD1Database([1]);
    const repository = createD1TaskRepository(database);

    const listed = await repository.list();

    expect(listed.ok).toBe(true);
    expect(database.executions[0]?.query).toContain("ORDER BY updated_at DESC");
  });
});

function taskRow(task: Task): Record<string, unknown> {
  return { ...task, working: task.working ? 1 : 0 };
}

describe("Memory task reorder", () => {
  it("moves tasks without touching version or updated_at", async () => {
    const repository = createMemoryTaskRepository();
    await repository.insert(
      taskFixture({ id: "task-1", order: 1, version: 3, updated_at: "2026-01-01T00:00:00.000Z" }),
    );
    await repository.insert(
      taskFixture({ id: "task-2", order: 2, version: 5, updated_at: "2026-02-01T00:00:00.000Z" }),
    );

    const moved = await repository.move([
      { id: "task-2", order: 1 },
      { id: "task-1", order: 2 },
    ]);

    expect(moved).toEqual({
      ok: true,
      value: [
        expect.objectContaining({ id: "task-2", order: 1, version: 5, updated_at: "2026-02-01T00:00:00.000Z" }),
        expect.objectContaining({ id: "task-1", order: 2, version: 3, updated_at: "2026-01-01T00:00:00.000Z" }),
      ],
    });
    const listed = await repository.list();
    expect(listed.ok).toBe(true);
    if (!listed.ok) return;
    const orders = new Map(listed.value.map((task) => [task.id, task.order]));
    expect(orders.get("task-2")).toBe(1);
    expect(orders.get("task-1")).toBe(2);
  });

  it("rejects an unknown task id without changing any order", async () => {
    const repository = createMemoryTaskRepository();
    await repository.insert(taskFixture({ id: "task-1", order: 1 }));

    const moved = await repository.move([
      { id: "task-1", order: 2 },
      { id: "missing", order: 1 },
    ]);

    expect(moved).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    const listed = await repository.list();
    expect(listed).toEqual({
      ok: true,
      value: [expect.objectContaining({ id: "task-1", order: 1 })],
    });
  });
});

describe("D1 task reorder", () => {
  it("updates only the order column in one batch", async () => {
    const database = new RecordingD1Database([1, 1, 1]);
    database.resultRows.push([
      taskRow(taskFixture({ id: "task-1", order: 1, version: 3 })),
      taskRow(taskFixture({ id: "task-2", order: 2, version: 5 })),
    ]);

    const moved = await createD1TaskRepository(database).move([
      { id: "task-2", order: 1 },
      { id: "task-1", order: 2 },
    ]);

    expect(moved).toEqual({
      ok: true,
      value: [
        expect.objectContaining({ id: "task-2", order: 1, version: 5 }),
        expect.objectContaining({ id: "task-1", order: 2, version: 3 }),
      ],
    });
    const updates = database.executions.filter((execution) => execution.query.startsWith("UPDATE tasks"));
    expect(updates.map((execution) => execution.values)).toEqual([
      [1, "task-2", "local"],
      [2, "task-1", "local"],
    ]);
    expect(
      updates.every(
        (execution) => !execution.query.includes("version") && !execution.query.includes("updated_at"),
      ),
    ).toBe(true);
  });

  it("rejects an unknown task id without issuing D1 updates", async () => {
    const database = new RecordingD1Database([1]);
    database.resultRows.push([taskRow(taskFixture({ id: "task-1", order: 1 }))]);

    const moved = await createD1TaskRepository(database).move([{ id: "missing", order: 1 }]);

    expect(moved).toEqual({ ok: false, error: { code: "NOT_FOUND" } });
    expect(database.executions.some((execution) => execution.query.startsWith("UPDATE"))).toBe(false);
  });
});
