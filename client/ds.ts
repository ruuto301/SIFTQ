import { Annotation, EditorState } from "@codemirror/state";
import { EditorView, highlightSpecialChars, keymap } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { markdown, markdownLanguage } from "@codemirror/lang-markdown";
import { HighlightStyle, syntaxHighlighting } from "@codemirror/language";
import { tags } from "@lezer/highlight";

type DsViewMode = "edit" | "split" | "preview";
type StatusKind = "dirty" | "saving" | "saved" | "error";

type ImageBridge = {
  upload: ((target: HTMLElement, file: File) => Promise<string>) | undefined;
  imageFiles: ((source: DataTransfer | null) => File[]) | undefined;
  uniqueImageFiles: ((files: File[]) => File[]) | undefined;
  hasFileDrag: ((transfer: DataTransfer | null) => boolean) | undefined;
  droppedFiles: ((transfer: DataTransfer | null) => File[]) | undefined;
  isImageFile: ((file: File) => boolean) | undefined;
  reportFailure: (() => void) | undefined;
  enhanceImages: ((panel: HTMLElement) => void) | undefined;
};

type DsElements = {
  root: HTMLElement;
  editorMount: HTMLElement;
  sourceTextarea: HTMLTextAreaElement;
  editPanel: HTMLElement | null;
  previewPanel: HTMLElement | null;
  previewMount: HTMLElement | null;
  status: HTMLElement | null;
  saveButton: HTMLElement | null;
  error: HTMLElement | null;
  modeList: Element | null;
  syncScrollButton: HTMLElement | null;
};

declare global {
  interface Window {
    uploadDescriptionImage?: (target: HTMLElement, file: File) => Promise<string>;
    descriptionImageFiles?: (source: DataTransfer | null) => File[];
    descriptionUniqueImageFiles?: (files: File[]) => File[];
    descriptionHasFileDrag?: (transfer: DataTransfer | null) => boolean;
    descriptionDroppedFiles?: (transfer: DataTransfer | null) => File[];
    descriptionIsImageFile?: (file: File) => boolean;
    reportImageUploadFailure?: () => void;
    enhanceDescriptionImages?: (panel: HTMLElement) => void;
  }
}

const revertAnnotation = Annotation.define<boolean>();

const mdHighlight = HighlightStyle.define([
  { tag: tags.heading1, class: "cm-md-h1" },
  { tag: tags.heading2, class: "cm-md-h2" },
  { tag: tags.heading3, class: "cm-md-h3" },
  { tag: tags.processingInstruction, class: "cm-md-mark" },
  { tag: tags.meta, class: "cm-md-mark" },
  { tag: tags.strong, class: "cm-md-bold" },
  { tag: tags.emphasis, class: "cm-md-italic" },
  { tag: tags.strikethrough, class: "cm-md-strike" },
  { tag: tags.url, class: "cm-md-link" },
  { tag: tags.link, class: "cm-md-link" },
  { tag: tags.monospace, class: "cm-md-code" },
]);

let activeSaveMemo: (() => void) | null = null;
let activeCleanup: (() => void) | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isDsViewMode(value: string | null): value is DsViewMode {
  return value === "edit" || value === "split" || value === "preview";
}

function getImageBridge(): ImageBridge {
  return {
    upload: typeof window.uploadDescriptionImage === "function" ? window.uploadDescriptionImage : undefined,
    imageFiles: typeof window.descriptionImageFiles === "function" ? window.descriptionImageFiles : undefined,
    uniqueImageFiles:
      typeof window.descriptionUniqueImageFiles === "function" ? window.descriptionUniqueImageFiles : undefined,
    hasFileDrag: typeof window.descriptionHasFileDrag === "function" ? window.descriptionHasFileDrag : undefined,
    droppedFiles: typeof window.descriptionDroppedFiles === "function" ? window.descriptionDroppedFiles : undefined,
    isImageFile: typeof window.descriptionIsImageFile === "function" ? window.descriptionIsImageFile : undefined,
    reportFailure:
      typeof window.reportImageUploadFailure === "function" ? window.reportImageUploadFailure : undefined,
    enhanceImages:
      typeof window.enhanceDescriptionImages === "function" ? window.enhanceDescriptionImages : undefined,
  };
}

