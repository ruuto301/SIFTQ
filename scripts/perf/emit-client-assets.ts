/**
 * Emits the served client assets for size-limit budgets.
 *
 * Usage:
 *   bun scripts/perf/emit-client-assets.ts
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLIENT_ASSETS } from "../../src/client/scripts";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));
const outputDir = path.join(repoRoot, "tmp", "size-limit");

function joinedBody(assets: readonly (typeof CLIENT_ASSETS)[number][]): string {
  return assets.map((asset) => asset.body).join("\n");
}

rmSync(outputDir, { recursive: true, force: true });
mkdirSync(outputDir, { recursive: true });

const styles = CLIENT_ASSETS.filter((asset) => asset.kind === "style");
const scripts = CLIENT_ASSETS.filter((asset) => asset.kind === "script");
const sharedScripts = scripts.filter((asset) => asset.path !== "/ds.js");
const dsScripts = scripts.filter((asset) => asset.path === "/ds.js");

const files: Record<string, string> = {
  "styles.css": joinedBody(styles),
  "client-shared.js": joinedBody(sharedScripts),
  "client-ds.js": joinedBody(dsScripts),
};

for (const [name, body] of Object.entries(files)) {
  writeFileSync(path.join(outputDir, name), body, "utf8");
  process.stdout.write(`${name}: ${Buffer.byteLength(body, "utf8")} bytes\n`);
}
