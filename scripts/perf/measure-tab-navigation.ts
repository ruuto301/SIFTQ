/**
 * Measures tab navigation on a mobile-like network and CPU profile.
 *
 * Usage:
 *   . ./.config/env.sh
 *   bun scripts/perf/measure-tab-navigation.ts
 *
 * The script applies local D1 migrations, starts `cf dev`, seeds 30 notes and
 * 10 tasks through the authenticated API, measures /ideas -> /tasks -> /ds ->
 * /ideas with Playwright (4G throttle + 4x CPU slowdown), counts D1 statements
 * for /ideas, then removes the seeded data and stops the server.
 */
import { execFileSync, spawn } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import type { Browser, BrowserContext, Page } from "@playwright/test";
import type { D1Database, D1PreparedStatement, D1Result } from "@cloudflare/workers-types";
import { SESSION_COOKIE_NAME, createSession } from "../../src/auth";
import app from "../../src/index";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const port = Number(process.env["PERF_PORT"] ?? "4180");
const baseUrl = `http://127.0.0.1:${port}`;
const sessionSecret = "perf-measure-session-secret";
const noteCount = 30;
const taskCount = 10;
const runs = Number(process.env["PERF_RUNS"] ?? "3");
const transitionPaths = ["/tasks", "/ds", "/ideas"] as const;
const networkProfile = {
  name: "4G",
  latencyMs: 150,
  downloadBytesPerSecond: (1.6 * 1024 * 1024) / 8,
  uploadBytesPerSecond: (750 * 1024) / 8,
};
const cpuSlowdownRate = 4;

type NoteRow = {
  id: string;
  owner_id: string;
  title: string;
  body: string;
  color: "default";
  pinned: 0;
  created_at: string;
  updated_at: string;
  deleted_at: null;
  preview_title: null;
  preview_description: null;
  preview_image: null;
  preview_domain: null;
  preview_fetched_at: null;
};
type TaskSummary = { id: string; version: number };
type Seeded = { noteIds: string[]; tasks: TaskSummary[] };
type QueryResponse = { kind: "rows"; rows: unknown[] } | { kind: "row"; row: unknown };

type TransitionMetrics = {
  path: string;
  ttfbMs: number | null;
  clickToDclMs: number;
  clickToPaintMs: number;
  transferBytes: number;
  requestCount: number;
};

type Measurement = {
  environment: {
    viewport: string;
    network: string;
    cpuSlowdown: number;
    runs: number;
    notes: number;
    tasks: number;
  };
  transitions: Record<string, TransitionMetrics>;
  d1Queries: Record<string, number>;
};

function noteRows(count: number): NoteRow[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `perf-note-${String(index).padStart(2, "0")}`,
    owner_id: "local",
    title: `perf note ${index}`,
    body: `本文 ${index} `.repeat(8),
    color: "default",
    pinned: 0,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    deleted_at: null,
    preview_title: null,
    preview_description: null,
    preview_image: null,
    preview_domain: null,
    preview_fetched_at: null,
  }));
}

function isRow<T>(value: unknown): value is T {
  return typeof value === "object" && value !== null;
}

function isRowArray<T>(value: unknown): value is T[] {
  return Array.isArray(value);
}

function successResult<T>(results: T[]): D1Result<T> {
  return {
    success: true,
    results,
    meta: {
      duration: 0,
      size_after: 0,
      rows_read: 0,
      rows_written: 0,
      last_row_id: 0,
      changed_db: false,
      changes: 0,
    },
  };
}

class QueryCountingStatement implements D1PreparedStatement {
  constructor(
    private readonly database: QueryCountingDatabase,
    private readonly query: string,
  ) {}

  bind(..._values: unknown[]): D1PreparedStatement {
    return this;
  }

  first<T = Record<string, unknown>>(): Promise<T | null> {
    this.database.queryCount += 1;
    const response = this.database.answer(this.query);
    const row = response.kind === "row" ? response.row : null;
    return Promise.resolve(isRow<T>(row) ? row : null);
  }

  run<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.database.queryCount += 1;
    return Promise.resolve(successResult<T>([]));
  }

  all<T = Record<string, unknown>>(): Promise<D1Result<T>> {
    this.database.queryCount += 1;
    const response = this.database.answer(this.query);
    const rows = response.kind === "rows" ? response.rows : [];
    return Promise.resolve(successResult<T>(isRowArray<T>(rows) ? rows : []));
  }

  raw<T = unknown[]>(_options: { columnNames: true }): Promise<[string[], ...T[]]>;
  raw<T = unknown[]>(_options?: { columnNames?: false }): Promise<T[]>;
  raw<T = unknown[]>(_options?: { columnNames?: boolean }): Promise<T[]> {
    return Promise.reject(new Error("raw is not implemented"));
  }
}

