/** DS memo screen: HackMD-style edit/split/preview textarea editor with autosave, Ctrl+S, Escape revert, and live preview. */
export const DS_SCRIPT = `(function () {
  var activeSaveMemo = null;

  function initDsMemo() {
    var root = document.getElementById("ds-root");
    if (!root || root.dataset.dsInitialized === "true") return;
    root.dataset.dsInitialized = "true";

    var editor = document.getElementById("ds-description-editor");
    var editPanel = document.getElementById("ds-description-panel-edit");
    var previewPanel = document.getElementById("ds-description-panel-preview");
    var status = document.getElementById("ds-memo-status");
    var saveButton = document.getElementById("ds-memo-save");
    var error = document.getElementById("ds-memo-error");
    var modeList = root.querySelector("[data-ds-modes]");
    if (!editor) return;

    var version = Number(root.getAttribute("data-ds-version") || "0");
    var lastSavedContent = editor.value;
    var autosaveTimer = null;
    var previewTimer = null;
    var lastPreviewText = null;
    var saving = false;
    var queuedSave = false;
    var inFlightContent = null;
    var narrowQuery = typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 59.999rem)") : null;
    var currentMode = "split";

    function isNarrow() {
      return narrowQuery ? narrowQuery.matches : window.innerWidth < 960;
    }

    function modeButtons() {
      if (!modeList) return [];
      return Array.prototype.slice.call(modeList.querySelectorAll("[data-ds-mode-tab]"));
    }

    function visibleModeButtons() {
      return modeButtons().filter(function (button) {
        return !(isNarrow() && button.getAttribute("data-ds-mode-tab") === "split");
      });
    }

    function currentContent() {
      return editor.value;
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

    function refreshPreview(text) {
      if (!previewPanel || currentMode === "edit") return;
      var value = typeof text === "string" ? text : currentContent();
      if (value === lastPreviewText) return;
      lastPreviewText = value;
      if (!value.trim()) {
        previewPanel.innerHTML = "";
        return;
      }
      fetch("/api/markdown/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ text: value }),
      })
        .then(function (response) {
          if (!response.ok) throw new Error("markdown preview failed: " + response.status);
          return response.json();
        })
        .then(function (result) {
          if (lastPreviewText !== value) return;
          previewPanel.innerHTML = result && typeof result.html === "string" ? result.html : "";
          if (typeof enhanceDescriptionImages === "function") enhanceDescriptionImages(previewPanel);
        })
        .catch(function () {
          if (lastPreviewText !== value) return;
          lastPreviewText = null;
          previewPanel.textContent = "プレビューを表示できませんでした。";
        });
    }

    function cancelPreview() {
      if (previewTimer === null) return;
      clearTimeout(previewTimer);
      previewTimer = null;
    }

    function schedulePreview() {
      if (currentMode !== "split") return;
      cancelPreview();
      previewTimer = setTimeout(function () {
        previewTimer = null;
        refreshPreview(currentContent());
      }, 180);
    }

    function applyMode(nextMode) {
      var resolved = nextMode === "split" && isNarrow() ? "edit" : nextMode;
      currentMode = resolved;
      root.setAttribute("data-ds-mode", resolved);
      modeButtons().forEach(function (button) {
        var selected = button.getAttribute("data-ds-mode-tab") === resolved;
        button.setAttribute("aria-selected", selected ? "true" : "false");
        button.setAttribute("tabindex", selected ? "0" : "-1");
      });
      if (editPanel) editPanel.hidden = resolved === "preview";
      if (previewPanel) previewPanel.hidden = resolved === "edit";
      if (resolved === "split" || resolved === "preview") {
        cancelPreview();
        refreshPreview(currentContent());
      }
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
      cancelPreview();
      queuedSave = false;
      editor.value = lastSavedContent;
      lastPreviewText = null;
      if (currentMode === "split" || currentMode === "preview") {
        refreshPreview(lastSavedContent);
      }
      setStatus(isDirty() ? "未保存の変更" : "", isDirty() ? "dirty" : undefined);
      setError("");
    }

    function insertMarkdownAtCursor(markdown) {
      var start = typeof editor.selectionStart === "number" ? editor.selectionStart : editor.value.length;
      var end = typeof editor.selectionEnd === "number" ? editor.selectionEnd : editor.value.length;
      editor.value = editor.value.slice(0, start) + markdown + editor.value.slice(end);
      var nextPos = start + markdown.length;
      editor.setSelectionRange(nextPos, nextPos);
      editor.focus({ preventScroll: true });
      editor.dispatchEvent(new Event("input", { bubbles: true }));
    }

    function handleImageFiles(files) {
      if (typeof uploadDescriptionImage !== "function") return;
      var unique = typeof descriptionUniqueImageFiles === "function" ? descriptionUniqueImageFiles(files) : files;
      unique.forEach(function (file) {
        uploadDescriptionImage(editor, file)
          .then(function (token) {
            insertMarkdownAtCursor("![image](" + token + ")");
          })
          .catch(function () {
            if (typeof reportImageUploadFailure === "function") reportImageUploadFailure();
          });
      });
    }

    activeSaveMemo = saveMemo;

    editor.addEventListener("input", function () {
      var value = currentContent();
      if (value !== lastSavedContent) {
        setStatus("未保存の変更", "dirty");
      } else {
        setStatus("", undefined);
      }
      scheduleAutosave();
      schedulePreview();
    });

    editor.addEventListener("paste", function (event) {
      if (typeof descriptionImageFiles !== "function") return;
      var imageFiles = descriptionImageFiles(event.clipboardData);
      if (imageFiles.length === 0) return;
      event.preventDefault();
      handleImageFiles(imageFiles);
    });

    editor.addEventListener("dragover", function (event) {
      if (typeof descriptionHasFileDrag !== "function" || !descriptionHasFileDrag(event.dataTransfer)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    });

    editor.addEventListener("drop", function (event) {
      if (typeof descriptionDroppedFiles !== "function" || typeof descriptionIsImageFile !== "function") return;
      var droppedFiles = descriptionDroppedFiles(event.dataTransfer);
      if (droppedFiles.length === 0) return;
      event.preventDefault();
      var imageFiles = droppedFiles.filter(descriptionIsImageFile);
      if (imageFiles.length === 0) {
        if (typeof reportImageUploadFailure === "function") reportImageUploadFailure();
        return;
      }
      handleImageFiles(imageFiles);
    });

    if (modeList) {
      modeList.addEventListener("click", function (event) {
        var button = event.target && event.target.closest ? event.target.closest("[data-ds-mode-tab]") : null;
        if (!button) return;
        applyMode(button.getAttribute("data-ds-mode-tab") || "edit");
      });

      modeList.addEventListener("keydown", function (event) {
        var button = event.target && event.target.closest ? event.target.closest("[data-ds-mode-tab]") : null;
        if (!button) return;
        var buttons = visibleModeButtons();
        var index = buttons.indexOf(button);
        if (index === -1) return;
        var next = null;
        if (event.key === "ArrowRight") next = buttons[(index + 1) % buttons.length];
        else if (event.key === "ArrowLeft") next = buttons[(index - 1 + buttons.length) % buttons.length];
        else if (event.key === "Home") next = buttons[0];
        else if (event.key === "End") next = buttons[buttons.length - 1];
        if (!next) return;
        event.preventDefault();
        next.focus();
        applyMode(next.getAttribute("data-ds-mode-tab") || "edit");
      });
    }

    if (narrowQuery && typeof narrowQuery.addEventListener === "function") {
      narrowQuery.addEventListener("change", function () {
        if (isNarrow() && currentMode === "split") applyMode("edit");
      });
    }

    if (saveButton) {
      saveButton.addEventListener("click", saveMemo);
    }

    root.addEventListener("keydown", function (event) {
      if (event.key === "Escape" && (event.target === editor || editor.contains(event.target))) {
        event.preventDefault();
        revertMemo();
      }
    });

    applyMode(isNarrow() ? "edit" : "split");
    if (!editPanel || !editPanel.hidden) {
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
