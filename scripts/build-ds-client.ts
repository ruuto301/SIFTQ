import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildSync } from "esbuild";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(scriptDir, "..");
const entryPoint = path.join(repoRoot, "client", "ds.ts");
const outputFile = path.join(repoRoot, "src", "client", "ds-scripts.ts");

export function buildDsScriptFileContent(): { bundleCode: string; content: string } {
  const result = buildSync({
    entryPoints: [entryPoint],
    bundle: true,
    platform: "browser",
    format: "iife",
    charset: "utf8",
    minify: true,
    write: false,
  });

  const output = result.outputFiles?.[0];
  if (!output) {
    throw new Error("No bundle output produced for client/ds.ts");
  }

  const bundleCode = output.text.trim();
  const content = `/** Generated from client/ds.ts via scripts/build-ds-client.ts. */\nexport const DS_SCRIPT = ${JSON.stringify(bundleCode)};\n`;
  return { bundleCode, content };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const checkOnly = process.argv.includes("--check");
  const { bundleCode, content } = buildDsScriptFileContent();
  const existing = (() => {
    try {
      return readFileSync(outputFile, "utf8");
    } catch {
      return "";
    }
  })();

  if (checkOnly) {
    if (existing !== content) {
      console.error(`${path.relative(repoRoot, outputFile)} is out of date. Run: bun run build:ds`);
      process.exit(1);
    }
    console.log(`${path.relative(repoRoot, outputFile)} is up to date.`);
    process.exit(0);
  }

  if (existing !== content) {
    writeFileSync(outputFile, content, "utf8");
  }

  console.log(`Built ${path.relative(repoRoot, outputFile)} (${Buffer.byteLength(bundleCode, "utf8")} bytes)`);
}
