import { describe, expect, it } from "vite-plus/test";
import { createTask } from "../../src/task";

describe("BDD-TM-001: domain task creation", () => {
  it("creates a task with display and edit attributes", () => {
    const result = createTask({
      id: "task-1",
      owner_id: "owner-1",
      title: "Buy milk",
      description: "low-fat",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.title).toBe("Buy milk");
    expect(result.value.description).toBe("low-fat");
    expect(result.value.status).toBe("do");
    expect(result.value.order).toBe(1);
    expect(result.value.version).toBe(1);
    expect(result.value.id).toBe("task-1");
    expect(result.value.created_at).toBe("2026-01-01T00:00:00.000Z");
    expect(result.value.updated_at).toBe("2026-01-01T00:00:00.000Z");
    expect(result.value.owner_id).toBe("owner-1");
  });

  it("returns expected validation failures as Result errors", () => {
    const invalidTitle = createTask({
      id: "task-1",
      owner_id: "owner-1",
      title: "",
      description: "",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });

    expect(invalidTitle).toEqual({ ok: false, error: { code: "INVALID_TITLE" } });
  });

});

describe("INV-TM-006: description validation", () => {
  it("accepts empty descriptions and rejects oversized descriptions", () => {
    const empty = createTask({
      id: "task-empty-description",
      owner_id: "owner-1",
      title: "Buy milk",
      description: "",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });
    expect(empty.ok).toBe(true);

    const oversized = createTask({
      id: "task-oversized-description",
      owner_id: "owner-1",
      title: "Buy milk",
      description: "😀".repeat(16_385),
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z",
    });
    expect(oversized).toEqual({ ok: false, error: { code: "INVALID_DESCRIPTION" } });
  });
});
