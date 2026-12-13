import { renderToString } from "hono/jsx/dom/server";
import { describe, expect, it } from "vite-plus/test";
import { TaskMeta } from "../src/components/TaskMeta";
import { taskFixture } from "./helpers/task-fixture";

describe("TaskMeta", () => {
  it("renders status and working toggle without project select", () => {
    const html = renderToString(
      <TaskMeta task={taskFixture({ status: "do", working: false })} />,
    );

    expect(html).toContain("do");
    expect(html).toContain(">Working<");
    expect(html).toContain("not working");
    expect(html).not.toContain('aria-label="Project"');
    expect(html).not.toContain("area-badge");
  });
});