function collectDsElements(): DsElements | null {
  const root = document.getElementById("ds-root");
  if (!root || root.dataset["dsInitialized"] === "true") return null;

  const editorMount = document.getElementById("ds-editor-mount");
  const sourceTextarea = document.getElementById("ds-description-editor");
  if (!editorMount || !(sourceTextarea instanceof HTMLTextAreaElement)) return null;

  return {
    root,
    editorMount,
    sourceTextarea,
    editPanel: document.getElementById("ds-description-panel-edit"),
    previewPanel: document.getElementById("ds-description-panel-preview"),
    previewMount: document.getElementById("ds-preview-mount"),
    status: document.getElementById("ds-memo-status"),
    saveButton: document.getElementById("ds-memo-save"),
    error: document.getElementById("ds-memo-error"),
    modeList: root.querySelector("[data-ds-modes]"),
    syncScrollButton: document.getElementById("ds-sync-scroll-btn"),
  };
}

async function fetchPreviewHtml(text: string, signal: AbortSignal): Promise<string> {
  const response = await fetch("/api/markdown/preview", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
    signal,
  });
  if (!response.ok) throw new Error(`markdown preview failed: ${response.status}`);
  const payload: unknown = await response.json();
  return isRecord(payload) && typeof payload["html"] === "string" ? payload["html"] : "";
}

function createPreviewController(previewMount: HTMLElement | null) {
  let timer: number | null = null;
  let lastPreviewText: string | null = null;
  let abortController: AbortController | null = null;

  function cancel(): void {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
    abortController?.abort();
    abortController = null;
  }

  async function refresh(value: string, activeMode: DsViewMode): Promise<void> {
    if (!previewMount || activeMode === "edit" || value === lastPreviewText) return;
    lastPreviewText = value;
    if (!value.trim()) {
      previewMount.innerHTML = "";
      return;
    }

    abortController?.abort();
    const controller = new AbortController();
    abortController = controller;

    try {
      const html = await fetchPreviewHtml(value, controller.signal);
      if (controller.signal.aborted || lastPreviewText !== value) return;
      previewMount.innerHTML = html;
      getImageBridge().enhanceImages?.(previewMount);
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") return;
      if (lastPreviewText !== value) return;
      lastPreviewText = null;
      previewMount.textContent = "プレビューを表示できませんでした。";
    }
  }

  function schedule(getValue: () => string, getMode: () => DsViewMode): void {
    if (getMode() !== "split") return;
    if (timer !== null) window.clearTimeout(timer);
    timer = window.setTimeout(() => {
      timer = null;
      void refresh(getValue(), getMode());
    }, 180);
  }

  return {
    cancel,
    resetCache: () => {
      lastPreviewText = null;
    },
    refresh,
    schedule,
  };
}

type PutMemoResult =
  | { ok: true; version?: number; content?: string }
  | { ok: false; conflict: boolean };

async function putDsMemo(content: string, version: number): Promise<PutMemoResult> {
  const response = await fetch("/api/ds", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, version }),
  });
  if (response.status === 409) return { ok: false, conflict: true };
  if (!response.ok) return { ok: false, conflict: false };
  const data: unknown = await response.json();
  const nextVersion = isRecord(data) && typeof data["version"] === "number" ? data["version"] : undefined;
  const nextContent = isRecord(data) && typeof data["content"] === "string" ? data["content"] : undefined;
  return {
    ok: true,
    ...(nextVersion === undefined ? {} : { version: nextVersion }),
    ...(nextContent === undefined ? {} : { content: nextContent }),
  };
}

function createStatusReporter(els: DsElements) {
  return {
    setStatus(text: string, kind?: StatusKind): void {
      if (!els.status) return;
      els.status.textContent = text;
      els.status.className = kind === undefined ? "ds-memo__status" : `ds-memo__status ds-memo__status--${kind}`;
    },
    setError(text: string): void {
      if (!els.error) return;
      els.error.textContent = text;
      els.error.hidden = text === "";
    },
  };
}

function reportSaveFailure(
  reporter: ReturnType<typeof createStatusReporter>,
  conflict: boolean,
): void {
  reporter.setStatus("保存できませんでした", "error");
  reporter.setError(
    conflict
      ? "他の更新と衝突しました。内容を確認してから再読み込みしてください。"
      : "保存に失敗しました。もう一度お試しください。",
  );
}

