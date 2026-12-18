import { fileURLToPath } from "node:url";
import { test as base } from "@playwright/test";

export const authStatePath = fileURLToPath(new URL("../../tmp/e2e/auth.json", import.meta.url));

export const e2eBaseUrl = `http://127.0.0.1:${process.env["E2E_PORT"] ?? "4173"}`;

export const test = base;

export { expect } from "@playwright/test";