/** A minimal D1 double that answers the /ideas screen queries for N notes. */
class QueryCountingDatabase implements D1Database {
  queryCount = 0;

  constructor(private readonly count: number) {}

  answer(query: string): QueryResponse {
    const lower = query.toLowerCase();
    if (lower.includes("from idea_images")) return { kind: "rows", rows: [] };
    if (lower.includes("from idea_attachments")) return { kind: "rows", rows: [] };
    if (lower.includes("as notes")) {
      return {
        kind: "row",
        row: { notes: this.count, pinned: 0, unpinned: this.count, trash: 0 },
      };
    }
    if (lower.includes("order by pinned")) {
      return { kind: "rows", rows: noteRows(this.count) };
    }
    if (lower.includes("from ideas_trash")) {
      return { kind: "row", row: { trash: 0 } };
    }
    return { kind: "row", row: null };
  }

  prepare(query: string): D1PreparedStatement {
    return new QueryCountingStatement(this, query);
  }

  async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
    const results: D1Result<T>[] = [];
    for (const statement of statements) {
      results.push(await statement.run<T>());
    }
    return results;
  }

  exec(): Promise<never> {
    return Promise.reject(new Error("exec is not implemented"));
  }

  withSession(): never {
    throw new Error("withSession is not implemented");
  }

  dump(): Promise<never> {
    return Promise.reject(new Error("dump is not implemented"));
  }
}

async function d1QueryCount(notes: number): Promise<number> {
  const database = new QueryCountingDatabase(notes);
  const cookie = await createSession(sessionSecret, Date.now() + 60 * 60 * 1000);
  const response = await app.request(
    "/ideas",
    { headers: { Cookie: `${SESSION_COOKIE_NAME}=${cookie}` } },
    { SESSION_SECRET: sessionSecret, DB: database },
  );
  if (response.status !== 200) {
    throw new Error(`/ideas returned ${response.status} while counting queries`);
  }
  return database.queryCount;
}

async function waitForServer(child: ChildProcess, stderr: () => string): Promise<void> {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    if (child.exitCode !== null) {
      throw new Error(`dev server exited early:\n${stderr()}`);
    }
    try {
      const response = await fetch(`${baseUrl}/login`);
      if (response.status === 200) return;
    } catch {
      // Server is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`dev server did not start:\n${stderr()}`);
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

function expectId(value: unknown): { id: string } {
  const record = expectRecord(value);
  if (typeof record["id"] !== "string") throw new Error("response is missing id");
  return { id: record["id"] };
}

function expectTaskSummary(value: unknown): TaskSummary {
  const record = expectRecord(value);
  if (typeof record["id"] !== "string" || typeof record["version"] !== "number") {
    throw new Error("response is missing task id or version");
  }
  return { id: record["id"], version: record["version"] };
}

function expectVoid(_value: unknown): void {
  return undefined;
}

async function api<T>(
  path: string,
  cookie: string,
  init: RequestInit,
  parse: (value: unknown) => T,
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Cookie", cookie);
  if (init.body !== undefined && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }
  const response = await fetch(`${baseUrl}${path}`, { ...init, headers });
  if (!response.ok) {
    throw new Error(`${init.method ?? "GET"} ${path} returned ${response.status}`);
  }
  if (response.status === 204) return parse(undefined);
  return parse(await response.json());
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((left, right) => left - right);
  const middle = Math.floor(sorted.length / 2);
  const value = sorted[middle];
  if (value === undefined) return 0;
  return sorted.length % 2 === 1 ? value : (value + (sorted[middle - 1] ?? value)) / 2;
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

async function waitForNextPaint(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => resolve());
      }),
  );
}

async function waitForPaint(page: Page): Promise<void> {
  await waitForNextPaint(page);
  await waitForNextPaint(page);
}

