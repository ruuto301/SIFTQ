import { describe, expect, it } from "vite-plus/test";
import { DS_MEMO_CONTENT_MAX_CODE_POINTS } from "../src/ds-memo";
import { findTool } from "../src/mcp";
import type { ToolContext, ToolResult } from "../src/mcp/types";
import { createMemoryDsMemoRepository } from "../src/preview/MemoryDsMemoRepository";
import { createMemoryTaskRepository } from "../src/preview/MemoryTaskRepository";
import { err } from "../src/result";

function context(dsMemos = createMemoryDsMemoRepository()): ToolContext {
  return {
    env: {},
    tasks: createMemoryTaskRepository(),
    dsMemos,
  };
}

async function call(ctx: ToolContext, name: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
  const tool = findTool(name);
  if (tool === undefined) throw new Error(`unknown tool: ${name}`);
  return tool.handler(ctx, args);
}

function payload(result: ToolResult): unknown {
  const first = result.content[0];
  return JSON.parse(first === undefined ? "null" : first.text);
}

function code(result: ToolResult): string {
  const value = payload(result);
  return typeof value === "object" && value !== null && "code" in value ? String(value["code"]) : "";
}

describe("MCP DS tools", () => {
  it("gets an empty DS memo before the first save", async () => {
    const result = await call(context(), "get_ds");
    expect(result.isError).toBeUndefined();
    expect(payload(result)).toEqual({
      owner_id: "local",
      content: "",
      version: 0,
      updated_at: "",
    });
  });

  it("updates the DS memo with version 0 and increments version", async () => {
    const ctx = context();
    const first = await call(ctx, "update_ds", { content: "# Today\n- ship #813", version: 0 });
    expect(first.isError).toBeUndefined();
    expect(payload(first)).toMatchObject({
      owner_id: "local",
      content: "# Today\n- ship #813",
      version: 1,
    });

    const fetched = await call(ctx, "get_ds");
    expect(payload(fetched)).toMatchObject({
      owner_id: "local",
      content: "# Today\n- ship #813",
      version: 1,
    });

    const second = await call(ctx, "update_ds", { content: "# Today\n- done", version: 1 });
    expect(second.isError).toBeUndefined();
    expect(payload(second)).toMatchObject({
      owner_id: "local",
      content: "# Today\n- done",
      version: 2,
    });
  });

  it("returns CONFLICT when version is stale", async () => {
    const ctx = context();
    await call(ctx, "update_ds", { content: "v1", version: 0 });
    const stale = await call(ctx, "update_ds", { content: "v2", version: 0 });
    expect(stale.isError).toBe(true);
    expect(code(stale)).toBe("CONFLICT");
  });
});

describe("MCP DS tools errors", () => {

  it("rejects invalid content and invalid version", async () => {
    const ctx = context();
    const tooLong = "a".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS + 1);
    expect(code(await call(ctx, "update_ds", { content: 123, version: 0 }))).toBe("INVALID_CONTENT");
    expect(code(await call(ctx, "update_ds", { content: tooLong, version: 0 }))).toBe("INVALID_CONTENT");
    expect(code(await call(ctx, "update_ds", { content: "ok", version: -1 }))).toBe("INVALID_VERSION");
    expect(code(await call(ctx, "update_ds", { content: "ok", version: 1.5 }))).toBe("INVALID_VERSION");
  });

  it("propagates repository errors from get_ds and update_ds", async () => {
    const failingRepo: import("../src/repository/ds-memo-repository").DsMemoRepository = {
      get: async () => err({ code: "DATABASE_ERROR" as const }),
      update: async () => err({ code: "DATABASE_ERROR" as const }),
    };
    const ctx = context(failingRepo);
    const getRes = await call(ctx, "get_ds");
    expect(getRes.isError).toBe(true);
    expect(code(getRes)).toBe("DATABASE_ERROR");

    const updateRes = await call(ctx, "update_ds", { content: "ok", version: 0 });
    expect(updateRes.isError).toBe(true);
    expect(code(updateRes)).toBe("DATABASE_ERROR");
  });
});
