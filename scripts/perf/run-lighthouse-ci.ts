/**
 * Runs Lighthouse CI (mobile preset) against a local preview Worker.
 *
 * Usage:
 *   bun scripts/perf/run-lighthouse-ci.ts
 *
 * Preview repositories keep the run isolated from local D1 and E2E data.
 * Results stay under tmp/lighthouse so generated reports never pollute the root.
 */
import { execFileSync, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync } from "node:zlib";
import { SESSION_COOKIE_NAME, createSession } from "../../src/auth";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const port = Number(process.env["LHCI_PORT"] ?? "4181");
const baseUrl = `http://127.0.0.1:${port}`;
const sessionSecret = "lighthouse-local-session-secret";
const outputDir = path.join(repoRoot, "tmp", "lighthouse");
const noteCount = 18;
const taskCount = 10;
const NOTE_BODY = "Lighthouse card body line\n".repeat(24);

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = (crc >>> 1) ^ (0xedb88320 & -(crc & 1));
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const typeBytes = Buffer.from(type, "ascii");
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const checksum = Buffer.alloc(4);
  checksum.writeUInt32BE(crc32(Buffer.concat([typeBytes, data])), 0);
  return Buffer.concat([length, typeBytes, data, checksum]);
}

/** Deterministic incompressible PNG larger than Lighthouse's 2 KiB offscreen threshold. */
function createTestPng(width = 64, height = 64): Buffer {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  let state = 0x12345678;
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (width * 4 + 1);
    for (let x = 0; x < width; x += 1) {
      const pixelStart = rowStart + 1 + x * 4;
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      raw[pixelStart] = state & 0xff;
      raw[pixelStart + 1] = (state >>> 8) & 0xff;
      raw[pixelStart + 2] = (state >>> 16) & 0xff;
      raw[pixelStart + 3] = 255;
    }
  }
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", header),
    pngChunk("IDAT", deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

type Seeded = { noteIds: string[]; taskIds: string[]; imageId: string | null };

function findChromeExecutable(): string | undefined {
  if (process.env["CHROME_PATH"]) return process.env["CHROME_PATH"];
  const roots = [
    process.env["PLAYWRIGHT_BROWSERS_PATH"],
    path.join(repoRoot, "tmp", "playwright-browsers"),
    path.resolve(repoRoot, "..", "tmp", "playwright-browsers"),
  ].filter((value): value is string => value !== undefined && existsSync(value));

  const names = new Set(["chrome", "chrome-headless-shell"]);
  const visit = (directory: string, depth: number): string | undefined => {
    if (depth > 4) return undefined;
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isFile() && names.has(entry.name)) return full;
      if (entry.isDirectory()) {
        const found = visit(full, depth + 1);
        if (found) return found;
      }
    }
    return undefined;
  };

  for (const root of roots) {
    const found = visit(root, 0);
    if (found) return found;
  }
  return undefined;
}

function waitForServer(child: ChildProcess, stderr: () => string): Promise<void> {
  const attempt = async (remaining: number): Promise<void> => {
    if (remaining <= 0) throw new Error(`dev server did not start:\n${stderr()}`);
    if (child.exitCode !== null) throw new Error(`dev server exited early:\n${stderr()}`);
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.status === 200) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
    await attempt(remaining - 1);
  };
  return attempt(120);
}

function stopServer(child: ChildProcess): void {
  if (child.pid === undefined || child.exitCode !== null) return;
  try {
    process.kill(-child.pid, "SIGTERM");
  } catch {
    child.kill("SIGTERM");
  }
}

function expectRecord(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null) throw new Error("expected a JSON object");
  const record: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) record[key] = item;
  return record;
}

function expectId(value: unknown): string {
  const id = expectRecord(value)["id"];
  if (typeof id !== "string") throw new Error("response is missing id");
  return id;
}

