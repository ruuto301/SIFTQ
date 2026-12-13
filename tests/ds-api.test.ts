import { Hono } from "hono";
import { describe, expect, it } from "vite-plus/test";
import { DS_MEMO_CONTENT_MAX_CODE_POINTS } from "../src/ds-memo";
import { createMemoryDsMemoRepository } from "../src/preview/MemoryDsMemoRepository";
import type { DsMemoRepository } from "../src/repository/ds-memo-repository";
import { err } from "../src/result";
import { registerDsApiRoutes } from "../src/routes/ds-api";

type TestEnv = { Bindings: Record<string, unknown> };

function createTestApp(repo: DsMemoRepository): Hono<TestEnv> {
  const app = new Hono<TestEnv>();
  registerDsApiRoutes(app, () => repo);
  return app;
}

function putJson(body: unknown): RequestInit {
  return {
    method: "PUT",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  };
}

describe("ds API routes", () => {
  it("GET /api/ds returns empty memo when none exists", async () => {
    const app = createTestApp(createMemoryDsMemoRepository());

    const res = await app.request("/api/ds");

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      owner_id: "local",
      content: "",
      version: 0,
      updated_at: "",
    });
  });

  it("GET /api/ds returns 500 on DATABASE_ERROR", async () => {
    const failingRepo: DsMemoRepository = {
      get: async () => err({ code: "DATABASE_ERROR" }),
      update: async () => err({ code: "DATABASE_ERROR" }),
    };
    const app = createTestApp(failingRepo);

    const res = await app.request("/api/ds");

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: "DATABASE_ERROR" });
  });

  it("PUT /api/ds creates, updates, and returns 409 on version conflict", async () => {
    const app = createTestApp(createMemoryDsMemoRepository());

    const created = await app.request("/api/ds", putJson({ content: "first", version: 0 }));
    expect(created.status).toBe(200);
    const createdBody = await created.json();
    expect(createdBody).toMatchObject({
      owner_id: "local",
      content: "first",
      version: 1,
    });
    expect(typeof createdBody.updated_at).toBe("string");
    expect(createdBody.updated_at.length).toBeGreaterThan(0);

    const updated = await app.request("/api/ds", putJson({ content: "second", version: 1 }));
    expect(updated.status).toBe(200);
    expect(await updated.json()).toMatchObject({
      owner_id: "local",
      content: "second",
      version: 2,
    });

    const conflict = await app.request("/api/ds", putJson({ content: "stale", version: 1 }));
    expect(conflict.status).toBe(409);
    expect(await conflict.json()).toEqual({ code: "CONFLICT" });
  });
});

describe("ds API validation and errors", () => {

  it("PUT /api/ds validates content and version", async () => {
    const app = createTestApp(createMemoryDsMemoRepository());

    const badJson = await app.request("/api/ds", { method: "PUT", body: "not-json" });
    expect(badJson.status).toBe(400);
    expect(await badJson.json()).toEqual({ code: "INVALID_CONTENT" });

    const nonStringContent = await app.request("/api/ds", putJson({ content: 123, version: 0 }));
    expect(nonStringContent.status).toBe(400);
    expect(await nonStringContent.json()).toEqual({ code: "INVALID_CONTENT" });

    const tooLongContent = await app.request(
      "/api/ds",
      putJson({ content: "a".repeat(DS_MEMO_CONTENT_MAX_CODE_POINTS + 1), version: 0 }),
    );
    expect(tooLongContent.status).toBe(400);
    expect(await tooLongContent.json()).toEqual({ code: "INVALID_CONTENT" });

    const badVersion = await app.request("/api/ds", putJson({ content: "ok", version: -1 }));
    expect(badVersion.status).toBe(400);
    expect(await badVersion.json()).toEqual({ code: "INVALID_VERSION" });
  });

  it("PUT /api/ds returns 500 on DATABASE_ERROR", async () => {
    const failingRepo: DsMemoRepository = {
      get: async () => err({ code: "DATABASE_ERROR" }),
      update: async () => err({ code: "DATABASE_ERROR" }),
    };
    const app = createTestApp(failingRepo);

    const res = await app.request("/api/ds", putJson({ content: "ok", version: 0 }));

    expect(res.status).toBe(500);
    expect(await res.json()).toEqual({ code: "DATABASE_ERROR" });
  });
});
