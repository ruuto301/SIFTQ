import { describe, expect, it } from "vite-plus/test";
import { DS_SCRIPT } from "../src/client/ds-scripts";
import { scriptDiagnostics } from "./helpers/client-script";

describe("DS script", () => {
  it("is valid JavaScript", () => {
    expect(scriptDiagnostics(DS_SCRIPT)).toEqual([]);
  });

  it("does not contain removed two-pane, layout, task list, or contenteditable code", () => {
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

  it("initializes cleanly on DOMContentLoaded and htmx:load with a double-init guard and focuses textarea", () => {
    expect(DS_SCRIPT).toContain("dataset.dsInitialized");
    expect(DS_SCRIPT).toContain('document.addEventListener("DOMContentLoaded", initDsMemo)');
    expect(DS_SCRIPT).toContain('document.addEventListener("htmx:load", initDsMemo)');
    expect(DS_SCRIPT).toContain("editor.focus({ preventScroll: true })");
  });

  it("tracks dirty state and autosaves to PUT /api/ds after 600ms", () => {
    expect(DS_SCRIPT).toContain('getElementById("ds-root")');
    expect(DS_SCRIPT).toContain('getAttribute("data-ds-version")');
    expect(DS_SCRIPT).toContain('getElementById("ds-description-editor")');
    expect(DS_SCRIPT).toContain('getElementById("ds-memo-status")');
    expect(DS_SCRIPT).toContain('getElementById("ds-memo-save")');
    expect(DS_SCRIPT).toContain('getElementById("ds-memo-error")');
    expect(DS_SCRIPT).toContain('fetch("/api/ds"');
    expect(DS_SCRIPT).toContain('method: "PUT"');
    expect(DS_SCRIPT).toContain("}, 600);");
    expect(DS_SCRIPT).toContain("未保存の変更");
    expect(DS_SCRIPT).toContain("保存中…");
    expect(DS_SCRIPT).toContain("保存しました");
  });
});

describe("DS memo error handling, shortcuts, modes, and live preview", () => {
  it("handles 409 conflicts and other save errors", () => {
    expect(DS_SCRIPT).toContain("response.status === 409");
    expect(DS_SCRIPT).toContain("他の更新と衝突しました");
    expect(DS_SCRIPT).toContain("保存に失敗しました");
  });

  it("saves on Ctrl/Cmd+S and Save button click, and reverts on Escape", () => {
    expect(DS_SCRIPT).toContain('key !== "s"');
    expect(DS_SCRIPT).toContain("event.ctrlKey || event.metaKey");
    expect(DS_SCRIPT).toContain("event.preventDefault()");
    expect(DS_SCRIPT).toContain('saveButton.addEventListener("click", saveMemo)');
    expect(DS_SCRIPT).toContain('event.key === "Escape"');
    expect(DS_SCRIPT).toContain("revertMemo()");
  });

  it("supports edit/split/preview modes, narrow-screen edit default, and debounced live preview", () => {
    expect(DS_SCRIPT).toContain('querySelector("[data-ds-modes]")');
    expect(DS_SCRIPT).toContain('applyMode(isNarrow() ? "edit" : "split")');
    expect(DS_SCRIPT).toContain('fetch("/api/markdown/preview"');
    expect(DS_SCRIPT).toContain("schedulePreview()");
    expect(DS_SCRIPT).toContain("uploadDescriptionImage");
  });
});
