import type { Context, Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { parseDsMemoUpdate } from "../ds-memo";
import type { DsMemoErrorCode } from "../ds-memo";
import { isRecord } from "../records";
import type { DsMemoRepository } from "../repository/ds-memo-repository";
import { problem, readJsonRecord } from "./api-helpers";

type ApiEnv = { Bindings: Record<string, unknown> };

const DEFAULT_OWNER_ID = "local";

function updateErrorStatus(code: DsMemoErrorCode): ContentfulStatusCode {
  switch (code) {
    case "INVALID_CONTENT":
    case "INVALID_VERSION":
      return 400;
    case "CONFLICT":
      return 409;
    case "DATABASE_ERROR":
      return 500;
    default: {
      const _exhaustive: never = code;
      return _exhaustive;
    }
  }
}

export function registerDsApiRoutes<T extends ApiEnv>(
  app: Hono<T>,
  dsMemoRepository: (c: Context<T>) => DsMemoRepository,
): void {
  app.get("/api/ds", async (c) => {
    const result = await dsMemoRepository(c).get(DEFAULT_OWNER_ID);
    if (!result.ok) return problem(c, 500, result.error.code);
    return c.json(result.value, 200);
  });

  app.put("/api/ds", async (c) => {
    const body = await readJsonRecord(c, isRecord);
    const parsed = parseDsMemoUpdate(body);
    if (!parsed.ok) {
      return problem(c, 400, parsed.error.code);
    }

    const result = await dsMemoRepository(c).update({ owner_id: DEFAULT_OWNER_ID, ...parsed.value, updated_at: new Date().toISOString() });

    if (!result.ok) {
      return problem(c, updateErrorStatus(result.error.code), result.error.code);
    }

    return c.json(result.value, 200);
  });
}