type SaveState = {
  version: number;
  lastSavedContent: string;
  autosaveTimer: number | null;
  saving: boolean;
  queuedSave: boolean;
  inFlightContent: string | null;
};

async function executeMemoSave(
  els: DsElements,
  reporter: ReturnType<typeof createStatusReporter>,
  state: SaveState,
  content: string,
  isDirty: () => boolean,
): Promise<boolean> {
  try {
    const result = await putDsMemo(content, state.version);
    if (!result.ok) {
      reportSaveFailure(reporter, result.conflict);
      return false;
    }
    if (result.version !== undefined) {
      state.version = result.version;
      els.root.setAttribute("data-ds-version", String(state.version));
    }
    state.lastSavedContent = result.content ?? content;
    reporter.setStatus(isDirty() ? "未保存の変更" : "保存しました", isDirty() ? "dirty" : "saved");
    return true;
  } catch {
    reportSaveFailure(reporter, false);
    return false;
  }
}

function createMemoSaver(els: DsElements, getDoc: () => string) {
  const state: SaveState = {
    version: Number(els.root.getAttribute("data-ds-version") || "0"),
    lastSavedContent: els.sourceTextarea.value,
    autosaveTimer: null,
    saving: false,
    queuedSave: false,
    inFlightContent: null,
  };
  const reporter = createStatusReporter(els);
  const isDirty = (): boolean => getDoc() !== state.lastSavedContent;
  const cancelAutosave = (): void => {
    if (state.autosaveTimer === null) return;
    window.clearTimeout(state.autosaveTimer);
    state.autosaveTimer = null;
  };

  async function save(): Promise<void> {
    cancelAutosave();
    const content = getDoc();
    if (state.saving) {
      if (content !== state.inFlightContent) state.queuedSave = true;
      return;
    }
    if (content === state.lastSavedContent) return;

    reporter.setError("");
    state.saving = true;
    state.inFlightContent = content;
    reporter.setStatus("保存中…", "saving");
    const canQueue = await executeMemoSave(els, reporter, state, content, isDirty);
    state.saving = false;
    state.inFlightContent = null;
    const next = state.queuedSave;
    state.queuedSave = false;
    if (canQueue && next && isDirty()) void save();
  }

  return {
    getLastSavedContent: () => state.lastSavedContent,
    setStatus: (text: string, kind?: StatusKind) => reporter.setStatus(text, kind),
    setError: (text: string) => reporter.setError(text),
    isDirty,
    cancelAutosave,
    clearQueue: () => {
      state.queuedSave = false;
    },
    save,
    scheduleAutosave: () => {
      cancelAutosave();
      state.autosaveTimer = window.setTimeout(() => {
        state.autosaveTimer = null;
        if (isDirty()) void save();
      }, 600);
    },
  };
}

function createImageEventHandlers(
  els: DsElements,
  onInsertMarkdown: (markdownText: string) => void,
) {
  function handleImageFiles(files: File[]): void {
    const bridge = getImageBridge();
    if (!bridge.upload) return;
    const upload = bridge.upload;
    const unique = bridge.uniqueImageFiles ? bridge.uniqueImageFiles(files) : files;
    const target = els.editPanel ?? els.editorMount;
    unique.forEach((file) => {
      upload(target, file)
        .then((token) => onInsertMarkdown(`![image](${token})`))
        .catch(() => bridge.reportFailure?.());
    });
  }

  return EditorView.domEventHandlers({
    paste(event) {
      const bridge = getImageBridge();
      const imageFiles = bridge.imageFiles?.(event.clipboardData) ?? [];
      if (imageFiles.length === 0) return false;
      event.preventDefault();
      handleImageFiles(imageFiles);
      return true;
    },
    dragover(event) {
      if (!getImageBridge().hasFileDrag?.(event.dataTransfer)) return false;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      return true;
    },
    drop(event) {
      const bridge = getImageBridge();
      if (!bridge.droppedFiles || !bridge.isImageFile) return false;
      const droppedFiles = bridge.droppedFiles(event.dataTransfer);
      if (droppedFiles.length === 0) return false;
      event.preventDefault();
      const imageFiles = droppedFiles.filter(bridge.isImageFile);
      if (imageFiles.length === 0) {
        bridge.reportFailure?.();
        return true;
      }
      handleImageFiles(imageFiles);
      return true;
    },
  });
}

