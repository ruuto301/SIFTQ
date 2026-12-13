import { renderToString } from "hono/jsx/dom/server";
import { describe, expect, it } from "vite-plus/test";
import { NewTaskMeta } from "../src/components/NewTaskMeta";

describe("NewTaskMeta", () => {
  it("renders status radio choices with the selected status", () => {
    const html = renderToString(<NewTaskMeta state={{ status: "done" }} />);

    expect(html).toContain('<details data-popover-close="status">');
    expect(html).toContain("Apply status to this task");
    expect(html).toContain('name="status" value="done" checked');
    expect(html).toContain('<button type="button" class="status-choice" data-popover-cancel="true" data-cancel="true">');
    expect(html).not.toContain('name="project"');
    expect(html).not.toContain('name="area"');
    expect(html).not.toContain("Apply area to this task");
  });
});