async function measureTransition(page: Page, targetPath: string): Promise<TransitionMetrics> {
  const start = performance.now();
  await Promise.all([
    page.waitForURL((url) => url.pathname === targetPath, { waitUntil: "domcontentloaded" }),
    page.locator(`nav.nav a[href="${targetPath}"]`).click(),
  ]);
  const dcl = performance.now();
  await waitForPaint(page);
  const paint = performance.now();
  const navigation = await page.evaluate(() => {
    const nav = performance
      .getEntriesByType("navigation")
      .find((entry): entry is PerformanceNavigationTiming => entry.entryType === "navigation");
    const resources = performance
      .getEntriesByType("resource")
      .filter((entry): entry is PerformanceResourceTiming => entry.entryType === "resource");
    const transferBytes =
      (nav?.transferSize ?? 0) + resources.reduce((sum, entry) => sum + entry.transferSize, 0);
    const networkResources = resources.filter((entry) => entry.transferSize > 0);
    return {
      ttfbMs: nav === undefined ? null : nav.responseStart - nav.requestStart,
      transferBytes,
      requestCount: networkResources.length + (nav !== undefined && nav.transferSize > 0 ? 1 : 0),
    };
  });
  return {
    path: targetPath,
    ttfbMs: navigation.ttfbMs,
    clickToDclMs: dcl - start,
    clickToPaintMs: paint - start,
    transferBytes: navigation.transferBytes,
    requestCount: navigation.requestCount,
  };
}

async function createContext(browser: Browser, cookie: string): Promise<BrowserContext> {
  const context = await browser.newContext({
    baseURL: baseUrl,
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 3,
  });
  await context.addCookies([
    {
      name: SESSION_COOKIE_NAME,
      value: cookie,
      url: baseUrl,
    },
  ]);
  return context;
}

async function throttlePage(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", {
    offline: false,
    latency: networkProfile.latencyMs,
    downloadThroughput: networkProfile.downloadBytesPerSecond,
    uploadThroughput: networkProfile.uploadBytesPerSecond,
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: cpuSlowdownRate });
}

function appendSample(
  samples: Map<string, TransitionMetrics[]>,
  key: string,
  sample: TransitionMetrics,
): void {
  const existing = samples.get(key);
  if (existing === undefined) samples.set(key, [sample]);
  else existing.push(sample);
}

async function collectSamples(
  browser: Browser,
  cookie: string,
  prefix: string,
): Promise<Map<string, TransitionMetrics[]>> {
  const samples = new Map<string, TransitionMetrics[]>();
  for (let run = 0; run < runs; run += 1) {
    const context = await createContext(browser, cookie);
    try {
      const page = await context.newPage();
      await throttlePage(page);
      const initialUrl = `${baseUrl}/ideas?q=${encodeURIComponent(prefix)}`;
      await page.goto(initialUrl, { waitUntil: "domcontentloaded" });
      await waitForPaint(page);
      for (const targetPath of transitionPaths) {
        const sample = await measureTransition(page, targetPath);
        appendSample(samples, `/ideas->${targetPath}`, sample);
      }
    } finally {
      await context.close();
    }
  }
  return samples;
}

function aggregateSamples(samples: Map<string, TransitionMetrics[]>): Record<string, TransitionMetrics> {
  const transitions: Record<string, TransitionMetrics> = {};
  for (const [key, metrics] of samples) {
    const first = metrics[0];
    if (first === undefined) continue;
    const ttfbs = metrics
      .map((metric) => metric.ttfbMs)
      .filter((value): value is number => value !== null);
    transitions[key] = {
      path: first.path,
      ttfbMs: ttfbs.length === 0 ? null : round1(median(ttfbs)),
      clickToDclMs: round1(median(metrics.map((metric) => metric.clickToDclMs))),
      clickToPaintMs: round1(median(metrics.map((metric) => metric.clickToPaintMs))),
      transferBytes: Math.round(median(metrics.map((metric) => metric.transferBytes))),
      requestCount: Math.round(median(metrics.map((metric) => metric.requestCount))),
    };
  }
  return transitions;
}

async function seedNotes(cookieHeader: string, prefix: string, noteIds: string[]): Promise<void> {
  for (let index = 0; index < noteCount; index += 1) {
    const created = await api(
      "/api/ideas/notes",
      cookieHeader,
      {
        method: "POST",
        body: JSON.stringify({ title: `${prefix} ${index}`, body: `本文 ${index} `.repeat(8) }),
      },
      expectId,
    );
    noteIds.push(created.id);
  }
}

async function seedTasks(cookieHeader: string, prefix: string, tasks: TaskSummary[]): Promise<void> {
  for (let index = 0; index < taskCount; index += 1) {
    const created = await api(
      "/api/tasks",
      cookieHeader,
      {
        method: "POST",
        body: JSON.stringify({ title: `${prefix} task ${index}`, description: "body ".repeat(20) }),
      },
      expectTaskSummary,
    );
    tasks.push(created);
  }
}

