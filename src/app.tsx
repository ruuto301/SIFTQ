import { Hono } from "hono";
import type { Context } from "hono";
import { getCookie } from "hono/cookie";
import { CLIENT_ASSETS, CLIENT_ASSET_PATHS } from "./client/scripts";
import { SESSION_COOKIE_NAME, isValidSession } from "./auth";
import { createD1TaskRepository } from "./repository/d1-task-repository";
import type { TaskRepository } from "./repository/task-repository";
import { createD1DsMemoRepository } from "./repository/d1-ds-memo-repository";
import type { DsMemoRepository } from "./repository/ds-memo-repository";
import { createD1IdeaRepository } from "./repository/d1-idea-repository";
import type { IdeaRepository } from "./repository/idea-repository";
import { createD1ImageRepository, createMemoryImageRepository } from "./repository/image-repository";
import type { ImageRepository } from "./repository/image-repository";
import { createMemoryTaskRepository } from "./preview/MemoryTaskRepository";
import { createMemoryDsMemoRepository } from "./preview/MemoryDsMemoRepository";
import { createMemoryIdeaRepository } from "./preview/MemoryIdeaRepository";
import { PREVIEW_TASKS } from "./preview/tasks";
import { PREVIEW_IDEAS } from "./preview/ideas";
import { registerAuthRoutes } from "./routes/auth";
import { registerDsApiRoutes } from "./routes/ds-api";
import { registerTaskApiRoutes } from "./routes/task-api";
import { registerIdeaApiRoutes } from "./routes/idea-api";
import { registerIdeaImageApiRoutes } from "./routes/idea-image-api";
import { registerIdeaAttachmentApiRoutes } from "./routes/idea-attachment-api";
import type { IdeaAttachmentBucket } from "./routes/idea-attachment-api";
import { registerImageApiRoutes } from "./routes/image-api";
import { registerMarkdownApiRoutes } from "./routes/markdown-api";
import { registerTaskScreenRoutes } from "./routes/task-screens";
import { registerIdeaScreenRoutes } from "./routes/idea-screens";
import { mcpUnauthorized, registerMcpRoutes } from "./routes/mcp";
import { registerOAuthRoutes, verifyMcpToken } from "./oauth";
import type { AppEnv } from "./app-env";

const app = new Hono<AppEnv>();
const previewRepository = createMemoryTaskRepository(PREVIEW_TASKS);
const previewDsMemoRepository = createMemoryDsMemoRepository();
const previewIdeaRepository = createMemoryIdeaRepository(PREVIEW_IDEAS);
const previewImageRepository = createMemoryImageRepository();

const PUBLIC_PATHS = new Set([
  "/login",
  "/auth/github",
  "/auth/github/callback",
  "/auth/reset",
  "/.well-known/oauth-protected-resource",
  "/.well-known/oauth-authorization-server",
  "/oauth/register",
  "/oauth/token",
  "/oauth/revoke",
  ...CLIENT_ASSET_PATHS,
]);

function isPublicPath(path: string): boolean {
  return PUBLIC_PATHS.has(path);
}

function sessionSecret(c: Context<AppEnv>): string | null {
  return c.env.SESSION_SECRET ?? null;
}

/** The DSH transport reaches the task API with a shared secret instead of a session. */
function hasInternalToken(c: Context<AppEnv>): boolean {
  const token = c.env.DSH_INTERNAL_TOKEN;
  if (token === undefined || token === "") return false;
  return c.req.header("authorization") === `Bearer ${token}`;
}

function unauthorizedResponse(c: Context<AppEnv>): Response {
  if (c.req.path.startsWith("/api/")) {
    return c.json(
      {
        type: "about:blank",
        title: "Unauthorized",
        status: 401,
        code: "UNAUTHORIZED",
      },
      401,
    );
  }
  if (c.req.header("HX-Request") === "true") {
    c.header("HX-Redirect", "/login");
    return c.body(null, 401);
  }
  return c.redirect("/login");
}

app.use("*", async (c, next) => {
  if (isPublicPath(c.req.path)) return next();
  if (hasInternalToken(c)) return next();
  if (c.req.path === "/mcp") {
    // MCP clients authenticate with an OAuth access token issued to a delegated client.
    if ((await verifyMcpToken(c.env, c.req.header("authorization"))) !== null) return next();
    return mcpUnauthorized(c);
  }
  const secret = sessionSecret(c);
  if (secret === null) return c.text("Authentication is not configured", 503);
  const session = getCookie(c, SESSION_COOKIE_NAME);
  if (session !== undefined && (await isValidSession(secret, session))) return next();
  return unauthorizedResponse(c);
});

registerAuthRoutes(app);

function repository(c: Context<AppEnv>): TaskRepository {
  if (c.env.PREVIEW_MODE === "true") return previewRepository;
  if (c.env.TASK_REPOSITORY) return c.env.TASK_REPOSITORY;
  if (c.env.DB) return createD1TaskRepository(c.env.DB);
  throw new Error("task repository is not configured");
}

function ideaRepository(c: Context<AppEnv>): IdeaRepository {
  if (c.env.PREVIEW_MODE === "true") return previewIdeaRepository;
  if (c.env.IDEA_REPOSITORY) return c.env.IDEA_REPOSITORY;
  if (c.env.DB) return createD1IdeaRepository(c.env.DB);
  throw new Error("idea repository is not configured");
}

function dsMemoRepository(c: Context<AppEnv>): DsMemoRepository {
  if (c.env.PREVIEW_MODE === "true") return previewDsMemoRepository;
  if (c.env.DS_MEMO_REPOSITORY) return c.env.DS_MEMO_REPOSITORY;
  if (c.env.DB) return createD1DsMemoRepository(c.env.DB);
  throw new Error("ds memo repository is not configured");
}

function imageRepository(c: Context<AppEnv>): ImageRepository {
  if (c.env.PREVIEW_MODE === "true") return previewImageRepository;
  if (c.env.IMAGE_REPOSITORY) return c.env.IMAGE_REPOSITORY;
  if (c.env.DB) return createD1ImageRepository(c.env.DB);
  throw new Error("image repository is not configured");
}

/** 添付は R2 バケットが無い環境では 503 を返し、起動自体は継続する。 */
function attachmentBucket(c: Context<AppEnv>): IdeaAttachmentBucket | null {
  return c.env.ATTACHMENTS ?? null;
}

registerDsApiRoutes(app, dsMemoRepository);
registerTaskApiRoutes(app, repository, ideaRepository, imageRepository, dsMemoRepository);
registerIdeaApiRoutes(app, {
  ideas: ideaRepository,
  images: imageRepository,
  tasks: repository,
  dsMemos: dsMemoRepository,
  attachments: attachmentBucket,
});
registerIdeaImageApiRoutes(app, ideaRepository, imageRepository);
registerIdeaAttachmentApiRoutes(app, ideaRepository, attachmentBucket);
registerImageApiRoutes(app, imageRepository);
registerMarkdownApiRoutes(app);
registerTaskScreenRoutes(app, repository, dsMemoRepository);
registerIdeaScreenRoutes(app, ideaRepository);
registerOAuthRoutes(app);
registerMcpRoutes(app, repository, dsMemoRepository);

for (const asset of CLIENT_ASSETS) {
  app.get(asset.path, (c) =>
    c.body(asset.body, 200, {
      "content-type": asset.contentType,
      "cache-control": "public, max-age=0, must-revalidate",
    }),
  );
  app.get(asset.hashedPath, (c) =>
    c.body(asset.body, 200, {
      "content-type": asset.contentType,
      "cache-control": "public, max-age=31536000, immutable",
    }),
  );
}

export default app;
