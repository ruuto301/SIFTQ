/** DS memo screen: single-pane markdown editor with autosave, Ctrl+S, and Escape revert. */
export const DS_SCRIPT = `(function () {
  var activeSaveMemo = null;

  function initDsMemo() {
    var root = document.getElementById("ds-root");
    if (!root || root.dataset.dsInitialized === "true") return;
    root.dataset.dsInitialized = "true";

    var editor = document.getElementById("ds-description-editor");
    var contentInput = document.getElementById("ds-memo-content");
    var status = document.getElementById("ds-memo-status");
    var saveButton = document.getElementById("ds-memo-save");
    var error = document.getElementById("ds-memo-error");
    if (!editor || !contentInput) return;

    var version = Number(root.getAttribute("data-ds-version") || "0");
    var lastSavedContent = contentInput.value;
    var autosaveTimer = null;
    var saving = false;
    var queuedSave = false;
    var inFlightContent = null;

    function currentContent() {
      if (!editor.closest("[hidden]") && typeof descriptionEditorValue === "function") {
        return descriptionEditorValue(editor);
      }
      return contentInput.value;
    }

    function setStatus(text, kind) {
      if (!status) return;
      status.textContent = text;
      status.className = kind === undefined ? "ds-memo__status" : "ds-memo__status ds-memo__status--" + kind;
    }

    function setError(text) {
      if (!error) return;
      error.textContent = text;
      error.hidden = text === "";
    }

    function isDirty() {
      return currentContent() !== lastSavedContent;
    }

    function cancelAutosave() {
      if (autosaveTimer === null) return;
      clearTimeout(autosaveTimer);
      autosaveTimer = null;
    }

    function scheduleAutosave() {
      cancelAutosave();
      autosaveTimer = setTimeout(function () {
        autosaveTimer = null;
        if (isDirty()) saveMemo();
      }, 600);
    }

    function saveMemo() {
      cancelAutosave();
      var content = currentContent();
      if (saving) {
        if (content !== inFlightContent) queuedSave = true;
        return;
      }
      if (content === lastSavedContent) return;
      var canQueue = true;
      setError("");
      saving = true;
      inFlightContent = content;
      setStatus("保存中…", "saving");
      fetch("/api/ds", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: content, version: version }),
      })
        .then(function (response) {
          if (response.status === 409) {
            canQueue = false;
            setStatus("保存できませんでした", "error");
            setError("他の更新と衝突しました。内容を確認してから再読み込みしてください。");
            return null;
          }
          if (!response.ok) {
            canQueue = false;
            setStatus("保存できませんでした", "error");
            setError("保存に失敗しました。もう一度お試しください。");
            return null;
          }
          return response.json();
        })
        .then(function (data) {
          if (data === null || data === undefined) return;
          if (typeof data.version === "number") {
            version = data.version;
            root.setAttribute("data-ds-version", String(version));
          }
          lastSavedContent = typeof data.content === "string" ? data.content : content;
          if (currentContent() === content) {
            contentInput.value = lastSavedContent;
          }
          setStatus(isDirty() ? "未保存の変更" : "保存しました", isDirty() ? "dirty" : "saved");
          setError("");
        })
        .catch(function () {
          canQueue = false;
          setStatus("保存できませんでした", "error");
          setError("保存に失敗しました。もう一度お試しください。");
        })
        .then(function () {
          saving = false;
          inFlightContent = null;
          var next = queuedSave;
          queuedSave = false;
          if (canQueue && next && isDirty()) saveMemo();
        });
    }

    function revertMemo() {
      cancelAutosave();
      queuedSave = false;
      editor.textContent = lastSavedContent;
      contentInput.value = lastSavedContent;
      if (typeof linkifyDescriptionEditor === "function") linkifyDescriptionEditor(editor);
      var preview = root.querySelector("[data-description-preview]");
      if (preview) preview.dataset.previewText = "";
      setStatus(isDirty() ? "未保存の変更" : "", isDirty() ? "dirty" : undefined);
      setError("");
    }

    activeSaveMemo = saveMemo;

    editor.addEventListener("input", function () {
      var value = currentContent();
      contentInput.value = value;
      if (value !== lastSavedContent) {
        setStatus("未保存の変更", "dirty");
      } else {
        setStatus("", undefined);
      }
      scheduleAutosave();
    });

    if (saveButton) {
      saveButton.addEventListener("click", saveMemo);
    }

    root.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && (event.target === editor || editor.contains(event.target))) {
        event.preventDefault();
        revertMemo();
      }
    });

    if (!editor.closest("[hidden]")) {
      editor.focus({ preventScroll: true });
    }
  }

  if (!document.documentElement.dataset.dsKeydownBound) {
    document.documentElement.dataset.dsKeydownBound = "true";
    document.addEventListener("keydown", function (event) {
      var key = typeof event.key === "string" ? event.key.toLowerCase() : "";
      if (key !== "s" || !(event.ctrlKey || event.metaKey)) return;
      if (!document.getElementById("ds-root") || typeof activeSaveMemo !== "function") return;
      event.preventDefault();
      activeSaveMemo();
    });
  }

  initDsMemo();
  document.addEventListener("DOMContentLoaded", initDsMemo);
  document.addEventListener("htmx:load", initDsMemo);
})();
`;