function createDsEditor(
  els: DsElements,
  onDocChanged: (value: string) => void,
): EditorView {
  const imageHandlers = createImageEventHandlers(els, (markdownText) => {
    const { from, to } = editorView.state.selection.main;
    editorView.dispatch({
      changes: { from, to, insert: markdownText },
      selection: { anchor: from + markdownText.length },
    });
    editorView.focus();
  });

  const editorView = new EditorView({
    state: EditorState.create({
      doc: els.sourceTextarea.value,
      extensions: [
        history(),
        highlightSpecialChars(),
        markdown({ base: markdownLanguage, addKeymap: false }),
        syntaxHighlighting(mdHighlight),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ "aria-label": "Description" }),
        keymap.of([indentWithTab, ...defaultKeymap, ...historyKeymap]),
        imageHandlers,
        EditorView.updateListener.of((update) => {
          if (!update.docChanged) return;
          const value = update.state.doc.toString();
          els.sourceTextarea.value = value;
          if (update.transactions.some((tr) => tr.annotation(revertAnnotation))) return;
          onDocChanged(value);
        }),
      ],
    }),
    parent: els.editorMount,
  });

  return editorView;
}

function bindScrollSync(els: DsElements): void {
  let syncEnabled = true;
  let syncing = false;

  if (els.syncScrollButton) {
    const syncBtn = els.syncScrollButton;
    syncBtn.addEventListener("click", () => {
      syncEnabled = !syncEnabled;
      syncBtn.classList.toggle("is-active", syncEnabled);
      syncBtn.setAttribute("aria-pressed", syncEnabled ? "true" : "false");
    });
  }

  function syncScroll(src: HTMLElement, dst: HTMLElement): void {
    if (!syncEnabled || syncing) return;
    const maxSrc = src.scrollHeight - src.clientHeight;
    const maxDst = dst.scrollHeight - dst.clientHeight;
    if (maxSrc <= 0 || maxDst <= 0) return;
    syncing = true;
    dst.scrollTop = (src.scrollTop / maxSrc) * maxDst;
    window.requestAnimationFrame(() => {
      syncing = false;
    });
  }

  if (els.editPanel && els.previewPanel) {
    const editEl = els.editPanel;
    const previewEl = els.previewPanel;
    editEl.addEventListener("scroll", () => syncScroll(editEl, previewEl));
    previewEl.addEventListener("scroll", () => syncScroll(previewEl, editEl));
  }
}

function nextTabButton(buttons: HTMLElement[], index: number, key: string): HTMLElement | undefined {
  if (key === "ArrowRight" || key === "ArrowDown") return buttons[(index + 1) % buttons.length];
  if (key === "ArrowLeft" || key === "ArrowUp") return buttons[(index - 1 + buttons.length) % buttons.length];
  if (key === "Home") return buttons[0];
  if (key === "End") return buttons[buttons.length - 1];
  return undefined;
}