async function api(pathname: string, cookie: string, init: RequestInit): Promise<unknown> {
  const headers = new Headers(init.headers);
  headers.set("Cookie", cookie);
  if (init.body !== undefined && !(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${baseUrl}${pathname}`, { ...init, headers });
  if (!response.ok) throw new Error(`${init.method ?? "GET"} ${pathname} returned ${response.status}`);
  return response.status === 204 ? null : response.json();
}

async function seed(cookie: string): Promise<Seeded> {
  const seeded: Seeded = { noteIds: [], taskIds: [], imageId: null };
  for (let index = 0; index < noteCount; index += 1) {
    const id = expectId(
      await api("/api/ideas/notes", cookie, {
        method: "POST",
        body: JSON.stringify({ title: `lighthouse note ${index}`, body: NOTE_BODY }),
      }),
    );
    seeded.noteIds.push(id);
    if (index === 0) await new Promise((resolve) => setTimeout(resolve, 20));
  }
  const form = new FormData();
  const png = createTestPng();
  const pngBytes = new Uint8Array(png.byteLength);
  pngBytes.set(png);
  form.append("file", new File([pngBytes], "lighthouse.png", { type: "image/png" }));
  const imageId = expectId(await api("/api/images", cookie, { method: "POST", body: form }));
  seeded.imageId = imageId;
  // The first created note sorts last (oldest updated_at) and stays below four mobile viewports.
  const offscreenNoteId = seeded.noteIds[0];
  if (offscreenNoteId !== undefined) {
    await api(`/api/ideas/notes/${offscreenNoteId}/images`, cookie, {
      method: "POST",
      body: JSON.stringify({ imageId }),
    });
  }
  for (let index = 0; index < taskCount; index += 1) {
    seeded.taskIds.push(
      expectId(
        await api("/api/tasks", cookie, {
          method: "POST",
          body: JSON.stringify({ title: `lighthouse task ${index}`, description: "body ".repeat(10) }),
        }),
      ),
    );
  }
  return seeded;
}

async function cleanup(cookie: string, seeded: Seeded): Promise<void> {
  if (seeded.noteIds.length > 0) {
    await api("/api/ideas/notes/bulk", cookie, {
      method: "POST",
      body: JSON.stringify({ ids: seeded.noteIds, action: "delete" }),
    });
    await api("/api/ideas/notes/bulk", cookie, {
      method: "POST",
      body: JSON.stringify({ ids: seeded.noteIds, action: "purge" }),
    });
  }
  for (const id of seeded.taskIds) {
    const found = expectRecord(await api(`/api/tasks/${id}`, cookie, { method: "GET" }));
    const version = found["version"];
    if (typeof version !== "number") continue;
    await api(`/api/tasks/${id}`, cookie, { method: "DELETE", body: JSON.stringify({ version }) });
  }
}

function runLhci(command: "collect" | "assert", cookie: string, chromePath: string | undefined): void {
  const environment: NodeJS.ProcessEnv = {
    ...process.env,
    LHCI_COOKIE: cookie,
    LHCI_PORT: String(port),
  };
  // chrome-launcher assumes a Windows temp path on WSL. Keep the Linux
  // Chrome temp directory resolvable by exposing the WSL user AppData path.
  if (process.platform === "linux") {
    const wslAppData = `/mnt/c/Users/${process.env["USER"] ?? "user"}/AppData/Local`;
    if (existsSync(wslAppData) && (environment["PATH"] ?? "").split(":").every((entry) => !entry.startsWith("/mnt/c/Users/"))) {
      environment["PATH"] = `${wslAppData}:${environment["PATH"] ?? ""}`;
    }
  }
  if (chromePath !== undefined) environment["CHROME_PATH"] = chromePath;
  delete environment["NODE_OPTIONS"];
  execFileSync(
    path.join(repoRoot, "node_modules", ".bin", "lhci"),
    [command, `--config=${path.join(repoRoot, ".config", "lighthouserc.cjs")}`],
    { cwd: outputDir, env: environment, stdio: "inherit" },
  );
}

async function main(): Promise<void> {
  rmSync(outputDir, { recursive: true, force: true });
  mkdirSync(outputDir, { recursive: true });

  let stderrText = "";
  const child = spawn(process.execPath, ["run", "dev", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: repoRoot,
    detached: true,
    env: {
      ...process.env,
      PREVIEW_MODE: "true",
      SESSION_SECRET: sessionSecret,
      GITHUB_CLIENT_ID: "lhci-client-id",
      GITHUB_CLIENT_SECRET: "lhci-client-secret",
      GITHUB_ALLOWED_LOGIN: "lhci",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    stderrText += chunk.toString();
  });
  const cookie = await createSession(sessionSecret, Date.now() + 60 * 60 * 1000);
  const cookieHeader = `${SESSION_COOKIE_NAME}=${cookie}`;
  const seeded: Seeded = { noteIds: [], taskIds: [], imageId: null };
  try {
    await waitForServer(child, () => stderrText);
    Object.assign(seeded, await seed(cookieHeader));
    const chromePath = findChromeExecutable();
    if (chromePath === undefined) throw new Error("Chrome or Chromium executable was not found for Lighthouse CI");
    runLhci("collect", cookieHeader, chromePath);
    runLhci("assert", cookieHeader, chromePath);
  } finally {
    try {
      await cleanup(cookieHeader, seeded);
    } catch (error) {
      process.stderr.write(`lighthouse cleanup failed: ${String(error)}\n`);
    }
    stopServer(child);
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});
