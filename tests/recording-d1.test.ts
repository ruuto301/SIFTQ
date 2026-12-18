import { describe, expect, it } from "vite-plus/test";
import { RecordingD1Database } from "./helpers/recording-d1";

describe("RecordingD1Database query counting", () => {
  it("counts statements executed through batch", async () => {
    const database = new RecordingD1Database();

    await database.batch([
      database.prepare("UPDATE tasks SET status = ? WHERE id = ?").bind("done", "task-1"),
      database.prepare("UPDATE tasks SET status = ? WHERE id = ?").bind("done", "task-2"),
    ]);

    expect(database.batchCalls).toBe(1);
    expect(database.queryCount).toBe(2);
    expect(database.executions.map((execution) => execution.values)).toEqual([
      ["done", "task-1"],
      ["done", "task-2"],
    ]);
  });
});
