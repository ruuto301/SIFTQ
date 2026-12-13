import app from "../../src/index";
import { SESSION_COOKIE_NAME, createSession } from "../../src/auth";
import { createMemoryDsMemoRepository } from "../../src/preview/MemoryDsMemoRepository";
import type { TaskRepository } from "../../src/repository/task-repository";
import type { DsMemoRepository } from "../../src/repository/ds-memo-repository";

export const TEST_SECRET = "test-secret";

export function authBindings(
  repo: TaskRepository,
  dsMemoRepository: DsMemoRepository = createMemoryDsMemoRepository(),
): {
  TASK_REPOSITORY: TaskRepository;
  DS_MEMO_REPOSITORY: DsMemoRepository;
  SESSION_SECRET: string;
} {
  return {
    TASK_REPOSITORY: repo,
    DS_MEMO_REPOSITORY: dsMemoRepository,
    SESSION_SECRET: TEST_SECRET,
  };
}

export async function authenticatedRequest(
  path: string,
  repo: TaskRepository,
  init: RequestInit = {},
  dsMemoRepository?: DsMemoRepository,
): Promise<Response> {
  const session = await createSession(TEST_SECRET, Date.now() + 60_000);
  const headers = new Headers(init.headers);
  headers.set("Cookie", `${SESSION_COOKIE_NAME}=${session}`);
  return app.request(path, { ...init, headers }, authBindings(repo, dsMemoRepository));
}