function bindModeControls(
  els: DsElements,
  view: EditorView,
  preview: ReturnType<typeof createPreviewController>,
) {
  let currentMode: DsViewMode = "split";
  const narrowQuery =
    typeof window.matchMedia === "function" ? window.matchMedia("(max-width: 900px)") : null;

  const isNarrow = (): boolean => (narrowQuery ? narrowQuery.matches : window.innerWidth <= 900);
  const modeButtons = (): HTMLElement[] =>
    els.modeList ? Array.from(els.modeList.querySelectorAll<HTMLElement>("[data-ds-mode-tab]")) : [];

  function applyMode(nextMode: DsViewMode, options: { focusEditor?: boolean } = {}): void {
    const resolved: DsViewMode = nextMode === "split" && isNarrow() ? "edit" : nextMode;
    currentMode = resolved;
    els.root.setAttribute("data-ds-mode", resolved);
    modeButtons().forEach((button) => {
      const selected = button.getAttribute("data-ds-mode-tab") === resolved;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-selected", selected ? "true" : "false");
      button.setAttribute("tabindex", selected ? "0" : "-1");
    });
    if (els.editPanel) els.editPanel.hidden = resolved === "preview";
    if (els.previewPanel) els.previewPanel.hidden = resolved === "edit";
    if (resolved === "split" || resolved === "preview") {
      preview.cancel();
      void preview.refresh(view.state.doc.toString(), currentMode);
    }
    if (options.focusEditor && resolved !== "preview") view.focus();
  }

  els.modeList?.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-ds-mode-tab]") : null;
    const mode = button?.getAttribute("data-ds-mode-tab") ?? null;
    if (isDsViewMode(mode)) applyMode(mode, { focusEditor: true });
  });

  els.modeList?.addEventListener("keydown", (event) => {
    if (!(event instanceof KeyboardEvent)) return;
    const button =
      event.target instanceof HTMLElement ? event.target.closest<HTMLElement>("[data-ds-mode-tab]") : null;
    if (!button) return;
    const visible = modeButtons().filter(
      (item) => !(isNarrow() && item.getAttribute("data-ds-mode-tab") === "split"),
    );
    const next = nextTabButton(visible, visible.indexOf(button), event.key);
    if (!next) return;
    event.preventDefault();
    next.focus();
    const mode = next.getAttribute("data-ds-mode-tab");
    if (isDsViewMode(mode)) applyMode(mode, { focusEditor: false });
  });

  const onNarrowChange = (): void => {
    if (isNarrow() && currentMode === "split") applyMode("edit", { focusEditor: false });
  };
  narrowQuery?.addEventListener("change", onNarrowChange);

  return {
    getMode: () => currentMode,
    isNarrow,
    applyMode,
    cleanup: () => narrowQuery?.removeEventListener("change", onNarrowChange),
  };
}

function initDsMemo(): void {
  const els = collectDsElements();
  if (!els) return;

  activeCleanup?.();
  els.root.dataset["dsInitialized"] = "true";

  const preview = createPreviewController(els.previewMount);
  let onDocChanged = (_value: string): void => {};

  const view = createDsEditor(els, (value) => onDocChanged(value));
  const saver = createMemoSaver(els, () => view.state.doc.toString());
  const modes = bindModeControls(els, view, preview);
  onDocChanged = (value: string): void => {
    const dirty = value !== saver.getLastSavedContent();
    saver.setStatus(dirty ? "未保存の変更" : "", dirty ? "dirty" : undefined);
    saver.scheduleAutosave();
    preview.schedule(() => view.state.doc.toString(), modes.getMode);
  };
  bindScrollSync(els);

  activeSaveMemo = () => {
    void saver.save();
  };

  els.editPanel?.addEventListener("mousedown", (event) => {
    if (event.target === els.editPanel || event.target === els.editorMount) {
      event.preventDefault();
      view.focus();
    }
  });

  els.saveButton?.addEventListener("click", () => {
    void saver.save();
  });

  els.root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    if (!(event.target instanceof Node) || !els.editPanel?.contains(event.target)) return;
    event.preventDefault();
    saver.cancelAutosave();
    preview.cancel();
    saver.clearQueue();
    const baseline = saver.getLastSavedContent();
    if (view.state.doc.toString() !== baseline) {
      view.dispatch({
        changes: { from: 0, to: view.state.doc.length, insert: baseline },
        selection: { anchor: baseline.length },
        annotations: revertAnnotation.of(true),
      });
    }
    els.sourceTextarea.value = baseline;
    preview.resetCache();
    void preview.refresh(baseline, modes.getMode());
    saver.setStatus("", undefined);
    saver.setError("");
  });

  activeCleanup = () => {
    saver.cancelAutosave();
    preview.cancel();
    modes.cleanup();
    view.destroy();
    activeSaveMemo = null;
  };

  modes.applyMode(modes.isNarrow() ? "edit" : "split", { focusEditor: true });
}

if (document.documentElement.dataset["dsKeydownBound"] !== "true") {
  document.documentElement.dataset["dsKeydownBound"] = "true";
  document.addEventListener("keydown", (event) => {
    const key = typeof event.key === "string" ? event.key.toLowerCase() : "";
    if (key !== "s" || !(event.ctrlKey || event.metaKey)) return;
    if (!document.getElementById("ds-root") || typeof activeSaveMemo !== "function") return;
    event.preventDefault();
    activeSaveMemo();
  });
}

initDsMemo();
document.addEventListener("DOMContentLoaded", initDsMemo);
document.addEventListener("htmx:load", initDsMemo);