async function buildMeasurement(cookie: string, cookieHeader: string, seeded: Seeded, prefix: string): Promise<Measurement> {
  await seedNotes(cookieHeader, prefix, seeded.noteIds);
  await seedTasks(cookieHeader, prefix, seeded.tasks);
  const browser = await chromium.launch({ headless: true });
  let samples: Map<string, TransitionMetrics[]>;
  try {
    samples = await collectSamples(browser, cookie, prefix);
  } finally {
    await browser.close();
  }
  return {
    environment: {
      viewport: "390x844",
      network: `${networkProfile.name} (${networkProfile.latencyMs}ms RTT, 1.6Mbps down / 750kbps up)`,
      cpuSlowdown: cpuSlowdownRate,
      runs,
      notes: noteCount,
      tasks: taskCount,
    },
    transitions: aggregateSamples(samples),
    d1Queries: {
      "/ideas notes=1": await d1QueryCount(1),
      [`/ideas notes=${noteCount}`]: await d1QueryCount(noteCount),
    },
  };
}

async function cleanupNotes(cookieHeader: string, noteIds: string[]): Promise<void> {
  if (noteIds.length === 0) return;
  await api("/api/ideas/notes/bulk", cookieHeader, {
    method: "POST",
    body: JSON.stringify({ ids: noteIds, action: "delete" }),
  }, expectVoid);
  await api("/api/ideas/notes/bulk", cookieHeader, {
    method: "POST",
    body: JSON.stringify({ ids: noteIds, action: "purge" }),
  }, expectVoid);
}

async function cleanupTasks(cookieHeader: string, tasks: TaskSummary[]): Promise<void> {
  for (const task of tasks) {
    await api(`/api/tasks/${encodeURIComponent(task.id)}`, cookieHeader, {
      method: "DELETE",
      body: JSON.stringify({ version: task.version }),
    }, expectVoid);
  }
}

async function cleanupSeeded(cookieHeader: string, seeded: Seeded): Promise<void> {
  try {
    await cleanupNotes(cookieHeader, seeded.noteIds);
  } catch (error) {
    process.stderr.write(`failed to clean up notes: ${String(error)}\n`);
  }
  try {
    await cleanupTasks(cookieHeader, seeded.tasks);
  } catch (error) {
    process.stderr.write(`failed to clean up tasks: ${String(error)}\n`);
  }
}

function startDevServer(): { child: ChildProcess; stderr: () => string } {
  let stderrText = "";
  const child = spawn(process.execPath, ["run", "dev", "--host", "127.0.0.1", "--port", String(port)], {
    cwd: repoRoot,
    detached: true,
    env: {
      ...process.env,
      SESSION_SECRET: sessionSecret,
      GITHUB_CLIENT_ID: "perf-client-id",
      GITHUB_CLIENT_SECRET: "perf-client-secret",
      GITHUB_ALLOWED_LOGIN: "perf",
    },
    stdio: ["ignore", "ignore", "pipe"],
  });
  child.stderr?.on("data", (chunk: Buffer) => {
    stderrText += chunk.toString();
  });
  return { child, stderr: () => stderrText };
}

async function main(): Promise<void> {
  execFileSync(
    process.execPath,
    [
      "x",
      "wrangler",
      "d1",
      "migrations",
      "apply",
      "siftq",
      "--local",
      "-c",
      ".config/wrangler.jsonc",
      "--persist-to",
      ".wrangler/state",
    ],
    { cwd: repoRoot, stdio: "pipe" },
  );
  const server = startDevServer();
  const cookie = await createSession(sessionSecret, Date.now() + 60 * 60 * 1000);
  const cookieHeader = `${SESSION_COOKIE_NAME}=${cookie}`;
  const seeded: Seeded = { noteIds: [], tasks: [] };
  try {
    await waitForServer(server.child, server.stderr);
    const prefix = `perf-${Date.now()}`;
    const measurement = await buildMeasurement(cookie, cookieHeader, seeded, prefix);
    process.stdout.write(`${JSON.stringify(measurement, null, 2)}\n`);
  } finally {
    await cleanupSeeded(cookieHeader, seeded);
    stopServer(server.child);
  }
}

void main().catch((error: unknown) => {
  process.stderr.write(`${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  process.exitCode = 1;
});
