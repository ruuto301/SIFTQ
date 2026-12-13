import { renderToString } from "hono/jsx/dom/server";
import { describe, expect, it } from "vite-plus/test";
import { OptionMenu } from "../src/components/OptionMenu";
import { taskFixture } from "./helpers/task-fixture";

describe("OptionMenu", () => {
  it("renders all status choices in a popover", () => {
    const html = renderToString(
      <OptionMenu task={taskFixture({ id: "task-1" })} />,
    );
    expect(html).toContain("Apply status to this task");
    expect(html).toContain("do");
    expect(html).toContain("done");
    expect(html).toContain("skip");
    expect(html).toContain("Selected status");
    expect(html).not.toContain('aria-label="Project"');
    expect(html).not.toContain("Apply area to this task");
  });
});
