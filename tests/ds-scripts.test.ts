import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vite-plus/test";
import { DS_SCRIPT } from "../src/client/ds-scripts";
import { buildDsScriptFileContent } from "../scripts/build-ds-client";
import { scriptDiagnostics } from "./helpers/client-script";

const outputFile = path.resolve(import.meta.dirname, "../src/client/ds-scripts.ts");

describe("DS script bundle", () => {
  it("is valid JavaScript", () => {
    expect(scriptDiagnostics(DS_SCRIPT)).toEqual([]);
  });

  it("stays in sync with client/ds.ts", () => {
    const { content } = buildDsScriptFileContent();
    expect(readFileSync(outputFile, "utf8")).toBe(content);
  });

  it("does not contain removed two-pane, layout, task list, or contenteditable-only legacy code", () => {
    for (const removed of [
      "ds-layout:v1",
      "dsLayoutLimits",
      ".ds__resizer",
      "ds-new-task",
      "ds-group-collapsed",
      "/api/tasks",
      "/api/projects/reorder",
      "data-ds-back",
      "dsh-chat",
      "ds-browser",
      "ds-settings",
      "descriptionEditorValue",
      "linkifyDescriptionEditor",
    ]) {
      expect(DS_SCRIPT).not.toContain(removed);
    }
  });

  it("bundles CodeMirror 6, lifecycle hooks, autosave, and Japanese status labels", () => {
    expect(DS_SCRIPT).toContain("DOMContentLoaded");
    expect(DS_SCRIPT).toContain("htmx:load");
    expect(DS_SCRIPT).toContain("/api/ds");
    expect(DS_SCRIPT).toContain("/api/markdown/preview");
    expect(DS_SCRIPT).toContain("未保存の変更");
    expect(DS_SCRIPT).toContain("保存中…");
    expect(DS_SCRIPT).toContain("保存しました");
    expect(DS_SCRIPT).toContain("cm-md-h2");
    expect(DS_SCRIPT).toContain("cm-md-mark");
  });
});
