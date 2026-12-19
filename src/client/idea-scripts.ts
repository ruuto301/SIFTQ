export const IDEA_SCRIPT = `
function ideaApi(path, init) {
  var options = Object.assign({ headers: { "content-type": "application/json" } }, init || {});
  return fetch(path, options).then(function (response) {
    if (!response.ok) throw new Error("Ideas request failed: " + response.status);
    return response.status === 204 ? null : response.json();
  });
}
function ideaPage() { return document.querySelector("[data-idea-page]"); }
function ideaCardId(card) { return card.getAttribute("data-idea-id"); }
function ideaCards() { return Array.prototype.slice.call(document.querySelectorAll("[data-idea-page] .idea-card[data-idea-id]")); }
function ideaConfirm(message, run) {
  if (typeof window.__siftqConfirm === "function") { window.__siftqConfirm(message, run); return; }
  if (window.confirm(message)) run();
}
function ideaReload() { window.location.reload(); }
function ideaRun(path, init) { ideaApi(path, init).then(ideaReload).catch(function () {}); }
function ideaComposerColor(composer) { return composer.getAttribute("data-idea-color") || "default"; }
function ideaComposerPinned(composer) { return composer.getAttribute("data-idea-pinned") === "true"; }
function setIdeaComposerPinned(composer, pinned) {
  composer.setAttribute("data-idea-pinned", pinned ? "true" : "false");
  var button = composer.querySelector("[data-idea-composer-pin]");
  if (button) {
    button.setAttribute("aria-pressed", pinned ? "true" : "false");
    button.setAttribute("aria-label", pinned ? "ピンを外す" : "ピンする");
  }
}
function closeIdeaComposerPalette(composer) {
  var menu = composer.querySelector("[data-idea-composer-palette-menu]");
  if (menu) menu.hidden = true;
  var button = composer.querySelector("[data-idea-composer-palette]");
  if (button) button.setAttribute("aria-expanded", "false");
}
function ideaGrowComposer(composer) {
  var field = composer.querySelector("[data-idea-composer-body]");
  if (!field) return;
  // Auto-grow momentarily collapses the field: keep the page and field scroll anchored.
  var savedFieldTop = field.scrollTop;
  var savedWindowY = window.scrollY;
  ideaAutoGrow(field, IDEA_COMPOSER_MAX_ROWS);
  if (field.scrollTop !== savedFieldTop) field.scrollTop = savedFieldTop;
  if (window.scrollY !== savedWindowY) window.scrollTo(0, savedWindowY);
}
function setIdeaComposerOpen(composer, open) {
  composer.classList.toggle("idea-composer--open", open);
  composer.setAttribute("data-idea-composer-open", open ? "true" : "false");
  var trigger = composer.querySelector("[data-idea-composer-trigger]");
  if (trigger) trigger.setAttribute("aria-expanded", open ? "true" : "false");
  var editor = composer.querySelector("[data-idea-composer-editor]");
  if (editor) editor.hidden = !open;
  if (!open) return;
  var title = composer.querySelector("[data-idea-composer-title]");
  if (title) title.focus();
}
function selectIdeaComposerColor(composer, color) {
  composer.setAttribute("data-idea-color", color);
  composer.querySelectorAll("[data-idea-composer-color]").forEach(function (button) {
    var active = button.getAttribute("data-idea-composer-color") === color;
    button.setAttribute("aria-pressed", active ? "true" : "false");
  });
}
function resetIdeaComposer(composer) {
  if (composer.__mkTimer) { clearTimeout(composer.__mkTimer); composer.__mkTimer = null; }
  var title = composer.querySelector("[data-idea-composer-title]");
  var body = composer.querySelector("[data-idea-composer-body]");
  var editor = composer.querySelector("[data-description-editor]");
  if (title) title.value = "";
  if (body) body.value = "";
  if (editor) {
    editor.innerHTML = "";
    if (typeof syncDescriptionEditor === "function") syncDescriptionEditor(editor);
  }
  selectIdeaComposerColor(composer, "default");
  setIdeaComposerPinned(composer, false);
  closeIdeaComposerPalette(composer);
  var more = composer.querySelector("[data-idea-composer-more]");
  if (more) more.removeAttribute("open");
  ideaComposerImages(composer).forEach(function (item) { if (item.url) URL.revokeObjectURL(item.url); });
  composer.__mkAttachments = [];
  composer.__mkAttachmentRemoves = [];
  composer.__mkInline = [];
  composer.__mkNoteId = "";
  composer.__mkSavedNote = null;
  composer.__mkPreviewUrl = "";
  composer.__mkClosing = false;
  composer.__mkSaveError = false;
  ideaRenderComposerImages(composer);
  ideaGrowComposer(composer);
  var retry = composer.querySelector("[data-idea-composer-retry]");
  if (retry) retry.hidden = true;
  ideaShowComposerError(composer, "");
}
function ideaComposerImages(composer) {
  if (!composer.__mkAttachments) composer.__mkAttachments = [];
  return composer.__mkAttachments;
}
function ideaShowComposerError(composer, message) {
  var error = composer.querySelector("[data-idea-composer-error]");
  if (!error) { if (message) window.alert(message); return; }
  error.textContent = message || "";
  error.hidden = (message || "") === "";
}
function ideaComposerImageNode(item) {
  var node = document.createElement("li");
  node.className = "idea-composer__image";
  node.setAttribute("data-idea-composer-image", item.key);
  node.setAttribute("data-idea-attachment-name", item.name);
  if (item.url) {
    var thumb = document.createElement("img");
    thumb.className = "idea-composer__image-thumb";
    thumb.src = item.url;
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.decoding = "async";
    node.appendChild(thumb);
  } else {
    var icon = document.createElement("span");
    icon.className = "idea-composer__image-icon";
    icon.textContent = "📄";
    icon.setAttribute("aria-hidden", "true");
    node.appendChild(icon);
  }
  var name = document.createElement("span");
  name.className = "idea-composer__image-name";
  name.textContent = item.name;
  node.appendChild(name);
  var size = document.createElement("span");
  size.className = "idea-composer__image-size";
  size.textContent = ideaFormatBytes(item.file.size);
  node.appendChild(size);
  if (item.error) {
    var failed = document.createElement("span");
    failed.className = "idea-composer__image-error";
    failed.textContent = item.error;
    node.appendChild(failed);
  }
  var remove = document.createElement("button");
  remove.type = "button";
  remove.className = "idea-composer__image-remove";
  remove.setAttribute("data-idea-composer-image-remove", item.key);
  remove.setAttribute("aria-label", "添付を外す");
  remove.textContent = "×";
  node.appendChild(remove);
  return node;
}
function ideaRenderComposerImages(composer) {
  var wrap = composer.querySelector("[data-idea-composer-images]");
  var list = composer.querySelector("[data-idea-composer-image-list]");
  if (!wrap || !list) return;
  var images = ideaComposerImages(composer);
  list.textContent = "";
  images.forEach(function (item) { list.appendChild(ideaComposerImageNode(item)); });
  wrap.hidden = images.length === 0;
}
var IDEA_ATTACHMENT_TYPES = ["image/png", "image/webp", "image/jpeg", "image/gif", "application/pdf", "text/plain", "text/markdown", "text/csv", "application/json", "application/zip", "text/html", "image/svg+xml"];
var IDEA_ATTACHMENT_EXTENSIONS = { ".png": "image/png", ".webp": "image/webp", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".pdf": "application/pdf", ".txt": "text/plain", ".md": "text/markdown", ".csv": "text/csv", ".json": "application/json", ".zip": "application/zip", ".html": "text/html", ".htm": "text/html", ".svg": "image/svg+xml" };
var IDEA_ATTACHMENT_IMAGE_MAX = 5242880;
var IDEA_ATTACHMENT_FILE_MAX = 26214400;
var IDEA_ATTACHMENT_MAX_COUNT = 10;
function ideaImageType(file) {
  var type = file && file.type ? String(file.type).toLowerCase() : "";
  if (IDEA_ATTACHMENT_TYPES.indexOf(type) !== -1) return type;
  var name = file && file.name ? String(file.name).toLowerCase() : "";
  var dot = name.lastIndexOf(".");
  return dot < 0 ? "" : (IDEA_ATTACHMENT_EXTENSIONS[name.slice(dot)] || "");
}
/** canvas で縮小できるラスタ画像だけを圧縮対象にする。GIF と SVG はそのまま送る。 */
function ideaIsImageFile(file) {
  var type = ideaImageType(file);
  return type === "image/png" || type === "image/webp" || type === "image/jpeg";
}
function ideaAttachmentKindOf(file) { return ideaImageType(file).indexOf("image/") === 0 ? "image" : "file"; }
function ideaAttachmentLimit(file) { return ideaAttachmentKindOf(file) === "image" ? IDEA_ATTACHMENT_IMAGE_MAX : IDEA_ATTACHMENT_FILE_MAX; }
function ideaFormatBytes(bytes) {
  if (bytes >= 1048576) return (bytes / 1048576).toFixed(1) + " MB";
  if (bytes >= 1024) return Math.round(bytes / 1024) + " KB";
  return bytes + " B";
}
function ideaTooLargeMessage(file) {
  var kind = ideaAttachmentKindOf(file);
  return (kind === "image" ? "画像は 5MB" : "ファイルは 25MB") + "までです（" + ideaFormatBytes(file.size) + "）。";
}
/** items と files は同じ画像でも別オブジェクトになることがある。指紋で 1 件に統合する。 */
function ideaFileFingerprint(file) {
  if (!file) return "";
  return [file.name || "", file.size || 0, file.type || "", file.lastModified || 0].join(":");
}
function ideaDroppedFiles(source) {
  if (!source) return [];
  var files = [];
  var seen = [];
  var add = function (file) {
    if (!file) return;
    var key = ideaFileFingerprint(file);
    if (seen.indexOf(key) !== -1) return;
    seen.push(key);
    files.push(file);
  };
  var items = source.items ? Array.prototype.slice.call(source.items) : [];
  items.forEach(function (item) {
    if (!item || item.kind !== "file" || typeof item.getAsFile !== "function") return;
    add(item.getAsFile());
  });
  var direct = source.files ? Array.prototype.slice.call(source.files) : [];
  direct.forEach(add);
  return files;
}
function ideaHasFileDrag(source) {
  if (!source) return false;
  if (source.types && Array.prototype.indexOf.call(source.types, "Files") !== -1) return true;
  return ideaDroppedFiles(source).length > 0;
}
function ideaEncodeImage(canvas, qualities) {
  var quality = qualities[0];
  return new Promise(function (resolve, reject) {
    canvas.toBlob(function (blob) {
      if (!blob) { reject(new Error("画像を変換できませんでした。")); return; }
      if (blob.size <= 1048576 || qualities.length <= 1) { resolve(blob); return; }
      ideaEncodeImage(canvas, qualities.slice(1)).then(resolve, reject);
    }, "image/webp", quality);
  });
}
function ideaPrepareImage(file) {
  return new Promise(function (resolve, reject) {
    if (!ideaIsImageFile(file)) { reject(new Error("対応していない画像形式です。")); return; }
    var url = URL.createObjectURL(file);
    var image = new Image();
    image.onload = function () {
      var longest = Math.max(image.naturalWidth, image.naturalHeight) || 1;
      var scale = Math.min(1, 1600 / longest);
      var width = Math.max(1, Math.round(image.naturalWidth * scale));
      var height = Math.max(1, Math.round(image.naturalHeight * scale));
      var canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      var context = canvas.getContext("2d");
      context.drawImage(image, 0, 0, width, height);
      URL.revokeObjectURL(url);
      ideaEncodeImage(canvas, [0.8, 0.6, 0.4, 0.25]).then(resolve, reject);
    };
    image.onerror = function () { URL.revokeObjectURL(url); reject(new Error("画像を読み込めませんでした。")); };
    image.src = url;
  });
}
function ideaUploadErrorMessage(body) {
  var code = body && body.code ? body.code : "";
  if (code === "ATTACHMENT_TOO_LARGE") return "ファイルが大きすぎます。";
  if (code === "UNSUPPORTED_ATTACHMENT") return "この形式は添付できません。";
  if (code === "ATTACHMENT_LIMIT_EXCEEDED") return "添付は10件までです。";
  if (code === "ATTACHMENT_TOTAL_EXCEEDED") return "添付の合計は50MBまでです。";
  if (code === "ATTACHMENTS_UNAVAILABLE") return "添付ストレージが未設定です。";
  if (code === "NOT_FOUND") return "メモが見つかりません。";
  return "添付できませんでした。";
}
/** 画像は WebP へ縮小し、それ以外はそのまま送る。 */
function ideaPrepareAttachment(file) {
  return new Promise(function (resolve, reject) {
    var type = ideaImageType(file);
    if (type === "") { reject(new Error("この形式は添付できません（" + (file.type || "不明") + "）。")); return; }
    if (file.size > ideaAttachmentLimit(file)) { reject(new Error(ideaTooLargeMessage(file))); return; }
    if (!ideaIsImageFile(file)) { resolve({ blob: file, name: file.name || "attachment", type: type }); return; }
    ideaPrepareImage(file).then(function (blob) {
      if (blob.size > IDEA_ATTACHMENT_IMAGE_MAX) { reject(new Error("画像を縮小できませんでした。")); return; }
      var dot = (file.name || "").lastIndexOf(".");
      var base = dot > 0 ? file.name.slice(0, dot) : (file.name || "image");
      resolve({ blob: blob, name: base + ".webp", type: "image/webp" });
    }, reject);
  });
}
/** XHR はアップロード進捗を出せるので、fetch ではなくこちらを使う。 */
function ideaUploadAttachment(noteId, item, onProgress) {
  return new Promise(function (resolve, reject) {
    var form = new FormData();
    form.append("file", item.blob, item.name);
    var request = new XMLHttpRequest();
    request.open("POST", "/api/ideas/notes/" + encodeURIComponent(noteId) + "/attachments");
    request.upload.onprogress = function (event) {
      if (onProgress && event.lengthComputable && event.total > 0) onProgress(event.loaded / event.total);
    };
    request.onload = function () {
      var body = null;
      try { body = JSON.parse(request.responseText); } catch (error) { body = null; }
      if (request.status >= 200 && request.status < 300 && body) { resolve(body); return; }
      reject(new Error(ideaUploadErrorMessage(body)));
    };
    request.onerror = function () { reject(new Error("通信に失敗しました。")); };
    request.send(form);
  });
}
function ideaRequestPreview(noteId) {
  return ideaApi("/api/ideas/notes/" + encodeURIComponent(noteId) + "/preview", { method: "POST" });
}
function ideaUploadComposerAttachments(composer) {
  var noteId = composer.__mkNoteId;
  if (!noteId) return Promise.reject(new Error("保存に失敗しました。"));
  return ideaComposerImages(composer).reduce(function (chain, item) {
    return chain.then(function () {
      if (item.done) return null;
      return ideaPrepareAttachment(item.file).then(function (prepared) {
        return ideaUploadAttachment(noteId, prepared, function (ratio) { item.progress = ratio; });
      }).then(function (attachment) {
        item.done = true;
        item.error = "";
        item.attachment = attachment;
        if (item.url) { URL.revokeObjectURL(item.url); item.url = ""; }
        ideaRenderComposerImages(composer);
        return null;
      }).catch(function (error) {
        item.error = error && error.message ? error.message : "添付できませんでした。";
        ideaRenderComposerImages(composer);
        throw error;
      });
    });
  }, Promise.resolve());
}
function ideaComposerVerifiedBody(composer) {
  var body = composer.querySelector("[data-idea-composer-body]");
  var editor = composer.querySelector("[data-description-editor]");
  if (editor && typeof descriptionEditorValue === "function") return descriptionEditorValue(editor);
  return body ? body.value : "";
}
function ideaComposerUploadedAttachments(composer) {
  return ideaComposerImages(composer).filter(function (item) {
    return item.done && item.attachment;
  }).map(function (item) { return item.attachment; });
}
function ideaComposerScheduleSave(composer) {
  if (composer.__mkClosing) return;
  if (composer.__mkTimer) clearTimeout(composer.__mkTimer);
  composer.__mkTimer = setTimeout(function () {
    composer.__mkTimer = null;
    if (composer.__mkClosing) return;
    ideaComposerEnqueue(composer, function () {
      if (composer.__mkClosing) return Promise.resolve();
      return ideaComposerPersist(composer);
    });
  }, 800);
}
function ideaComposerCancelSave(composer) {
  if (composer.__mkTimer) { clearTimeout(composer.__mkTimer); composer.__mkTimer = null; }
}
function ideaComposerLatest(composer) {
  var titleField = composer.querySelector("[data-idea-composer-title]");
  return {
    title: titleField ? titleField.value.trim() : "",
    body: ideaComposerVerifiedBody(composer),
    color: ideaComposerColor(composer),
    pinned: ideaComposerPinned(composer),
  };
}
function ideaComposerHasContent(draft) {
  return draft.title !== "" || draft.body.trim() !== "";
}
function ideaComposerHasQueuedAttachments(composer) {
  return ideaComposerImages(composer).length > 0 || ideaComposerInline(composer).length > 0;
}
function ideaComposerHasPendingAttachments(composer) {
  return ideaComposerImages(composer).some(function (item) { return !item.done; }) ||
    ideaComposerInline(composer).some(function (item) { return !item.done; }) ||
    (composer.__mkAttachmentRemoves || []).length > 0;
}
function ideaWithPreviewFields(note, previewed) {
  if (!previewed) return note;
  return Object.assign({}, note, {
    preview_title: previewed.preview_title,
    preview_description: previewed.preview_description,
    preview_image: previewed.preview_image,
    preview_domain: previewed.preview_domain,
    preview_fetched_at: previewed.preview_fetched_at,
  });
}
function ideaComposerDraftMatchesNote(draft, note) {
  return draft.title === (note.title || "") &&
    draft.body === (note.body || "") &&
    draft.color === (note.color || "default") &&
    draft.pinned === (note.pinned === true);
}
function ideaComposerEnqueue(composer, task) {
  composer.__mkPendingCount = (composer.__mkPendingCount || 0) + 1;
  composer.__mkSaving = true;
  var chain = (composer.__mkQueue || Promise.resolve()).then(function () { return task(); }).catch(function (error) {
    composer.__mkClosing = false;
    composer.__mkSaveError = true;
    ideaShowComposerError(composer, error && error.message ? error.message : "保存に失敗しました。");
    var retryButton = composer.querySelector("[data-idea-composer-retry]");
    if (retryButton && composer.__mkNoteId) retryButton.hidden = false;
  });
  composer.__mkQueue = chain;
  chain.then(function () {
    composer.__mkPendingCount = Math.max(0, (composer.__mkPendingCount || 1) - 1);
    if (composer.__mkPendingCount === 0) {
      composer.__mkSaving = false;
      composer.__mkQueue = Promise.resolve();
    }
  });
}
function ideaComposerForgetDraft(composer, id) {
  if (composer.__mkNoteId !== id) return;
  composer.__mkNoteId = "";
  composer.__mkSavedNote = null;
  composer.__mkPreviewUrl = "";
  composer.__mkInline = [];
  ideaComposerImages(composer).forEach(function (item) {
    item.done = false;
    item.attachment = null;
    item.error = "";
    if (!item.url && item.file && (item.file.type || "").indexOf("image/") === 0 && typeof URL !== "undefined" && URL.createObjectURL) {
      item.url = URL.createObjectURL(item.file);
    }
  });
  ideaRenderComposerImages(composer);
}
function ideaComposerWaitAttachmentRemoves(composer) {
  var pending = composer.__mkAttachmentRemoves || [];
  composer.__mkAttachmentRemoves = [];
  return Promise.all(pending).then(function () {});
}
/** 下書きはゴミ箱を経由せず完全削除する。 */
function ideaComposerDiscardDraft(composer) {
  var id = composer.__mkNoteId;
  if (!id) return Promise.resolve();
  return ideaComposerWaitAttachmentRemoves(composer).then(function () {
    return ideaApi("/api/ideas/notes/" + encodeURIComponent(id) + "/draft", { method: "DELETE" });
  }).then(function () {
    ideaComposerForgetDraft(composer, id);
  });
}
function ideaComposerClearSaveError(composer) {
  if (!composer.__mkSaveError) return;
  composer.__mkSaveError = false;
  ideaShowComposerError(composer, "");
  var retry = composer.querySelector("[data-idea-composer-retry]");
  if (retry) retry.hidden = true;
}
function ideaComposerSyncDraft(composer, noteId) {
  return ideaComposerWaitAttachmentRemoves(composer).then(function () {
    return ideaUploadComposerInline(composer, noteId);
  }).then(function (updated) {
    if (updated) composer.__mkSavedNote = updated;
    return ideaUploadComposerAttachments(composer);
  }).then(function () {
    var note = composer.__mkSavedNote;
    if (!note) return note;
    var text = (note.title || "") + "\\n" + (note.body || "");
    var url = ideaPreviewUrl(text);
    if (url === null || composer.__mkPreviewUrl === url) return note;
    composer.__mkPreviewUrl = url;
    return ideaRequestPreview(noteId).then(function (previewed) {
      var merged = ideaWithPreviewFields(note, previewed);
      composer.__mkSavedNote = merged;
      return merged;
    }).catch(function () { return note; });
  });
}
function ideaComposerPersist(composer) {
  var latest = ideaComposerLatest(composer);
  if (!ideaComposerHasContent(latest)) return ideaComposerDiscardDraft(composer);
  var request;
  if (composer.__mkNoteId) {
    request = ideaApi("/api/ideas/notes/" + encodeURIComponent(composer.__mkNoteId), {
      method: "PATCH",
      body: JSON.stringify({ title: latest.title, body: latest.body, color: latest.color, pinned: latest.pinned }),
    }).then(function (note) { composer.__mkSavedNote = note; return note; });
  } else {
    request = ideaApi("/api/ideas/notes", {
      method: "POST",
      body: JSON.stringify({ title: latest.title, body: latest.body, color: latest.color, pinned: latest.pinned }),
    }).then(function (note) {
      composer.__mkNoteId = note.id;
      composer.__mkSavedNote = note;
      return note;
    });
  }
  return request.then(function (note) {
    return ideaComposerSyncDraft(composer, note.id);
  }).then(function (result) {
    ideaComposerClearSaveError(composer);
    return result;
  });
}
function ideaComposerFinalizeCard(composer) {
  var note = composer.__mkSavedNote;
  if (!note) return;
  var body = note.body || "";
  var visibleAttachments = ideaComposerUploadedAttachments(composer).filter(function (item) {
    return body.indexOf("/api/attachments/" + item.id) === -1;
  });
  if (ideaNoteMatchesCurrentView(note)) {
    var existing = document.querySelector('.idea-card[data-idea-id="' + note.id + '"]');
    if (existing) existing.remove();
    ideaPrependCard(ideaCardNode(note, visibleAttachments));
  }
  ideaCountNewNote(note);
  resetIdeaComposer(composer);
  setIdeaComposerOpen(composer, false);
}
function ideaComposerFlushAndClose(composer) {
  var latest = ideaComposerLatest(composer);
  if (!ideaComposerHasContent(latest)) {
    if (ideaComposerHasQueuedAttachments(composer)) {
      return ideaComposerDiscardDraft(composer).then(function () {
        composer.__mkClosing = false;
        composer.__mkSaveError = true;
        ideaShowComposerError(composer, "添付を保存するにはタイトルまたは本文を入力してください。");
      });
    }
    return ideaComposerDiscardDraft(composer).then(function () {
      resetIdeaComposer(composer);
      setIdeaComposerOpen(composer, false);
    });
  }
  return ideaComposerPersist(composer).then(function () {
    var current = ideaComposerLatest(composer);
    if (!ideaComposerHasContent(current)) return ideaComposerFlushAndClose(composer);
    var saved = composer.__mkSavedNote;
    if (!saved || !ideaComposerDraftMatchesNote(current, saved) || ideaComposerHasPendingAttachments(composer)) {
      return ideaComposerFlushAndClose(composer);
    }
    ideaComposerFinalizeCard(composer);
  });
}
function ideaComposerClose(composer) {
  if (composer.__mkClosing) return;
  composer.__mkClosing = true;
  ideaComposerCancelSave(composer);
  ideaComposerEnqueue(composer, function () { return ideaComposerFlushAndClose(composer); });
}
function ideaComposerDiscard(composer) {
  if (composer.__mkClosing) return;
  composer.__mkClosing = true;
  ideaComposerCancelSave(composer);
  var more = composer.querySelector("[data-idea-composer-more]");
  if (more) more.removeAttribute("open");
  ideaComposerEnqueue(composer, function () {
    return ideaComposerDiscardDraft(composer).then(function () {
      resetIdeaComposer(composer);
      setIdeaComposerOpen(composer, false);
    });
  });
}
/** コンポーザでは保存前にためておき、メモ作成後にまとめて R2 へ送る。 */
function ideaQueueComposerFiles(composer, files) {
  var items = ideaComposerImages(composer);
  var error = "";
  Array.prototype.slice.call(files || []).forEach(function (file) {
    var type = ideaImageType(file);
    if (type === "") { error = "この形式は添付できません（" + (file.type || "不明") + "）。"; return; }
    if (file.size > ideaAttachmentLimit(file)) { error = ideaTooLargeMessage(file); return; }
    if (items.length >= IDEA_ATTACHMENT_MAX_COUNT) { error = "添付は10件までです。"; return; }
    var preview = (file.type || "").indexOf("image/") === 0 && typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "";
    items.push({ key: String(Date.now()) + "-" + String(items.length), file: file, name: file.name || "attachment", url: preview, done: false, error: "", progress: 0 });
  });
  ideaRenderComposerImages(composer);
  ideaShowComposerError(composer, error);
  ideaComposerScheduleSave(composer);
}
function ideaComposerInline(composer) {
  if (!composer.__mkInline) composer.__mkInline = [];
  return composer.__mkInline;
}
/** 貼り付けた画像は本文のカーソル位置へ仮トークンで入れ、メモ作成後に実 URL へ置き換える。 */
function ideaQueueComposerInlineFiles(composer, field, files) {
  var items = ideaComposerInline(composer);
  Array.prototype.slice.call(files || []).forEach(function (file) {
    if (ideaAttachmentKindOf(file) !== "image") { ideaShowComposerError(composer, "画像以外は添付欄へ追加されます。"); return; }
    if (file.size > ideaAttachmentLimit(file)) { ideaShowComposerError(composer, ideaTooLargeMessage(file)); return; }
    var token = ideaPendingToken();
    items.push({ token: token, file: file, name: file.name || "image" });
    ideaInsertText(field, token);
    ideaGrowComposer(composer);
  });
  ideaComposerScheduleSave(composer);
}
/** メモ作成後、本文の仮トークンを実 URL へ置き換えて保存し直す。 */
function ideaUploadComposerInline(composer, noteId) {
  var field = composer.querySelector("[data-idea-composer-body]");
  var editor = composer.querySelector("[data-description-editor]");
  if (editor && typeof syncDescriptionEditor === "function") syncDescriptionEditor(editor);
  var items = ideaComposerInline(composer).filter(function (item) { return !item.done; });
  if (items.length === 0) return Promise.resolve();
  return items.reduce(function (chain, item) {
    return chain.then(function () {
      if (item.done) return null;
      return ideaPrepareAttachment(item.file).then(function (prepared) {
        return ideaUploadAttachment(noteId, prepared, null);
      }).then(function (attachment) {
        if (field) ideaInsertReplace(field, item.token, "![](" + attachment.url + ")");
        item.done = true;
      }).catch(function (error) {
        if (field) ideaInsertReplace(field, item.token, ideaInsertErrorMessage(error));
        ideaShowComposerError(composer, "画像を挿入できませんでした。");
        item.done = true;
      });
    });
  }, Promise.resolve()).then(function () {
    composer.__mkInline = ideaComposerInline(composer).filter(function (item) { return !item.done; });
    if (!field) return null;
    if (editor && typeof ideaEditorRender === "function" && field.value.indexOf("pending-") === -1) {
      var rendered = typeof descriptionEditorValue === "function" ? descriptionEditorValue(editor) : "";
      if (rendered.indexOf(IDEA_PENDING_PREFIX) !== -1) ideaEditorRender(editor, field.value);
    }
    ideaGrowComposer(composer);
    // 作成時の本文は仮トークンのままなので、置換後の本文で上書きする。
    return ideaApi("/api/ideas/notes/" + encodeURIComponent(noteId), {
      method: "PATCH",
      body: JSON.stringify({ body: field.value }),
    }).then(function (updated) {
      composer.__mkSavedNote = updated;
      return updated;
    });
  });
}
function ideaRemoveComposerImage(composer, key) {
  var removed = null;
  composer.__mkAttachments = ideaComposerImages(composer).filter(function (item) {
    if (item.key !== key) return true;
    removed = item;
    if (item.url) URL.revokeObjectURL(item.url);
    return false;
  });
  ideaRenderComposerImages(composer);
  if (removed && removed.done && removed.attachment) {
    var id = removed.attachment.id;
    var noteId = composer.__mkNoteId;
    var request = ideaApi("/api/ideas/attachments/" + encodeURIComponent(id), { method: "DELETE" }).catch(function () {
      if (composer.__mkNoteId === noteId && noteId !== "") {
        ideaShowComposerError(composer, "添付を削除できませんでした。");
      }
    });
    if (!composer.__mkAttachmentRemoves) composer.__mkAttachmentRemoves = [];
    composer.__mkAttachmentRemoves.push(request);
  }
}
function ideaAttachmentItems(scope) {
  if (!scope) return null;
  return scope.querySelector("[data-idea-attachment-items], [data-idea-detail-attachment-items]");
}
function ideaAttachmentStatus(scope, message, bad) {
  var status = scope ? scope.querySelector("[data-idea-attachment-status]") : null;
  if (!status) return null;
  status.textContent = message || "";
  status.hidden = (message || "") === "";
  status.setAttribute("data-idea-attachment-status-bad", bad ? "true" : "false");
  return status;
}
function ideaAttachmentShowProgress(scope, ratio) {
  var bar = scope ? scope.querySelector("[data-idea-attachment-progress]") : null;
  if (!bar) return;
  var fill = bar.querySelector("i");
  var value = Math.max(0, Math.min(1, ratio));
  bar.hidden = value <= 0 || value >= 1;
  if (fill) fill.style.width = Math.round(value * 100) + "%";
}
function ideaAttachmentCountRefresh(scope) {
  var items = ideaAttachmentItems(scope);
  var count = scope ? scope.querySelector("[data-idea-attachment-count]") : null;
  if (!items || !count) return;
  var total = items.querySelectorAll("[data-idea-attachment-id]").length;
  count.textContent = "📎 " + total;
  count.hidden = total === 0;
}
function ideaAttachmentCard(scope) {
  if (!scope) return null;
  if (scope.hasAttribute("data-idea-detail")) return ideaDetailCard(scope);
  return scope.closest("[data-idea-id]");
}
function ideaAttachmentStored(card) {
  if (!card) return [];
  try { return JSON.parse(card.getAttribute("data-idea-attachments") || "[]"); } catch (error) { return []; }
}
function ideaAttachmentStore(card, list) {
  if (card) card.setAttribute("data-idea-attachments", JSON.stringify(list));
}
function ideaAttachmentChip(attachment) {
  var chip = document.createElement("span");
  chip.className = "idea-attachment idea-attachment--" + attachment.kind;
  chip.setAttribute("data-idea-attachment-id", attachment.id);
  chip.setAttribute("data-idea-attachment-kind", attachment.kind);
  chip.setAttribute("data-idea-attachment-preview", attachment.preview || "inline");
  chip.setAttribute("data-idea-attachment-type", attachment.content_type);
  if (attachment.kind === "image") {
    var thumb = document.createElement("img");
    thumb.className = "idea-attachment__thumb";
    thumb.src = attachment.url;
    thumb.alt = "";
    thumb.loading = "lazy";
    thumb.decoding = "async";
    chip.appendChild(thumb);
  } else {
    var icon = document.createElement("span");
    icon.className = "idea-attachment__icon";
    icon.textContent = "📄";
    icon.setAttribute("aria-hidden", "true");
    chip.appendChild(icon);
  }
  var name = document.createElement("span");
  name.className = "idea-attachment__name";
  name.textContent = attachment.name;
  chip.appendChild(name);
  var size = document.createElement("span");
  size.className = "idea-attachment__size";
  size.textContent = ideaFormatBytes(attachment.bytes);
  chip.appendChild(size);
  var remove = document.createElement("button");
  remove.type = "button";
  remove.className = "idea-attachment__remove";
  remove.setAttribute("data-idea-attachment-remove", attachment.id);
  remove.setAttribute("aria-label", attachment.name + " を削除");
  remove.textContent = "×";
  chip.appendChild(remove);
  return chip;
}
/** カードへはそのまま、詳細へは元カードの JSON と一覧にも反映する。 */
function ideaAttachmentAppend(scope, attachment) {
  var items = ideaAttachmentItems(scope);
  if (!items) return;
  var detail = scope.hasAttribute("data-idea-detail");
  items.appendChild(detail ? ideaDetailAttachmentNode(attachment) : ideaAttachmentChip(attachment));
  ideaAttachmentCountRefresh(scope);
  var card = ideaAttachmentCard(scope);
  if (!card) return;
  ideaAttachmentStore(card, ideaAttachmentStored(card).concat([attachment]));
  if (card === scope) return;
  var cardItems = ideaAttachmentItems(card);
  if (cardItems) cardItems.appendChild(ideaAttachmentChip(attachment));
  ideaAttachmentCountRefresh(card);
  ideaLayoutMasonry();
}
function ideaAttachmentRemove(scope, id) {
  if (!id) return;
  ideaApi("/api/ideas/attachments/" + encodeURIComponent(id), { method: "DELETE" }).then(function () {
    var card = ideaAttachmentCard(scope);
    [scope, card].forEach(function (target) {
      if (!target || !ideaAttachmentItems(target)) return;
      var chip = target.querySelector('[data-idea-attachment-id="' + id + '"]');
      if (chip) chip.remove();
      if (target.hasAttribute("data-idea-attachments")) {
        ideaAttachmentStore(target, ideaAttachmentStored(target).filter(function (item) { return item.id !== id; }));
      }
      ideaAttachmentCountRefresh(target);
    });
    ideaLayoutMasonry();
  }).catch(function () {
    ideaAttachmentStatus(scope, "削除できませんでした。", true);
  });
}
function ideaAttachmentRetry(scope, noteId, file, error) {
  var status = ideaAttachmentStatus(scope, "", true);
  if (!status) return;
  status.textContent = (error && error.message ? error.message : "添付できませんでした。") + " ";
  var retry = document.createElement("button");
  retry.type = "button";
  retry.className = "idea-attachment__retry";
  retry.setAttribute("data-idea-attachment-retry", "");
  retry.textContent = "再試行";
  retry.addEventListener("click", function () { ideaAttachOne(scope, noteId, file); });
  status.appendChild(retry);
  status.hidden = false;
}
function ideaAttachOne(scope, noteId, file) {
  ideaAttachmentStatus(scope, "アップロード中: " + file.name, false);
  ideaAttachmentShowProgress(scope, 0.05);
  return ideaPrepareAttachment(file).then(function (prepared) {
    return ideaUploadAttachment(noteId, prepared, function (ratio) { ideaAttachmentShowProgress(scope, ratio); });
  }).then(function (attachment) {
    ideaAttachmentShowProgress(scope, 0);
    ideaAttachmentStatus(scope, attachment.kind === "image" ? "画像を添付しました。" : "添付しました。", false);
    ideaAttachmentAppend(scope, attachment);
    return null;
  }).catch(function (error) {
    ideaAttachmentShowProgress(scope, 0);
    ideaAttachmentRetry(scope, noteId, file, error);
  });
}
function ideaAttachFiles(scope, noteId, files) {
  if (!scope || !noteId) return;
  var list = Array.prototype.slice.call(files || []);
  if (list.length === 0) { ideaAttachmentStatus(scope, "ファイルを検出できませんでした。", true); return; }
  var accepted = list.filter(function (file) {
    if (ideaImageType(file) === "") {
      ideaAttachmentStatus(scope, "この形式は添付できません（" + (file.type || "不明") + "）。", true);
      return false;
    }
    if (file.size > ideaAttachmentLimit(file)) {
      ideaAttachmentStatus(scope, ideaTooLargeMessage(file), true);
      return false;
    }
    return true;
  });
  if (accepted.length === 0) return;
  accepted.reduce(function (chain, file) {
    return chain.then(function () { return ideaAttachOne(scope, noteId, file); });
  }, Promise.resolve());
}
function ideaAttachmentNoteId(zone) {
  if (!zone) return "";
  if (zone.hasAttribute("data-idea-detail")) return zone.getAttribute("data-idea-note-id") || "";
  return ideaCardId(zone) || "";
}
function ideaAttachmentDropActive(zone, active) {
  if (!zone) return;
  zone.classList.toggle("idea-card--dragover", active);
  var hint = zone.querySelector("[data-idea-attachment-drop], [data-idea-detail-drop]");
  if (hint) hint.hidden = !active;
}
function ideaBindAttachmentDropZone(zone) {
  if (!zone || zone.getAttribute("data-idea-drop-ready") === "true") return;
  zone.setAttribute("data-idea-drop-ready", "true");
  var show = function (event) {
    if (!ideaHasFileDrag(event.dataTransfer)) return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    ideaAttachmentDropActive(zone, true);
  };
  zone.addEventListener("dragenter", show);
  zone.addEventListener("dragover", show);
  ["dragleave", "dragend"].forEach(function (type) {
    zone.addEventListener(type, function () { ideaAttachmentDropActive(zone, false); });
  });
  zone.addEventListener("drop", function (event) {
    var files = ideaDroppedFiles(event.dataTransfer);
    event.preventDefault();
    ideaAttachmentDropActive(zone, false);
    if (files.length > 0) ideaAttachFiles(zone, ideaAttachmentNoteId(zone), files);
  });
}
function initializeIdeaAttachmentDrops(page) {
  ideaCards().forEach(ideaBindAttachmentDropZone);
  var root = ideaDetail();
  if (root) ideaBindAttachmentDropZone(root);
}
function ideaAttachmentPreviewable(attachment) {
  return attachment && (attachment.content_type === "text/html" || attachment.content_type === "image/svg+xml");
}
/** 添付 SVG を DOM へ入れる場合の無害化。script / foreignObject / on* / 外部参照を除去する。 */
function ideaSanitizeSvg(source) {
  var doc = null;
  try { doc = new DOMParser().parseFromString(source, "image/svg+xml"); } catch (error) { return ""; }
  if (!doc || !doc.documentElement) return "";
  Array.prototype.slice.call(doc.querySelectorAll("script, foreignObject")).forEach(function (node) { node.remove(); });
  Array.prototype.slice.call(doc.querySelectorAll("*")).forEach(function (element) {
    Array.prototype.slice.call(element.attributes).forEach(function (attribute) {
      var name = attribute.name.toLowerCase();
      if (name.indexOf("on") === 0) element.removeAttribute(attribute.name);
      if ((name === "href" || name === "xlink:href") && !/^#|^data:/.test(attribute.value)) element.removeAttribute(attribute.name);
    });
  });
  try { return new XMLSerializer().serializeToString(doc.documentElement); } catch (error) { return ""; }
}
function ideaAttachmentSourceNode(attachment) {
  var pre = document.createElement("pre");
  pre.className = "idea-attachment__source";
  pre.setAttribute("data-idea-attachment-source", attachment.id);
  pre.textContent = "読み込み中…";
  fetch(attachment.url).then(function (response) {
    if (!response.ok) throw new Error("source failed");
    return response.text();
  }).then(function (text) {
    pre.textContent = attachment.content_type === "image/svg+xml" ? ideaSanitizeSvg(text) : text;
  }).catch(function () { pre.textContent = "読み込めませんでした。"; });
  return pre;
}
/** HTML は sandbox iframe、SVG は img 経由。生の内容を innerHTML へ入れることはない。 */
function ideaAttachmentView(attachment) {
  var view = document.createElement("div");
  view.className = "idea-attachment__view";
  view.setAttribute("data-idea-attachment-view", attachment.id);
  if (attachment.preview === "download") {
    var link = document.createElement("a");
    link.className = "idea-attachment__download";
    link.href = attachment.url + "?download=1";
    link.setAttribute("download", attachment.name);
    link.setAttribute("data-idea-attachment-download", attachment.id);
    link.textContent = "ダウンロード";
    view.appendChild(link);
    return view;
  }
  if (attachment.preview === "source") {
    view.appendChild(ideaAttachmentSourceNode(attachment));
    return view;
  }
  if (attachment.content_type === "text/html") {
    var frame = document.createElement("iframe");
    frame.className = "idea-attachment__frame";
    frame.setAttribute("sandbox", "");
    frame.setAttribute("src", attachment.url);
    frame.setAttribute("title", attachment.name);
    frame.setAttribute("data-idea-attachment-frame", attachment.id);
    view.appendChild(frame);
    return view;
  }
  var image = document.createElement("img");
  image.className = "idea-attachment__preview-image";
  image.src = attachment.url;
  image.alt = attachment.name;
  image.loading = "lazy";
  image.decoding = "async";
  image.setAttribute("data-idea-attachment-preview-image", attachment.id);
  view.appendChild(image);
  return view;
}
function ideaAttachmentSetPreview(wrap, attachment) {
  var view = wrap.querySelector("[data-idea-attachment-view]");
  if (view) wrap.replaceChild(ideaAttachmentView(attachment), view);
  Array.prototype.slice.call(wrap.querySelectorAll("[data-idea-attachment-mode]")).forEach(function (button) {
    var active = button.getAttribute("data-idea-attachment-mode") === attachment.preview;
    button.setAttribute("aria-pressed", active ? "true" : "false");
    button.className = "idea-attachment__tab" + (active ? " is-active" : "");
  });
  var chip = wrap.querySelector("[data-idea-attachment-id]");
  if (chip) chip.setAttribute("data-idea-attachment-preview", attachment.preview);
}
function ideaAttachmentTabs(attachment, wrap) {
  var tabs = document.createElement("div");
  tabs.className = "idea-attachment__tabs";
  [["inline", "プレビュー"], ["source", "ソース"], ["download", "ダウンロードのみ"]].forEach(function (mode) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "idea-attachment__tab" + (attachment.preview === mode[0] ? " is-active" : "");
    button.setAttribute("data-idea-attachment-mode", mode[0]);
    button.setAttribute("aria-pressed", attachment.preview === mode[0] ? "true" : "false");
    button.textContent = mode[1];
    tabs.appendChild(button);
  });
  tabs.addEventListener("click", function (event) {
    var target = event.target;
    var button = target && target.closest ? target.closest("[data-idea-attachment-mode]") : null;
    if (!button) return;
    var preview = button.getAttribute("data-idea-attachment-mode") || "inline";
    ideaApi("/api/ideas/attachments/" + encodeURIComponent(attachment.id), {
      method: "PATCH",
      body: JSON.stringify({ preview: preview }),
    }).then(function (updated) {
      attachment.preview = updated && updated.preview ? updated.preview : preview;
      ideaAttachmentSetPreview(wrap, attachment);
      var card = ideaDetailCard(ideaDetail());
      if (card) {
        ideaAttachmentStore(card, ideaAttachmentStored(card).map(function (item) {
          return item.id === attachment.id ? attachment : item;
        }));
      }
    }).catch(function () {});
  });
  return tabs;
}
function ideaDetailAttachmentNode(attachment) {
  var wrap = document.createElement("div");
  wrap.className = "idea-detail__attachment";
  wrap.setAttribute("data-idea-detail-attachment", attachment.id);
  wrap.appendChild(ideaAttachmentChip(attachment));
  if (ideaAttachmentPreviewable(attachment)) {
    wrap.appendChild(ideaAttachmentTabs(attachment, wrap));
    wrap.appendChild(ideaAttachmentView(attachment));
  }
  return wrap;
}
function ideaDetailRenderAttachments(root, card) {
  var box = root.querySelector("[data-idea-detail-attachment-items]");
  if (!box) return;
  box.textContent = "";
  if (card === null) return;
  ideaAttachmentStored(card).forEach(function (attachment) {
    box.appendChild(ideaDetailAttachmentNode(attachment));
  });
}
var IDEA_CARD_COLORS = ["default", "red", "orange", "yellow", "green", "blue", "purple"];
var ideaUndoAction = null;
var ideaSnackbarTimer = null;
var ideaLongPressTimer = null;
function ideaCardColorClass(color) { return "idea-card--" + (color || "default"); }
function ideaCardSelected(card) { return card.classList.contains("is-selected"); }
function ideaCardSyncAttrs(card, note) {
  card.setAttribute("data-idea-title", note.title || "");
  card.setAttribute("data-idea-body", note.body || "");
  card.setAttribute("data-idea-color", note.color || "default");
  card.setAttribute("data-idea-pinned", note.pinned ? "true" : "false");
  if (note.updated_at) card.setAttribute("data-idea-updated", note.updated_at);
  if (note.deleted_at !== undefined) card.setAttribute("data-idea-deleted", note.deleted_at === null ? "false" : "true");
  IDEA_CARD_COLORS.forEach(function (color) { card.classList.remove(ideaCardColorClass(color)); });
  card.classList.add(ideaCardColorClass(note.color));
  var pin = card.querySelector("[data-idea-pin]");
  if (pin) {
    pin.setAttribute("aria-pressed", note.pinned ? "true" : "false");
    pin.setAttribute("aria-label", note.pinned ? "ピンを外す" : "ピンする");
  }
  Array.prototype.slice.call(card.querySelectorAll("[data-idea-card-color]")).forEach(function (button) {
    button.setAttribute("aria-pressed", button.getAttribute("data-idea-card-color") === note.color ? "true" : "false");
  });
}
function ideaPreviewDomain(note, url) {
  if (note && note.preview_domain) return note.preview_domain;
  try { return new URL(url).hostname; } catch (error) { return url; }
}
function ideaPlainLinkNode(note, url) {
  var wrap = document.createElement("p");
  wrap.className = "idea-card__plain-link";
  var link = document.createElement("a");
  link.className = "idea-card__link";
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer nofollow";
  link.setAttribute("data-idea-link", "");
  link.textContent = ideaBodyDisplayUrl(url);
  wrap.appendChild(link);
  return wrap;
}
function ideaCardPreviewNode(note) {
  var url = ideaPreviewUrl((note.title || "") + "\\n" + (note.body || ""));
  if (url === null) return null;
  var hasMetadata = !!(note.preview_title || note.preview_image || note.preview_description || note.preview_domain);
  if (!hasMetadata) return ideaPlainLinkNode(note, url);
  var wrap = document.createElement("a");
  wrap.className = "idea-card__preview";
  wrap.href = url;
  wrap.target = "_blank";
  wrap.rel = "noopener noreferrer nofollow";
  wrap.setAttribute("data-idea-preview", "");
  wrap.setAttribute("data-idea-link", "");
  if (note.preview_image) {
    var image = document.createElement("img");
    image.className = "idea-card__preview-image";
    image.src = note.preview_image;
    image.alt = "";
    image.loading = "lazy";
    image.decoding = "async";
    wrap.appendChild(image);
  }
  var text = document.createElement("div");
  text.className = "idea-card__preview-text";
  var link = document.createElement("span");
  link.className = "idea-card__link";
  link.textContent = ideaPreviewDomain(note, url);
  text.appendChild(link);
  if (note.preview_title) {
    var title = document.createElement("p");
    title.className = "idea-card__preview-title";
    title.textContent = note.preview_title;
    text.appendChild(title);
  }
  if (note.preview_description) {
    var description = document.createElement("p");
    description.className = "idea-card__preview-description";
    description.textContent = note.preview_description;
    text.appendChild(description);
  }
  wrap.appendChild(text);
  return wrap;
}
function ideaCardSyncPreviewFromNote(card, note) {
  var previousUrl = card.getAttribute("data-idea-preview-url") || "";
  var url = ideaPreviewUrl((note.title || "") + "\\n" + (note.body || ""));
  card.setAttribute("data-idea-preview-url", url || "");
  var changed = previousUrl !== "" && previousUrl !== (url || "");
  var previewNote = changed && url !== null ? Object.assign({}, note, {
    preview_title: null, preview_description: null, preview_image: null, preview_domain: null, preview_fetched_at: null
  }) : note;
  var existing = card.querySelector(".idea-card__preview, .idea-card__plain-link");
  var next = ideaCardPreviewNode(previewNote);
  if (next !== null) {
    if (existing) existing.parentNode.replaceChild(next, existing);
    else {
      var attachments = card.querySelector(".idea-card__attachments");
      if (attachments) card.insertBefore(next, attachments);
      else card.appendChild(next);
    }
  } else if (existing) {
    existing.remove();
  }
  ideaLayoutMasonry();
  if (url !== null) ideaCardRequestPreview(card, changed);
}
function ideaCardRequestPreview(card, force) {
  if (!card) return Promise.resolve(null);
  var id = ideaCardId(card);
  if (!id) return Promise.resolve(null);
  var url = ideaPreviewUrl((card.getAttribute("data-idea-title") || "") + "\\n" + (card.getAttribute("data-idea-body") || ""));
  if (url === null) return Promise.resolve(null);
  if (!force && card.getAttribute("data-idea-preview-url") === url && card.querySelector("[data-idea-preview]")) {
    return Promise.resolve(null);
  }
  return ideaApi("/api/ideas/notes/" + encodeURIComponent(id) + "/preview", { method: "POST" }).then(function (note) {
    card.setAttribute("data-idea-preview-url", url);
    var next = ideaCardPreviewNode(note);
    if (next !== null) {
      var existing = card.querySelector(".idea-card__preview, .idea-card__plain-link");
      if (existing) existing.parentNode.replaceChild(next, existing);
      else {
        var attachments = card.querySelector(".idea-card__attachments");
        if (attachments) card.insertBefore(next, attachments);
        else card.appendChild(next);
      }
      ideaLayoutMasonry();
    }
    return note;
  }).catch(function () { return null; });
}
function ideaNoteMatchesCurrentView(note) {
  var params = new URLSearchParams(window.location.search);
  var filter = params.get("filter") || "notes";
  if (filter === "trash") return false;
  if (filter === "pinned" && !note.pinned) return false;
  if (filter === "unpinned" && note.pinned) return false;
  var text = (params.get("q") || "").trim().toLowerCase();
  if (text !== "") {
    var haystack = ((note.title || "") + "\\n" + (note.body || "")).toLowerCase();
    if (haystack.indexOf(text) === -1) return false;
  }
  return true;
}
function ideaCardMatchesView(card) {
  var params = new URLSearchParams(window.location.search);
  var filter = params.get("filter") || "notes";
  var deleted = card.getAttribute("data-idea-deleted") === "true";
  var pinned = card.getAttribute("data-idea-pinned") === "true";
  if (filter === "trash") {
    if (!deleted) return false;
  } else {
    if (deleted) return false;
    if (filter === "pinned" && !pinned) return false;
    if (filter === "unpinned" && pinned) return false;
  }
  var query = (params.get("q") || "").trim().toLowerCase();
  if (query !== "") {
    var haystack = ((card.getAttribute("data-idea-title") || "") + "\\n" + (card.getAttribute("data-idea-body") || "")).toLowerCase();
    if (haystack.indexOf(query) === -1) return false;
  }
  return true;
}
function ideaEnsureGrid() {
  var grid = document.querySelector("[data-idea-grid]");
  if (grid) return grid;
  var main = document.querySelector(".idea-content") || document.querySelector(".idea-main");
  grid = document.createElement("div");
  grid.className = "idea-grid";
  grid.setAttribute("data-idea-grid", "");
  var empty = document.querySelector("[data-idea-empty]");
  if (empty && empty.parentNode) empty.parentNode.insertBefore(grid, empty);
  else if (main) main.appendChild(grid);
  return grid;
}
function ideaUpdateEmptyState() {
  var grid = document.querySelector("[data-idea-grid]");
  if (!grid) return;
  var count = grid.querySelectorAll(".idea-card[data-idea-id]").length;
  var empty = document.querySelector("[data-idea-empty]");
  if (count === 0) {
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "idea-empty";
      empty.setAttribute("data-idea-empty", "");
      empty.textContent = "メモはありません。";
      if (grid.parentNode) grid.parentNode.insertBefore(empty, grid.nextSibling);
    }
  } else if (empty) {
    empty.remove();
  }
}
function ideaLayoutMasonry() {
  var grid = document.querySelector("[data-idea-grid]");
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".idea-card[data-idea-id]"));
  if (cards.length === 0) {
    grid.style.height = "0px";
    return;
  }
  var gap = 16;
  var cardWidth = 240;
  var width = grid.clientWidth || grid.getBoundingClientRect().width;
  if (!width || width <= 0) width = cardWidth;
  var columns = Math.max(1, Math.floor((width + gap) / (cardWidth + gap)));
  var singleColumn = columns === 1;
  var usedWidth = singleColumn ? width : columns * cardWidth + gap * (columns - 1);
  var offset = singleColumn ? 0 : Math.max(0, (width - usedWidth) / 2);
  var widths = singleColumn ? width : cardWidth;
  var heights = [];
  for (var index = 0; index < columns; index += 1) heights.push(0);
  cards.forEach(function (card) {
    card.style.position = "absolute";
    card.style.margin = "0";
    card.style.width = widths + "px";
  });
  cards.forEach(function (card) {
    var column = 0;
    for (var index = 1; index < columns; index += 1) {
      if (heights[index] < heights[column]) column = index;
    }
    card.style.left = singleColumn ? "0px" : Math.round(offset + column * (cardWidth + gap)) + "px";
    card.style.top = Math.round(heights[column]) + "px";
    heights[column] += card.offsetHeight + gap;
  });
  var tallest = 0;
  heights.forEach(function (height) { if (height > tallest) tallest = height; });
  grid.style.height = tallest > 0 ? Math.round(tallest - gap) + "px" : "0px";
}
function ideaPrependCard(card) {
  var empty = document.querySelector("[data-idea-empty]");
  if (empty) empty.remove();
  var grid = ideaEnsureGrid();
  grid.insertBefore(card, grid.firstChild);
  if (typeof ideaBindAttachmentDropZone === "function") ideaBindAttachmentDropZone(card);
  ideaSelectionRefresh();
  ideaLayoutMasonry();
}
function ideaCardSortCompare(left, right) {
  var leftPinned = left.getAttribute("data-idea-pinned") === "true" ? 1 : 0;
  var rightPinned = right.getAttribute("data-idea-pinned") === "true" ? 1 : 0;
  if (rightPinned - leftPinned !== 0) return rightPinned - leftPinned;
  var leftValue = left.getAttribute("data-idea-updated") || "";
  var rightValue = right.getAttribute("data-idea-updated") || "";
  var order = rightValue.localeCompare(leftValue);
  if (order !== 0) return order;
  return (left.getAttribute("data-idea-id") || "").localeCompare(right.getAttribute("data-idea-id") || "");
}
function ideaReorderCards() {
  var grid = document.querySelector("[data-idea-grid]");
  if (!grid) return;
  var cards = Array.prototype.slice.call(grid.querySelectorAll(".idea-card[data-idea-id]"));
  cards.sort(ideaCardSortCompare);
  cards.forEach(function (card) { grid.appendChild(card); });
  ideaLayoutMasonry();
}
function ideaAttachmentJsonNode(attachment) {
  return {
    id: attachment.id,
    name: attachment.name,
    content_type: attachment.content_type,
    bytes: attachment.bytes,
    kind: attachment.kind,
    preview: attachment.preview,
    url: attachment.url || ("/api/attachments/" + encodeURIComponent(attachment.id)),
  };
}
function ideaCardAttachmentsNode(attachments) {
  var wrap = document.createElement("div");
  wrap.className = "idea-card__attachments";
  wrap.setAttribute("data-idea-attachment-panel", "");
  var drop = document.createElement("span");
  drop.className = "idea-card__attachment-drop";
  drop.setAttribute("data-idea-attachment-drop", "");
  drop.hidden = true;
  drop.textContent = "ここに添付";
  wrap.appendChild(drop);
  var count = document.createElement("span");
  count.className = "idea-card__attachment-count";
  count.setAttribute("data-idea-attachment-count", "");
  count.hidden = attachments.length === 0;
  count.textContent = "📎 " + attachments.length;
  wrap.appendChild(count);
  var items = document.createElement("div");
  items.className = "idea-card__attachment-items";
  items.setAttribute("data-idea-attachment-items", "");
  attachments.forEach(function (attachment) { items.appendChild(ideaAttachmentChip(ideaAttachmentJsonNode(attachment))); });
  wrap.appendChild(items);
  var progress = document.createElement("div");
  progress.className = "idea-attachment__progress";
  progress.setAttribute("data-idea-attachment-progress", "");
  progress.hidden = true;
  progress.appendChild(document.createElement("i"));
  wrap.appendChild(progress);
  var status = document.createElement("p");
  status.className = "idea-card__attachment-status";
  status.setAttribute("data-idea-attachment-status", "");
  status.hidden = true;
  wrap.appendChild(status);
  return wrap;
}
function ideaCardActionsNode(note, inTrash) {
  var wrap = document.createElement("div");
  wrap.className = inTrash ? "idea-card__actions idea-card__actions--trash" : "idea-card__actions";
  wrap.setAttribute("data-idea-actions", "");
  if (!inTrash) {
    var pin = document.createElement("button");
    pin.className = "idea-card__action idea-card__pin";
    pin.type = "button";
    pin.setAttribute("data-idea-pin", "");
    pin.setAttribute("aria-pressed", note.pinned ? "true" : "false");
    pin.setAttribute("aria-label", note.pinned ? "ピンを外す" : "ピンする");
    pin.innerHTML = '<svg class="idea-card__icon" viewBox="0 0 24 24" role="img" aria-hidden="true"><path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.8v6h2.4v-6H20v-2z"/></svg>';
    wrap.appendChild(pin);
  }
  var bottom = document.createElement("div");
  bottom.className = "idea-card__bottom-actions";
  if (!inTrash) {
    var palette = document.createElement("button");
    palette.className = "idea-card__action";
    palette.type = "button";
    palette.setAttribute("data-idea-palette", "");
    palette.setAttribute("aria-label", "色を変更");
    palette.setAttribute("aria-expanded", "false");
    palette.innerHTML = '<svg class="idea-card__icon" viewBox="0 0 24 24" role="img" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 0-3.6h-.8a1.2 1.2 0 0 1 0-2.4H16a5 5 0 0 0 0-10h-4z"/><circle cx="7.8" cy="11.2" r="1"/><circle cx="10" cy="7.4" r="1"/><circle cx="14.4" cy="7.4" r="1"/></svg>';
    bottom.appendChild(palette);
  }
  var more = document.createElement("details");
  more.className = "idea-card__more";
  more.setAttribute("data-idea-card-more", "");
  more.setAttribute("data-popover-close", "");
  var summary = document.createElement("summary");
  summary.className = "idea-card__action";
  summary.setAttribute("aria-label", "その他");
  summary.textContent = "⋯";
  more.appendChild(summary);
  var menu = document.createElement("div");
  menu.className = "idea-card__more-menu";
  if (inTrash) {
    var restore = document.createElement("button");
    restore.type = "button";
    restore.setAttribute("data-idea-card-restore", "");
    restore.textContent = "元に戻す";
    menu.appendChild(restore);
    var purge = document.createElement("button");
    purge.type = "button";
    purge.setAttribute("data-idea-card-purge", "");
    purge.textContent = "完全に削除";
    menu.appendChild(purge);
  } else {
    var trash = document.createElement("button");
    trash.type = "button";
    trash.setAttribute("data-idea-card-trash", "");
    trash.textContent = "削除";
    menu.appendChild(trash);
  }
  more.appendChild(menu);
  bottom.appendChild(more);
  wrap.appendChild(bottom);
  return wrap;
}
function ideaCardPaletteNode(note) {
  var wrap = document.createElement("div");
  wrap.className = "idea-card__palette";
  wrap.setAttribute("data-idea-card-palette", "");
  wrap.hidden = true;
  wrap.setAttribute("role", "group");
  wrap.setAttribute("aria-label", "メモの色");
  IDEA_CARD_COLORS.forEach(function (color) {
    var button = document.createElement("button");
    button.className = "idea-swatch idea-swatch--" + color;
    button.type = "button";
    button.setAttribute("data-idea-card-color", color);
    button.setAttribute("aria-label", color + " に変更");
    button.setAttribute("aria-pressed", (note.color || "default") === color ? "true" : "false");
    wrap.appendChild(button);
  });
  return wrap;
}
function ideaCardTitleNode(title) {
  var node = document.createElement("h2");
  node.className = "idea-card__title";
  node.textContent = title || "";
  return node;
}
function ideaCardNode(note, attachments, images) {
  var article = document.createElement("article");
  article.className = "idea-card " + ideaCardColorClass(note.color);
  article.setAttribute("data-idea-id", note.id);
  article.setAttribute("data-idea-color", note.color || "default");
  article.setAttribute("data-idea-pinned", note.pinned ? "true" : "false");
  article.setAttribute("data-idea-title", note.title || "");
  article.setAttribute("data-idea-body", note.body || "");
  article.setAttribute("data-idea-updated", note.updated_at || "");
  article.setAttribute("data-idea-deleted", note.deleted_at ? "true" : "false");
  var url = ideaPreviewUrl((note.title || "") + "\\n" + (note.body || ""));
  article.setAttribute("data-idea-preview-url", url || "");
  article.setAttribute("data-idea-images", JSON.stringify(images || []));
  article.setAttribute("data-idea-attachments", JSON.stringify(attachments.map(ideaAttachmentJsonNode)));
  article.setAttribute("data-idea-open", "");
  var selectWrap = document.createElement("label");
  selectWrap.className = "idea-card__select-wrap";
  selectWrap.setAttribute("data-idea-select-wrap", "");
  var checkbox = document.createElement("input");
  checkbox.className = "idea-card__select";
  checkbox.type = "checkbox";
  checkbox.setAttribute("data-idea-select", "");
  checkbox.setAttribute("aria-label", "メモを選択");
  selectWrap.appendChild(checkbox);
  article.appendChild(selectWrap);
  var inTrash = (ideaPage() && ideaPage().getAttribute("data-idea-filter") === "trash");
  article.appendChild(ideaCardActionsNode(note, inTrash));
  if (!inTrash) article.appendChild(ideaCardPaletteNode(note));
  article.appendChild(ideaCardTitleNode(note.title));
  var preview = ideaCardPreviewNode(note);
  article.appendChild(ideaCardBodyNode(note.body || ""));
  if (preview !== null) article.appendChild(preview);
  article.appendChild(ideaCardAttachmentsNode(attachments));
  return article;
}
function ideaClosePalettes() {
  Array.prototype.slice.call(document.querySelectorAll("[data-idea-card-palette]")).forEach(function (palette) { palette.hidden = true; });
  Array.prototype.slice.call(document.querySelectorAll("[data-idea-palette]")).forEach(function (button) { button.setAttribute("aria-expanded", "false"); });
}
function ideaSetPinned(card) {
  var id = ideaCardId(card);
  if (!id) return;
  var previous = card.getAttribute("data-idea-pinned") === "true";
  var next = !previous;
  ideaApi("/api/ideas/notes/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify({ pinned: next }),
  }).then(function (note) {
    var active = card.getAttribute("data-idea-deleted") !== "true";
    if (active && previous !== note.pinned) {
      ideaCountValue(previous ? "pinned" : "unpinned", -1);
      ideaCountValue(note.pinned ? "pinned" : "unpinned", 1);
    }
    ideaCardSyncAttrs(card, note);
    if (!ideaCardMatchesView(card)) {
      card.remove();
      ideaUpdateEmptyState();
      ideaSelectionRefresh();
      ideaLayoutMasonry();
      return;
    }
    ideaReorderCards();
  }).catch(function () {});
}
function ideaSetCardColor(card, color) {
  var id = ideaCardId(card);
  if (!id) return;
  ideaApi("/api/ideas/notes/" + encodeURIComponent(id), {
    method: "PATCH",
    body: JSON.stringify({ color: color }),
  }).then(function (note) {
    ideaCardSyncAttrs(card, note);
    ideaClosePalettes();
    if (!ideaCardMatchesView(card)) {
      card.remove();
      ideaUpdateEmptyState();
      ideaSelectionRefresh();
    }
    ideaLayoutMasonry();
  }).catch(function () {});
}
function ideaBulk(body) {
  if (!body || !body.ids || body.ids.length === 0) return Promise.resolve(null);
  return ideaApi("/api/ideas/notes/bulk", { method: "POST", body: JSON.stringify(body) });
}
function ideaSnackbar() { return document.querySelector("[data-idea-snackbar]"); }
function ideaSnackbarHide() {
  if (ideaSnackbarTimer) { clearTimeout(ideaSnackbarTimer); ideaSnackbarTimer = null; }
  ideaUndoAction = null;
  var bar = ideaSnackbar();
  if (bar) bar.hidden = true;
}
function ideaCountValue(name, delta) {
  var element = document.querySelector('[data-idea-count="' + name + '"]');
  if (!element) return;
  var current = Number(element.textContent || "0");
  if (!Number.isFinite(current)) current = 0;
  element.textContent = String(Math.max(0, current + delta));
}
function ideaCountNewNote(note) {
  ideaCountValue("notes", 1);
  ideaCountValue(note.pinned ? "pinned" : "unpinned", 1);
}
function ideaCountTrashCard(card) {
  if (card.getAttribute("data-idea-deleted") === "true") return;
  ideaCountValue("notes", -1);
  ideaCountValue(card.getAttribute("data-idea-pinned") === "true" ? "pinned" : "unpinned", -1);
  ideaCountValue("trash", 1);
}
function ideaCountRestoreCard(card) {
  ideaCountValue("notes", 1);
  ideaCountValue(card.getAttribute("data-idea-pinned") === "true" ? "pinned" : "unpinned", 1);
  ideaCountValue("trash", -1);
}
function ideaCountDeleteCard(card) {
  if (card.getAttribute("data-idea-deleted") === "true") {
    ideaCountValue("trash", -1);
    return;
  }
  ideaCountValue("notes", -1);
  ideaCountValue(card.getAttribute("data-idea-pinned") === "true" ? "pinned" : "unpinned", -1);
}
function ideaRectOverlaps(left, right) {
  return left.left < right.right && left.right > right.left && left.top < right.bottom && left.bottom > right.top;
}
function ideaPositionSnackbar(bar) {
  var topbar = document.querySelector(".topbar");
  var top = topbar ? Math.max(8, Math.round(topbar.getBoundingClientRect().bottom + 4)) : 8;
  bar.style.top = top + "px";
  var targets = [document.querySelector("[data-idea-bulk-bar]")];
  targets.forEach(function (target) {
    if (!target || target.hidden) return;
    var rect = target.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    if (ideaRectOverlaps(bar.getBoundingClientRect(), rect)) {
      bar.style.top = Math.round(rect.bottom + 8) + "px";
    }
  });
}
function ideaRepositionSnackbar() {
  var bar = ideaSnackbar();
  if (!bar || bar.hidden) return;
  ideaPositionSnackbar(bar);
}
function ideaShowSnackbar(message, undo) {
  var bar = ideaSnackbar();
  if (!bar) { ideaUndoAction = undo || null; return; }
  if (ideaSnackbarTimer) clearTimeout(ideaSnackbarTimer);
  var text = bar.querySelector("[data-idea-snackbar-message]");
  if (text) text.textContent = message;
  var button = bar.querySelector("[data-idea-snackbar-undo]");
  if (button) button.hidden = !undo;
  ideaUndoAction = undo || null;
  bar.hidden = false;
  ideaPositionSnackbar(bar);
  ideaSnackbarTimer = setTimeout(function () {
    ideaSnackbarTimer = null;
    ideaSnackbarHide();
  }, 5000);
}
function ideaTrashCards(cards) {
  var list = (cards || []).filter(function (card) { return !!card && !!ideaCardId(card); });
  if (list.length === 0) return Promise.resolve();
  var ids = list.map(ideaCardId);
  var entries = list.map(function (card) {
    return { id: ideaCardId(card), card: card, parent: card.parentNode, nextSibling: card.nextSibling, prevSibling: card.previousSibling };
  });
  return ideaBulk({ ids: ids, action: "trash" }).then(function () {
    entries.forEach(function (entry) {
      ideaCountTrashCard(entry.card);
      entry.card.classList.remove("is-selected");
      var checkbox = entry.card.querySelector("[data-idea-select]");
      if (checkbox) checkbox.checked = false;
      if (entry.card.parentNode) entry.card.remove();
    });
    ideaUpdateEmptyState();
    ideaSelectionRefresh();
    ideaLayoutMasonry();
    ideaShowSnackbar("ゴミ箱へ移動しました", function () {
      return ideaBulk({ ids: ids, action: "restore" }).then(function (notes) {
        var byId = {};
        (notes || []).forEach(function (note) { byId[note.id] = note; });
        entries.forEach(function (entry) {
          if (byId[entry.id]) ideaCardSyncAttrs(entry.card, byId[entry.id]);
          ideaCountRestoreCard(entry.card);
          var parent = entry.parent && entry.parent.isConnected ? entry.parent : ideaEnsureGrid();
          if (entry.nextSibling && entry.nextSibling.parentNode === parent) parent.insertBefore(entry.card, entry.nextSibling);
          else if (entry.prevSibling && entry.prevSibling.parentNode === parent) parent.insertBefore(entry.card, entry.prevSibling.nextSibling);
          else parent.appendChild(entry.card);
          if (typeof ideaBindAttachmentDropZone === "function") ideaBindAttachmentDropZone(entry.card);
        });
        ideaUpdateEmptyState();
        ideaSelectionRefresh();
        ideaLayoutMasonry();
      }).catch(function () {
        ideaShowSnackbar("元に戻せませんでした", null);
      });
    });
  });
}
function ideaRestoreCards(cards) {
  var list = (cards || []).filter(function (card) { return !!card && !!ideaCardId(card); });
  if (list.length === 0) return Promise.resolve();
  var ids = list.map(ideaCardId);
  return ideaBulk({ ids: ids, action: "restore" }).then(function (notes) {
    ideaApplyBulkNotes(list, notes);
    list.forEach(function (card) {
      ideaCountRestoreCard(card);
      card.classList.remove("is-selected");
      var checkbox = card.querySelector("[data-idea-select]");
      if (checkbox) checkbox.checked = false;
      if (card.parentNode) card.remove();
    });
    ideaUpdateEmptyState();
    ideaSelectionRefresh();
    ideaLayoutMasonry();
  });
}
function ideaPurgeCard(card) {
  var id = ideaCardId(card);
  if (!id) return;
  ideaConfirm("このメモを削除しますか？", function () {
    ideaApi("/api/ideas/notes/bulk", { method: "POST", body: JSON.stringify({ ids: [id], action: "purge" }) }).then(function () {
      ideaCountDeleteCard(card);
      card.remove();
      ideaUpdateEmptyState();
      ideaSelectionRefresh();
      ideaLayoutMasonry();
    }).catch(function () {});
  });
}
function ideaRemoveCardImage(linkId, scope) {
  if (!linkId) return;
  ideaConfirm("この画像を削除しますか？", function () {
    ideaApi("/api/ideas/images/" + encodeURIComponent(linkId), { method: "DELETE" }).then(function () {
      var wrap = scope && scope.closest ? scope.closest(".idea-card__image-wrap, .idea-detail__thumb") : null;
      if (wrap) wrap.remove();
      ideaLayoutMasonry();
    }).catch(function () {});
  });
}
function ideaSearchUrl(form) {
  var params = new URLSearchParams();
  form.querySelectorAll('input[type="hidden"]').forEach(function (hidden) {
    if (hidden.name) params.set(hidden.name, hidden.value);
  });
  var input = form.querySelector("[data-idea-search-input]");
  if (input && input.value.trim() !== "") params.set("q", input.value.trim());
  var search = params.toString();
  return search === "" ? "/ideas" : "/ideas?" + search;
}

function initializeIdeaComposerImageInput(composer) {
  var input = composer.querySelector("[data-idea-composer-file]");
  if (input) {
    composer.querySelectorAll("[data-idea-composer-image-add]").forEach(function (add) {
      add.addEventListener("click", function () {
        setIdeaComposerOpen(composer, true);
        ideaGrowComposer(composer);
        input.click();
      });
    });
    input.addEventListener("change", function () {
      var files = input.files ? Array.prototype.slice.call(input.files) : [];
      ideaQueueComposerFiles(composer, files);
      input.value = "";
    });
  }
  var editor = composer.querySelector("[data-idea-composer-editor]");
  if (editor) {
    editor.addEventListener("dragover", function (event) {
      if (!ideaHasFileDrag(event.dataTransfer)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
    });
    editor.addEventListener("drop", function (event) {
      var files = ideaDroppedFiles(event.dataTransfer);
      if (files.length === 0) return;
      event.preventDefault();
      ideaQueueComposerFiles(composer, files);
    });
  }
  composer.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var remove = target.closest("[data-idea-composer-image-remove]");
    if (!remove) return;
    event.preventDefault();
    ideaRemoveComposerImage(composer, remove.getAttribute("data-idea-composer-image-remove") || "");
  });
}
function initializeIdeaComposer(page) {
  var composer = page.querySelector("[data-idea-composer]");
  if (!composer || composer.getAttribute("data-idea-ready") === "true") return;
  composer.setAttribute("data-idea-ready", "true");
  var trigger = composer.querySelector("[data-idea-composer-trigger]");
  if (trigger) trigger.addEventListener("click", function () { setIdeaComposerOpen(composer, true); ideaGrowComposer(composer); });
  var composerTitle = composer.querySelector("[data-idea-composer-title]");
  var composerBody = composer.querySelector("[data-idea-composer-body]");
  var composerEditor = composer.querySelector("[data-idea-body-editor]");
  var onInput = function () {
    ideaGrowComposer(composer);
    if (composer.__mkComposing === true) return;
    ideaComposerScheduleSave(composer);
  };
  if (composerTitle) composerTitle.addEventListener("input", onInput);
  if (composerBody) composerBody.addEventListener("input", onInput);
  if (composerEditor) composerEditor.addEventListener("input", onInput);
  [composerTitle, composerEditor].forEach(function (field) {
    if (!field) return;
    field.addEventListener("compositionstart", function () { composer.__mkComposing = true; });
    field.addEventListener("compositionend", function () { composer.__mkComposing = false; onInput(); });
  });
  var close = composer.querySelector("[data-idea-composer-close]");
  if (close) close.addEventListener("click", function () { ideaComposerClose(composer); });
  var discard = composer.querySelector("[data-idea-composer-discard]");
  if (discard) discard.addEventListener("click", function () { ideaComposerDiscard(composer); });
  var retry = composer.querySelector("[data-idea-composer-retry]");
  if (retry) {
    retry.addEventListener("click", function () {
      retry.hidden = true;
      ideaShowComposerError(composer, "");
      ideaComposerEnqueue(composer, function () { return ideaComposerPersist(composer); });
    });
  }
  var pin = composer.querySelector("[data-idea-composer-pin]");
  if (pin) {
    pin.addEventListener("click", function () {
      setIdeaComposerPinned(composer, !ideaComposerPinned(composer));
      ideaComposerScheduleSave(composer);
    });
  }
  var paletteButton = composer.querySelector("[data-idea-composer-palette]");
  if (paletteButton) {
    paletteButton.addEventListener("click", function () {
      var menu = composer.querySelector("[data-idea-composer-palette-menu]");
      if (!menu) return;
      var willOpen = menu.hidden;
      menu.hidden = !willOpen;
      paletteButton.setAttribute("aria-expanded", willOpen ? "true" : "false");
    });
  }
  composer.querySelectorAll("[data-idea-composer-color]").forEach(function (button) {
    button.addEventListener("click", function () {
      selectIdeaComposerColor(composer, button.getAttribute("data-idea-composer-color") || "default");
      closeIdeaComposerPalette(composer);
      ideaComposerScheduleSave(composer);
    });
  });
  var closePaletteOutside = function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("[data-idea-composer-palette], [data-idea-composer-palette-menu]")) return;
    closeIdeaComposerPalette(composer);
  };
  composer.addEventListener("click", closePaletteOutside);
  document.addEventListener("click", closePaletteOutside);
  composer.addEventListener("keydown", function (event) {
    if (!(event.ctrlKey || event.metaKey) || event.key !== "Enter") return;
    event.preventDefault();
    ideaComposerClose(composer);
  });
  initializeIdeaComposerImageInput(composer);
}
function initializeIdeaSideNew(page) {
  var button = page.querySelector("[data-idea-side-new]");
  if (!button) return;
  button.addEventListener("click", function () {
    var composer = page.querySelector("[data-idea-composer]");
    if (composer) setIdeaComposerOpen(composer, true);
  });
}
function ideaSetSidebarOpen(open) {
  var page = ideaPage();
  if (!page) return;
  page.classList.toggle("is-sidebar-open", open);
  var toggle = document.querySelector("[data-idea-sidebar-toggle]");
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
  var sidebar = page.querySelector("[data-idea-sidebar]");
  if (sidebar) sidebar.classList.toggle("is-open", open);
  var backdrop = page.querySelector("[data-idea-sidebar-backdrop]");
  if (backdrop) backdrop.hidden = !open;
  if (open) {
    var close = page.querySelector("[data-idea-sidebar-close]");
    if (close) close.focus();
  }
}
function ideaSelectedCards() {
  return Array.prototype.slice.call(document.querySelectorAll(".idea-card.is-selected"));
}
function ideaSelectionRefresh() {
  var selected = ideaSelectedCards();
  var page = ideaPage();
  var selecting = selected.length > 0;
  if (page) page.classList.toggle("is-selecting", selecting);
  document.body.classList.toggle("is-idea-selecting", selecting);
  var bar = document.querySelector("[data-idea-bulk-bar]");
  if (!bar) return;
  bar.hidden = !selecting;
  var count = bar.querySelector("[data-idea-bulk-count]");
  if (count) count.textContent = selected.length + " 件選択";
}
function ideaSelectionClear() {
  ideaSelectedCards().forEach(function (card) {
    card.classList.remove("is-selected");
    var checkbox = card.querySelector("[data-idea-select]");
    if (checkbox) checkbox.checked = false;
  });
  ideaSelectionRefresh();
}
function ideaCardSetSelected(card, selected) {
  card.classList.toggle("is-selected", selected);
  var checkbox = card.querySelector("[data-idea-select]");
  if (checkbox) checkbox.checked = selected;
  ideaSelectionRefresh();
}
function ideaCancelLongPress() {
  if (ideaLongPressTimer) { clearTimeout(ideaLongPressTimer); ideaLongPressTimer = null; }
}
function ideaSearchApply(page, form) {
  var currentPage = ideaPage();
  if (!currentPage) return;
  page = currentPage;
  var url = ideaSearchUrl(form);
  try { history.replaceState(null, "", url); } catch (error) {}
  var seq = (document.__ideaSearchSeq || 0) + 1;
  document.__ideaSearchSeq = seq;
  fetch(url, { headers: { "HX-Request": "true" } }).then(function (response) {
    if (!response.ok) throw new Error("search failed");
    return response.text();
  }).then(function (html) {
    if (document.__ideaSearchSeq !== seq) return;
    if (ideaPage() !== page) return;
    ideaSwapResults(page, html);
  }).catch(function () {});
}
function ideaSyncSearchClear(form, query) {
  var clear = form.querySelector("[data-idea-search-clear]");
  if ((query || "").trim() === "") {
    if (clear) clear.remove();
    return;
  }
  if (!clear) {
    clear = document.createElement("a");
    clear.className = "idea-search__clear";
    clear.setAttribute("aria-label", "検索を解除");
    clear.setAttribute("data-idea-search-clear", "");
    clear.textContent = "×";
    form.appendChild(clear);
  }
  var filter = form.querySelector('input[name="filter"]');
  var value = filter ? filter.value : "notes";
  clear.setAttribute("href", "/ideas?filter=" + encodeURIComponent(value));
}
function ideaSwapResults(page, html) {
  var temp = document.createElement("div");
  temp.innerHTML = html;
  var next = temp.querySelector("[data-idea-page]");
  if (!next) return false;
  var nextGrid = next.querySelector("[data-idea-grid]");
  var currentGrid = page.querySelector("[data-idea-grid]");
  if (nextGrid && currentGrid) currentGrid.replaceWith(nextGrid);
  var composer = page.querySelector("[data-idea-composer]");
  if (composer && composer.getAttribute("data-idea-composer-open") === "true" && composer.__mkNoteId) {
    var draftCard = page.querySelector('.idea-card[data-idea-id="' + composer.__mkNoteId + '"]');
    if (draftCard) draftCard.remove();
  }
  var currentEmpty = page.querySelector("[data-idea-empty]");
  if (currentEmpty) currentEmpty.remove();
  var nextEmpty = next.querySelector("[data-idea-empty]");
  var grid = page.querySelector("[data-idea-grid]");
  if (nextEmpty && grid && grid.parentNode) grid.parentNode.insertBefore(nextEmpty, grid.nextSibling);
  var currentFilters = page.querySelector(".idea-filters");
  var nextFilters = next.querySelector(".idea-filters");
  if (currentFilters && nextFilters) currentFilters.replaceWith(nextFilters);
  if (composer && composer.getAttribute("data-idea-composer-open") === "true" && composer.__mkNoteId) {
    var draftPinned = composer.__mkSavedNote ? composer.__mkSavedNote.pinned === true : ideaComposerPinned(composer);
    ideaCountValue("notes", -1);
    ideaCountValue(draftPinned ? "pinned" : "unpinned", -1);
  }
  var nextQuery = next.getAttribute("data-idea-query") || "";
  var form = document.querySelector("[data-idea-search]");
  if (form) ideaSyncSearchClear(form, nextQuery);
  page.setAttribute("data-idea-query", nextQuery);
  initializeIdeaAttachmentDrops(page);
  ideaUpdateEmptyState();
  ideaLayoutMasonry();
  ideaSelectionRefresh();
  return true;
}
function ideaSearchCancelTimer(page) {
  if (page && page.__ideaSearchTimer) {
    clearTimeout(page.__ideaSearchTimer);
    page.__ideaSearchTimer = null;
  }
}
function initializeIdeaSearch(page) {
  var form = document.querySelector("[data-idea-search]");
  if (!form || form.getAttribute("data-idea-search-ready") === "true") return;
  form.setAttribute("data-idea-search-ready", "true");
  var input = form.querySelector("[data-idea-search-input]");
  if (!input) return;
  form.__ideaSearchTimer = null;
  var clearTimer = function () {
    if (form.__ideaSearchTimer) {
      clearTimeout(form.__ideaSearchTimer);
      form.__ideaSearchTimer = null;
    }
    ideaSearchCancelTimer(ideaPage() || page);
  };
  var schedule = function () {
    document.__ideaSearchSeq = (document.__ideaSearchSeq || 0) + 1;
    clearTimer();
    form.__ideaSearchTimer = setTimeout(function () {
      form.__ideaSearchTimer = null;
      ideaSearchApply(ideaPage() || page, form);
    }, 200);
    var activePage = ideaPage() || page;
    activePage.__ideaSearchTimer = form.__ideaSearchTimer;
  };
  input.addEventListener("input", function (event) {
    if (event && event.isComposing) return;
    if (form.__ideaComposing === true) return;
    schedule();
  });
  input.addEventListener("compositionstart", function () {
    form.__ideaComposing = true;
    document.__ideaSearchSeq = (document.__ideaSearchSeq || 0) + 1;
    clearTimer();
  });
  input.addEventListener("compositionend", function () {
    form.__ideaComposing = false;
    schedule();
  });
  form.addEventListener("submit", function (event) {
    event.preventDefault();
    if (form.__ideaComposing === true) return;
    clearTimer();
    ideaSearchApply(page, form);
  });
  form.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var clear = target.closest("[data-idea-search-clear]");
    if (!clear) return;
    event.preventDefault();
    input.value = "";
    document.__ideaSearchSeq = (document.__ideaSearchSeq || 0) + 1;
    clearTimer();
    ideaSearchApply(page, form);
  });
}
function initializeIdeaSelection(page) {
  page.addEventListener("change", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var checkbox = target.closest("[data-idea-select]");
    if (!checkbox) return;
    var card = checkbox.closest(".idea-card[data-idea-id]");
    if (!card) return;
    ideaCardSetSelected(card, checkbox.checked);
  });
  page.addEventListener("pointerdown", function (event) {
    if (event.button !== undefined && event.button !== 0) return;
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("button, a, input, select, textarea, summary, label, [contenteditable]")) return;
    var card = target.closest(".idea-card[data-idea-id]");
    if (!card) return;
    ideaCancelLongPress();
    ideaLongPressTimer = setTimeout(function () {
      ideaLongPressTimer = null;
      ideaCardSetSelected(card, true);
      card.__ideaLongPress = true;
    }, 500);
    var cancel = function () {
      ideaCancelLongPress();
      document.removeEventListener("pointerup", cancel);
      document.removeEventListener("pointercancel", cancel);
      document.removeEventListener("pointermove", cancel);
    };
    document.addEventListener("pointerup", cancel);
    document.addEventListener("pointercancel", cancel);
    document.addEventListener("pointermove", cancel);
  });
}
function initializeIdeaKeyboard(page) {
  if (document.__ideaKeyboardReady === true) return;
  document.__ideaKeyboardReady = true;
  document.addEventListener("keydown", function (event) {
    var current = ideaPage();
    if (!current) return;
    if (event.defaultPrevented) return;
    if (event.key === "Escape" && document.querySelector(".matrix-modal")) return;
    var detail = ideaDetail();
    if (event.key === "Escape") {
      if (detail && detail.hidden === false) {
        event.preventDefault();
        ideaDetailClose();
        return;
      }
      if (current.classList.contains("is-sidebar-open")) {
        event.preventDefault();
        ideaSetSidebarOpen(false);
        return;
      }
      return;
    }
    if (detail && detail.hidden === false) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    var target = event.target;
    if (target && target.isContentEditable) return;
    if (target && target.closest && target.closest("input, textarea, select, [data-description-editor]")) return;
    if (event.key === "/") {
      event.preventDefault();
      var input = document.querySelector("[data-idea-search-input]");
      if (input) {
        input.focus();
        if (typeof input.select === "function") input.select();
      }
      return;
    }
    if (event.key === "n") {
      event.preventDefault();
      var composer = current.querySelector("[data-idea-composer]");
      if (!composer) return;
      setIdeaComposerOpen(composer, true);
      ideaGrowComposer(composer);
      var title = composer.querySelector("[data-idea-composer-title]");
      if (title) title.focus();
    }
  });
}
function ideaApplyBulkNotes(cards, notes) {
  var byId = {};
  (notes || []).forEach(function (note) { byId[note.id] = note; });
  cards.forEach(function (card) {
    var note = byId[ideaCardId(card)];
    if (!note) return;
    var previous = card.getAttribute("data-idea-pinned") === "true";
    var active = card.getAttribute("data-idea-deleted") !== "true";
    if (active && previous !== note.pinned) {
      ideaCountValue(previous ? "pinned" : "unpinned", -1);
      ideaCountValue(note.pinned ? "pinned" : "unpinned", 1);
    }
    ideaCardSyncAttrs(card, note);
  });
}
function initializeIdeaActions() {
  if (document.__ideaActionsReady === true) return;
  document.__ideaActionsReady = true;
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var card = target.closest("[data-idea-id]");
    if (card && card.__ideaLongPress) return;
    if (target.closest("[data-idea-sidebar-close]") || target.closest("[data-idea-sidebar-backdrop]")) {
      event.preventDefault();
      ideaSetSidebarOpen(false);
      return;
    }
    var undo = target.closest("[data-idea-snackbar-undo]");
    if (undo) {
      event.preventDefault();
      var action = ideaUndoAction;
      ideaSnackbarHide();
      if (action) action();
      return;
    }
    var bulkClear = target.closest("[data-idea-bulk-clear]");
    if (bulkClear) { event.preventDefault(); ideaSelectionClear(); return; }
    var bulkRestore = target.closest("[data-idea-bulk-restore]");
    if (bulkRestore) {
      event.preventDefault();
      var restoreCards = ideaSelectedCards();
      if (restoreCards.length === 0) return;
      ideaRestoreCards(restoreCards).then(ideaSelectionClear).catch(function () {});
      return;
    }
    var bulkPurge = target.closest("[data-idea-bulk-purge]");
    if (bulkPurge) {
      event.preventDefault();
      var purgeCards = ideaSelectedCards();
      if (purgeCards.length === 0) return;
      ideaConfirm("このメモを削除しますか？", function () {
        ideaBulk({ ids: purgeCards.map(ideaCardId), action: "purge" }).then(function () {
          purgeCards.forEach(function (item) {
            ideaCountDeleteCard(item);
            item.remove();
          });
          ideaSelectionClear();
          ideaUpdateEmptyState();
          ideaLayoutMasonry();
        }).catch(function () {});
      });
      return;
    }
    var bulkTrash = target.closest("[data-idea-bulk-trash]");
    if (bulkTrash) {
      event.preventDefault();
      var trashCards = ideaSelectedCards();
      if (trashCards.length === 0) return;
      ideaTrashCards(trashCards).then(function () { ideaSelectionClear(); }).catch(function () {
        ideaShowSnackbar("移動できませんでした", null);
      });
      return;
    }
    var bulkColor = target.closest("[data-idea-bulk-color]");
    if (bulkColor) {
      event.preventDefault();
      var colorCards = ideaSelectedCards();
      if (colorCards.length === 0) return;
      ideaBulk({ ids: colorCards.map(ideaCardId), action: "color", color: bulkColor.getAttribute("data-idea-bulk-color") || "default" }).then(function (notes) {
        ideaApplyBulkNotes(colorCards, notes);
        colorCards.forEach(function (item) { if (!ideaCardMatchesView(item)) item.remove(); });
        ideaSelectionClear();
        ideaUpdateEmptyState();
        ideaLayoutMasonry();
      }).catch(function () {});
      return;
    }
    var bulkPin = target.closest("[data-idea-bulk-pin]");
    if (bulkPin) {
      event.preventDefault();
      var pinCards = ideaSelectedCards();
      if (pinCards.length === 0) return;
      var allPinned = pinCards.every(function (item) { return item.getAttribute("data-idea-pinned") === "true"; });
      ideaBulk({ ids: pinCards.map(ideaCardId), action: "pin", pinned: !allPinned }).then(function (notes) {
        ideaApplyBulkNotes(pinCards, notes);
        pinCards.forEach(function (item) { if (!ideaCardMatchesView(item)) item.remove(); });
        ideaReorderCards();
        ideaSelectionClear();
        ideaUpdateEmptyState();
        ideaLayoutMasonry();
      }).catch(function () {});
      return;
    }
    var attachmentRemove = target.closest("[data-idea-attachment-remove]");
    if (attachmentRemove) {
      event.preventDefault();
      var scope = attachmentRemove.closest("[data-idea-detail]") || attachmentRemove.closest("[data-idea-id]");
      ideaAttachmentRemove(scope, attachmentRemove.getAttribute("data-idea-attachment-remove") || "");
      return;
    }
    var imageRemove = target.closest("[data-idea-image-remove]");
    if (imageRemove) {
      event.preventDefault();
      ideaRemoveCardImage(imageRemove.getAttribute("data-idea-image-remove") || "", imageRemove);
      return;
    }
    if (card && target.closest("[data-idea-pin]")) { event.preventDefault(); ideaSetPinned(card); return; }
    var paletteButton = target.closest("[data-idea-palette]");
    if (paletteButton && card) {
      event.preventDefault();
      var palette = card.querySelector("[data-idea-card-palette]");
      var willOpen = palette ? palette.hidden : false;
      ideaClosePalettes();
      if (palette) palette.hidden = !willOpen;
      paletteButton.setAttribute("aria-expanded", willOpen ? "true" : "false");
      return;
    }
    var colorButton = target.closest("[data-idea-card-color]");
    if (colorButton && card) {
      event.preventDefault();
      ideaSetCardColor(card, colorButton.getAttribute("data-idea-card-color") || "default");
      return;
    }
    var trashButton = target.closest("[data-idea-card-trash]");
    if (trashButton && card) {
      event.preventDefault();
      var trashMore = card.querySelector("[data-idea-card-more]");
      if (trashMore) trashMore.removeAttribute("open");
      var singleId = ideaCardId(card);
      ideaTrashCards([card]).then(function () {
        if (singleId) ideaSelectionRefresh();
      }).catch(function () {
        ideaShowSnackbar("移動できませんでした", null);
      });
      return;
    }
    var restoreButton = target.closest("[data-idea-card-restore]");
    if (restoreButton && card) {
      event.preventDefault();
      var restoreMore = card.querySelector("[data-idea-card-more]");
      if (restoreMore) restoreMore.removeAttribute("open");
      ideaRestoreCards([card]).catch(function () {});
      return;
    }
    var purgeButton = target.closest("[data-idea-card-purge]");
    if (purgeButton && card) {
      event.preventDefault();
      var purgeMore = card.querySelector("[data-idea-card-more]");
      if (purgeMore) purgeMore.removeAttribute("open");
      ideaPurgeCard(card);
      return;
    }
    if (!target.closest("[data-idea-palette], [data-idea-card-palette]")) ideaClosePalettes();
  });
}
var IDEA_PENDING_PREFIX = "pending-";
var ideaPasteSequence = 0;
/** アップロード完了まで本文に置く仮トークン。 */
function ideaPendingToken() {
  ideaPasteSequence += 1;
  return "![](" + IDEA_PENDING_PREFIX + String(Date.now()) + "-" + String(ideaPasteSequence) + ")";
}
function ideaInsertErrorMessage(error) {
  return "（画像を挿入できませんでした: " + (error && error.message ? error.message : "不明") + "）";
}
/** execCommand は Ctrl+Z で戻せる挿入になる。使えない環境では setRangeText へ落とす。 */
/** WYSIWYG 本文の値（画像はトークン文字列）を共通スクリプトから取る。 */
function ideaEditorText(editor) {
  if (typeof descriptionEditorValue === "function") return descriptionEditorValue(editor);
  return editor.innerText.replace(/\\n$/, "");
}
/** 改行を保ったテキストノードを作る（Markdown の整形はしない）。 */
function ideaBodyTextNode(text) {
  var fragment = document.createDocumentFragment();
  var lines = String(text).split("\\n");
  lines.forEach(function (line, index) {
    if (index > 0) fragment.appendChild(document.createElement("br"));
    if (line !== "") fragment.appendChild(document.createTextNode(line));
  });
  return fragment;
}
/** 画像トークンの直前にある Markdown の前置き（感嘆符・角括弧・丸括弧）を落とす。 */
function ideaBodyStripImagePrefix(text) {
  var trimmed = text.replace(/\\s+$/, "");
  if (trimmed.charAt(trimmed.length - 1) !== "(") return text;
  var open = trimmed.lastIndexOf("![");
  if (open < 0) return text;
  if (trimmed.charAt(open + 2) !== "]") return text;
  return text.slice(0, open) + text.slice(trimmed.length);
}
var IDEA_BODY_IMAGE_SRC = /\\/api\\/(?:images|attachments)\\/[0-9A-Za-z_-]+/g;
/**
 * 本文を本文エディタへ描画する。テキストは素のまま、画像トークンだけ <img> にする
 * （Markdown の見出し・強調・リンク化はしない）。
 */
function ideaEditorRender(editor, text) {
  if (!editor) return Promise.resolve();
  var value = text === undefined || text === null ? "" : String(text);
  var fragment = document.createDocumentFragment();
  var pattern = new RegExp(IDEA_BODY_IMAGE_SRC.source, "g");
  var last = 0;
  var match = pattern.exec(value);
  while (match !== null) {
    fragment.appendChild(ideaBodyTextNode(ideaBodyStripImagePrefix(value.slice(last, match.index))));
    var src = match[0];
    var image = document.createElement("img");
    image.setAttribute("src", src);
    image.setAttribute("alt", "");
    image.setAttribute("loading", "lazy");
    image.setAttribute("decoding", "async");
    image.setAttribute("data-token", "![](" + src + ")");
    fragment.appendChild(image);
    last = match.index + src.length;
    if (value.charAt(last) === ")") last += 1;
    match = pattern.exec(value);
  }
  fragment.appendChild(ideaBodyTextNode(value.slice(last)));
  editor.innerHTML = "";
  editor.appendChild(fragment);
  if (typeof syncDescriptionEditor === "function") syncDescriptionEditor(editor);
  return Promise.resolve();
}
function ideaInsertText(field, text) {
  if (field && field.isContentEditable) {
    var before = field.textContent || "";
    field.focus();
    var selection = window.getSelection();
    if (!selection || selection.rangeCount === 0 || !field.contains(selection.anchorNode)) {
      var range = document.createRange();
      range.selectNodeContents(field);
      range.collapse(false);
      if (selection) { selection.removeAllRanges(); selection.addRange(range); }
    }
    var typed = false;
    try { typed = document.execCommand("insertText", false, text); } catch (error) { typed = false; }
    // execCommand は選択が無いと true を返しつつ何も入れないことがあるため、結果で判定する。
    if (!typed || (field.textContent || "") === before) {
      var current = window.getSelection();
      var live = current && current.rangeCount > 0 ? current.getRangeAt(0) : null;
      if (live && field.contains(live.startContainer)) {
        live.deleteContents();
        live.insertNode(document.createTextNode(text));
      } else {
        field.appendChild(document.createTextNode(text));
      }
    }
    if (typeof syncDescriptionEditor === "function") syncDescriptionEditor(field);
    return;
  }
  if (!field) return;
  var before = field.value;
  var start = typeof field.selectionStart === "number" ? field.selectionStart : before.length;
  var end = typeof field.selectionEnd === "number" ? field.selectionEnd : start;
  field.focus();
  if (field.selectionStart !== start || field.selectionEnd !== end) field.setSelectionRange(start, end);
  var inserted = false;
  try { inserted = document.execCommand("insertText", false, text); } catch (error) { inserted = false; }
  if (!inserted || field.value === before) field.setRangeText(text, start, end, "end");
}
/** 仮トークンを実 URL へ置き換える。置換は undo の対象外でよく、キャレットは画像トークンの直後へ置く。 */
function ideaInsertReplace(field, token, replacement) {
  if (!field) return false;
  if (field.isContentEditable) {
    var text = ideaEditorText(field);
    if (text.indexOf(token) < 0) return false;
    var next = text.split(token).join(replacement);
    return ideaEditorRender(field, next).then(function () {
      if (typeof syncDescriptionEditor === "function") syncDescriptionEditor(field);
      return true;
    });
  }
  var index = field.value.indexOf(token);
  if (index < 0) return false;
  var caret = typeof field.selectionStart === "number" ? field.selectionStart : index;
  field.setRangeText(replacement, index, index + token.length, "preserve");
  var next = caret;
  if (caret >= index + token.length) next = caret + replacement.length - token.length;
  else if (caret > index) next = index + replacement.length;
  field.setSelectionRange(next, next);
  return true;
}
/** 貼り付け先が本文 textarea のときだけ、その本文欄と所属（composer / detail）を返す。 */
function ideaPasteField(event) {
  var target = event.target;
  if (!target || !target.closest) return null;
  if (target.closest("[data-idea-body-editor]")) {
    var editorRoot = target.closest("[data-idea-body-editor]");
    var composerRoot = editorRoot.closest("[data-idea-composer]");
    if (composerRoot) return { field: editorRoot, composer: composerRoot, detail: null };
    var detailRoot = editorRoot.closest("[data-idea-detail]");
    if (!detailRoot || detailRoot.hidden !== false) return null;
    return { field: editorRoot, composer: null, detail: detailRoot };
  }
  if (target.closest("[data-idea-composer-body]")) {
    var composer = target.closest("[data-idea-composer]");
    return composer ? { field: target, composer: composer, detail: null } : null;
  }
  if (target.closest("[data-idea-detail-body]")) {
    var root = target.closest("[data-idea-detail]");
    if (!root || root.hidden !== false) return null;
    return { field: target, composer: null, detail: root };
  }
  return null;
}
function ideaPasteIsImage(file) { return ideaAttachmentKindOf(file) === "image"; }
/** 詳細ダイアログは note があるので即アップロードし、完了後に仮トークンを実 URL へ置き換える。 */
function ideaPasteDetailImages(root, field, images) {
  var noteId = ideaAttachmentNoteId(root);
  images.forEach(function (file) {
    var token = ideaPendingToken();
    ideaInsertText(field, token);
    ideaGrowDetail(root);
    ideaPrepareAttachment(file).then(function (prepared) {
      return ideaUploadAttachment(noteId, prepared, null);
    }).then(function (attachment) {
      return Promise.resolve(ideaInsertReplace(field, token, "![](" + attachment.url + ")")).then(function () {
        ideaGrowDetail(root);
        ideaDetailSave(root);
      });
    }).catch(function (error) {
      // 失敗した仮トークンだけをエラー文言へ置き換え、本文の他の部分はそのまま残す。
      ideaInsertReplace(field, token, ideaInsertErrorMessage(error));
      ideaGrowDetail(root);
      ideaDetailSave(root);
      ideaDetailError(root, "画像を挿入できませんでした。");
    });
  });
}
/** 本文へ画像を挿入できたら true。 */
function ideaPasteIntoBody(target, images) {
  if (target.composer) { ideaQueueComposerInlineFiles(target.composer, target.field, images); return true; }
  if (!target.detail || ideaAttachmentNoteId(target.detail) === "") return false;
  ideaPasteDetailImages(target.detail, target.field, images);
  return true;
}
/** 画像以外のファイルと、本文以外への貼り付けは従来どおり添付欄へ入れる。 */
function ideaPasteAttachments(page, files) {
  if (files.length === 0) return false;
  var root = ideaDetail();
  if (root && root.hidden === false) {
    ideaAttachFiles(root, ideaAttachmentNoteId(root), files);
    return true;
  }
  var active = document.activeElement;
  var activeCard = active && active.closest ? active.closest("[data-idea-id]") : null;
  if (activeCard) {
    ideaAttachFiles(activeCard, ideaCardId(activeCard) || "", files);
    return true;
  }
  var composer = page.querySelector("[data-idea-composer]");
  if (composer && composer.getAttribute("data-idea-composer-open") === "true") {
    ideaQueueComposerFiles(composer, files);
    return true;
  }
  return false;
}
function initializeIdeaPaste(page) {
  if (document.__ideaPasteReady === true) return;
  document.__ideaPasteReady = true;
  document.addEventListener("paste", function (event) {
    var files = ideaDroppedFiles(event.clipboardData);
    if (files.length === 0) return;
    var currentPage = ideaPage();
    if (!currentPage) return;
    var images = files.filter(ideaPasteIsImage);
    var others = files.filter(function (file) { return !ideaPasteIsImage(file); });
    var target = ideaPasteField(event);
    // 画像の貼り付けは本文のカーソル位置へ入れる。画像以外は添付欄へ回す。
    if (target && images.length > 0 && ideaPasteIntoBody(target, images)) {
      event.preventDefault();
      ideaPasteAttachments(currentPage, others);
      return;
    }
    if (!ideaPasteAttachments(currentPage, files)) return;
    event.preventDefault();
  });
}
var IDEA_COMPOSER_MAX_ROWS = 12;
function ideaAutoGrow(field, maxRows) {
  if (!field) return;
  var style = window.getComputedStyle(field);
  var line = parseFloat(style.lineHeight);
  if (!line || Number.isNaN(line)) line = parseFloat(style.fontSize) * 1.5 || 20;
  var cap = maxRows > 0 ? Math.round(line * maxRows) : 0;
  field.style.height = "auto";
  var next = field.scrollHeight;
  if (cap > 0 && next > cap) next = cap;
  field.style.height = next + "px";
  field.style.overflowY = cap > 0 && field.scrollHeight > cap ? "auto" : "hidden";
}
function ideaGrowDetail(root) {
  var body = ideaDetailField(root, "body");
  if (!body) return;
  var scroll = ideaDetailField(root, "scroll");
  // Auto-grow momentarily collapses the textarea: keep the dialog scroll anchored.
  var savedScrollTop = scroll ? scroll.scrollTop : 0;
  ideaAutoGrow(body, 0);
  if (scroll && scroll.scrollTop !== savedScrollTop) scroll.scrollTop = savedScrollTop;
}
function ideaDetail() { return document.querySelector("[data-idea-detail]"); }
function ideaDetailField(root, name) { return root.querySelector("[data-idea-detail-" + name + "]"); }
function ideaDetailCard(root) {
  var id = root.getAttribute("data-idea-note-id") || "";
  return id === "" ? null : document.querySelector('.idea-card[data-idea-id="' + id + '"]');
}
function ideaDetailError(root, message) {
  var error = ideaDetailField(root, "error");
  if (!error) return;
  error.textContent = message;
  error.hidden = message === "";
}
function ideaDetailSetColor(root, color) {
  var dialog = ideaDetailField(root, "dialog");
  if (dialog) dialog.setAttribute("data-idea-color", color);
  root.querySelectorAll("[data-idea-detail-color]").forEach(function (button) {
    button.setAttribute("aria-pressed", button.getAttribute("data-idea-detail-color") === color ? "true" : "false");
  });
}
function ideaDetailRenderImages(root, card) {
  var box = ideaDetailField(root, "images");
  if (!box) return;
  box.textContent = "";
  if (card === null) return;
  var raw = card.getAttribute("data-idea-images") || "[]";
  var images = [];
  try { images = JSON.parse(raw); } catch (error) { images = []; }
  images.forEach(function (image) {
    var wrap = document.createElement("span");
    wrap.className = "idea-detail__thumb";
    var img = document.createElement("img");
    img.src = image.src;
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    var remove = document.createElement("button");
    remove.type = "button";
    remove.textContent = "×";
    remove.setAttribute("aria-label", "画像を削除");
    remove.addEventListener("click", function () { ideaRemoveCardImage(image.link, remove); });
    wrap.appendChild(img);
    wrap.appendChild(remove);
    box.appendChild(wrap);
  });
}
// サーバ側 splitDescription と同じ区切りで、自動保存後のカード本文も描き直す。
var IDEA_BODY_PATTERN = /!\\[\\]\\(\\s*(\\/api\\/(?:images|attachments)\\/[0-9A-Za-z_-]+)\\s*\\)|\\/api\\/(?:images|attachments)\\/[0-9A-Za-z_-]+|https?:\\/\\/[^\\s<>]+/g;
var IDEA_BODY_TRAILING = ".,!?;:";
function ideaBodyImagePath(value) {
  return value.indexOf("/api/images/") === 0 || value.indexOf("/api/attachments/") === 0;
}
function ideaBodyBoundary(character) {
  return character === undefined || character === "" || /[\\s<>]/.test(character);
}
function ideaBodyDisplayUrl(url) {
  try { return decodeURI(url); } catch (error) { return url; }
}
function ideaBodySegments(body) {
  var text = body || "";
  var segments = [];
  var cursor = 0;
  var match;
  IDEA_BODY_PATTERN.lastIndex = 0;
  while ((match = IDEA_BODY_PATTERN.exec(text)) !== null) {
    var matched = match[0];
    var start = match.index;
    if (start > cursor) segments.push({ text: text.slice(cursor, start) });
    var image = match[1] || (ideaBodyImagePath(matched) ? matched : "");
    if (image !== "") {
      segments.push({ text: image, src: image });
      cursor = start + matched.length;
      continue;
    }
    var end = start + matched.length;
    while (!ideaBodyBoundary(text.charAt(end))) end += 1;
    var rawUrl = text.slice(start, end);
    var url = rawUrl;
    while (url.length > 0 && IDEA_BODY_TRAILING.indexOf(url.charAt(url.length - 1)) !== -1) url = url.slice(0, -1);
    if (url === "") {
      segments.push({ text: rawUrl });
    } else {
      segments.push({ text: ideaBodyDisplayUrl(url), href: url });
      if (url.length < rawUrl.length) segments.push({ text: rawUrl.slice(url.length) });
    }
    cursor = start + rawUrl.length;
  }
  if (cursor < text.length) segments.push({ text: text.slice(cursor) });
  return segments;
}
function ideaCardBodyNode(body) {
  var node = document.createElement("p");
  node.className = "idea-card__body";
  ideaBodySegments(body).forEach(function (segment) {
    if (segment.src) {
      var image = document.createElement("img");
      image.className = "idea-card__image";
      image.src = segment.src;
      image.setAttribute("data-token", "![](" + segment.src + ")");
      image.alt = "";
      image.loading = "lazy";
      image.decoding = "async";
      node.appendChild(image);
      return;
    }
    if (segment.href) {
      var link = document.createElement("a");
      link.className = "idea-card__link";
      link.href = segment.href;
      link.target = "_blank";
      link.rel = "noopener noreferrer nofollow";
      link.setAttribute("data-initial-text", segment.text);
      link.textContent = segment.text;
      node.appendChild(link);
      return;
    }
    node.appendChild(document.createTextNode(segment.text));
  });
  return node;
}
function ideaDetailApply(root, note) {
  var card = ideaDetailCard(root);
  if (card !== null) {
    ideaCardSyncAttrs(card, note);
    var title = card.querySelector(".idea-card__title");
    if (title) title.textContent = note.title || "";
    var body = card.querySelector(".idea-card__body");
    if (body) {
      var next = ideaCardBodyNode(note.body);
      if (body.parentNode) body.parentNode.replaceChild(next, body);
    }
    ideaCardSyncPreviewFromNote(card, note);
    if (!ideaCardMatchesView(card)) {
      card.remove();
      ideaUpdateEmptyState();
      ideaSelectionRefresh();
    } else {
      ideaReorderCards();
    }
    ideaLayoutMasonry();
  }
  ideaDetailSetColor(root, note.color);
  var pin = ideaDetailField(root, "pin");
  if (pin) pin.setAttribute("aria-pressed", note.pinned ? "true" : "false");
}
function ideaDetailPatch(root, body) {
  var id = root.getAttribute("data-idea-note-id");
  if (!id) return null;
  return ideaApi("/api/ideas/notes/" + encodeURIComponent(id), { method: "PATCH", body: JSON.stringify(body) });
}
function ideaDetailSave(root) {
  if (root.getAttribute("data-idea-detail-mode") === "trash") return Promise.resolve();
  var title = ideaDetailField(root, "title");
  var body = ideaDetailField(root, "body");
  if (!title || !body) return;
  var editor = root.querySelector("[data-idea-body-editor]");
  var bodyValue = editor && typeof descriptionEditorValue === "function" ? descriptionEditorValue(editor) : body.value;
  body.value = bodyValue;
  return ideaDetailPatch(root, { title: title.value.trim(), body: bodyValue })
    .then(function (note) {
      ideaDetailError(root, "");
      ideaDetailApply(root, note);
    })
    .catch(function () { ideaDetailError(root, "保存に失敗しました。"); });
}
function ideaPreviewUrl(text) {
  var match = /https?:\\/\\/[^\\s<>"')]+/.exec(text || "");
  return match ? match[0] : null;
}
// 詳細を開いたときにプレビューが無ければ、本文の URL から自動で取得する。
function ideaDetailFetchPreview(card) {
  return ideaCardRequestPreview(card, false);
}
function ideaDetailFocusable(root) {
  var dialog = ideaDetailField(root, "dialog");
  if (!dialog) return [];
  var candidates = Array.prototype.slice.call(dialog.querySelectorAll('button, [href], input, select, textarea, [contenteditable="true"], [tabindex]:not([tabindex="-1"])'));
  return candidates.filter(function (element) {
    return !element.disabled && element.getClientRects().length > 0 && element.getAttribute("aria-hidden") !== "true";
  });
}
function ideaDetailOpen(card) {
  var root = ideaDetail();
  if (!root) return;
  root.__ideaReturnFocus = document.activeElement;
  var page = ideaPage();
  var trashed = card.getAttribute("data-idea-deleted") === "true" || (page && page.getAttribute("data-idea-filter") === "trash");
  root.setAttribute("data-idea-note-id", ideaCardId(card) || "");
  root.setAttribute("data-idea-detail-mode", trashed ? "trash" : "active");
  var title = ideaDetailField(root, "title");
  var body = ideaDetailField(root, "body");
  if (title) title.value = card.getAttribute("data-idea-title") || "";
  if (title) title.readOnly = trashed;
  if (body) body.value = card.getAttribute("data-idea-body") || "";
  var detailEditor = root.querySelector("[data-idea-body-editor]");
  if (detailEditor) {
    ideaEditorRender(detailEditor, card.getAttribute("data-idea-body") || "");
    detailEditor.setAttribute("contenteditable", trashed ? "false" : "true");
  }
  ideaDetailSetColor(root, card.getAttribute("data-idea-color") || "default");
  var pin = ideaDetailField(root, "pin");
  if (pin) {
    pin.setAttribute("aria-pressed", card.getAttribute("data-idea-pinned") === "true" ? "true" : "false");
    pin.hidden = trashed;
  }
  var palette = ideaDetailField(root, "palette");
  if (palette) palette.hidden = trashed;
  var swatches = ideaDetailField(root, "swatches");
  if (swatches) swatches.hidden = true;
  var restore = ideaDetailField(root, "restore");
  if (restore) restore.hidden = !trashed;
  var trashButton = ideaDetailField(root, "trash");
  if (trashButton) trashButton.hidden = trashed;
  var deleteButton = ideaDetailField(root, "delete");
  if (deleteButton) deleteButton.textContent = trashed ? "完全に削除" : "削除";
  ideaDetailRenderImages(root, card);
  ideaDetailRenderAttachments(root, card);
  ideaGrowDetail(root);
  ideaDetailError(root, "");
  root.hidden = false;
  ideaGrowDetail(root);
  ideaDetailFetchPreview(card);
  if (title) title.focus();
}
function ideaDetailClose() {
  var root = ideaDetail();
  if (!root) return;
  if (root.__ideaSaveTimer) {
    clearTimeout(root.__ideaSaveTimer);
    root.__ideaSaveTimer = null;
    if (root.hidden === false) ideaDetailSave(root);
  }
  root.hidden = true;
  root.removeAttribute("data-idea-note-id");
  var back = root.__ideaReturnFocus;
  root.__ideaReturnFocus = null;
  if (back && document.contains(back) && typeof back.focus === "function") back.focus();
}
function ideaDetailRestore(root) {
  var id = root.getAttribute("data-idea-note-id") || "";
  if (!id) return;
  var card = ideaDetailCard(root);
  if (!card) {
    ideaBulk({ ids: [id], action: "restore" }).then(function () { ideaDetailClose(); }).catch(function () {
      ideaDetailError(root, "元に戻せませんでした。");
    });
    return;
  }
  ideaRestoreCards([card]).then(function () { ideaDetailClose(); }).catch(function () {
    ideaDetailError(root, "元に戻せませんでした。");
  });
}
function ideaDetailTrash(root) {
  var id = root.getAttribute("data-idea-note-id") || "";
  if (!id) return;
  var card = ideaDetailCard(root);
  if (!card) {
    ideaBulk({ ids: [id], action: "trash" }).then(function () { ideaDetailClose(); }).catch(function () {});
    return;
  }
  ideaTrashCards([card]).then(function () { ideaDetailClose(); }).catch(function () {
    ideaDetailError(root, "移動できませんでした。");
  });
}
function ideaDetailDelete(root) {
  var id = root.getAttribute("data-idea-note-id") || "";
  if (!id) return;
  var card = ideaDetailCard(root);
  var page = ideaPage();
  var purged = root.getAttribute("data-idea-detail-mode") === "trash" || (page && page.getAttribute("data-idea-filter") === "trash") || (card && card.getAttribute("data-idea-deleted") === "true");
  if (!purged) {
    ideaDetailTrash(root);
    return;
  }
  ideaConfirm("このメモを削除しますか？", function () {
    ideaBulk({ ids: [id], action: "purge" }).then(function () {
      if (card) ideaCountDeleteCard(card);
      if (card && card.parentNode) card.remove();
      ideaDetailClose();
      ideaUpdateEmptyState();
      ideaSelectionRefresh();
      ideaLayoutMasonry();
    }).catch(function () { ideaDetailError(root, "削除できませんでした。"); });
  });
}
function initializeIdeaDetail(page) {
  var root = ideaDetail();
  if (!root || root.getAttribute("data-idea-ready") === "true") return;
  root.setAttribute("data-idea-ready", "true");
  ["title", "body"].forEach(function (name) {
    var field = name === "body" ? root.querySelector("[data-idea-body-editor]") : ideaDetailField(root, name);
    if (!field) return;
    field.addEventListener("input", function () {
      if (root.__ideaSaveTimer) clearTimeout(root.__ideaSaveTimer);
      if (name === "body") ideaGrowDetail(root);
      root.__ideaSaveTimer = setTimeout(function () {
        root.__ideaSaveTimer = null;
        ideaDetailSave(root);
      }, 400);
    });
    field.addEventListener("keydown", function (event) {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); ideaDetailClose(); }
    });
  });
  var pin = ideaDetailField(root, "pin");
  if (pin) {
    pin.addEventListener("click", function () {
      var next = pin.getAttribute("aria-pressed") !== "true";
      ideaDetailPatch(root, { pinned: next }).then(function (note) { ideaDetailApply(root, note); }).catch(function () { ideaDetailError(root, "保存に失敗しました。"); });
    });
  }
  root.querySelectorAll("[data-idea-detail-color]").forEach(function (button) {
    button.addEventListener("click", function () {
      var color = button.getAttribute("data-idea-detail-color") || "default";
      ideaDetailPatch(root, { color: color }).then(function (note) { ideaDetailApply(root, note); }).catch(function () { ideaDetailError(root, "保存に失敗しました。"); });
    });
  });
  var palette = ideaDetailField(root, "palette");
  if (palette) {
    palette.addEventListener("click", function () {
      var swatches = ideaDetailField(root, "swatches");
      if (swatches) swatches.hidden = !swatches.hidden;
    });
  }
  var close = ideaDetailField(root, "close");
  if (close) close.addEventListener("click", ideaDetailClose);
  var backdrop = root.querySelector("[data-idea-detail-backdrop]");
  if (backdrop) backdrop.addEventListener("click", ideaDetailClose);
  var restore = ideaDetailField(root, "restore");
  if (restore) restore.addEventListener("click", function () { ideaDetailRestore(root); });
  var trash = ideaDetailField(root, "trash");
  if (trash) trash.addEventListener("click", function () { ideaDetailTrash(root); });
  var remove = ideaDetailField(root, "delete");
  if (remove) remove.addEventListener("click", function () { ideaDetailDelete(root); });
  root.addEventListener("keydown", function (event) {
    if (event.key !== "Tab" || root.hidden !== false) return;
    var list = ideaDetailFocusable(root);
    if (list.length === 0) { event.preventDefault(); return; }
    var first = list[0];
    var last = list[list.length - 1];
    var dialog = ideaDetailField(root, "dialog");
    var active = document.activeElement;
    if (event.shiftKey) {
      if (active === first || !dialog || !dialog.contains(active)) { event.preventDefault(); last.focus(); }
    } else if (active === last || !dialog || !dialog.contains(active)) {
      event.preventDefault();
      first.focus();
    }
  });
}
function initializeIdeaSideOpen(page) {
  page.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest("button, a, input, select, summary, label, textarea, [contenteditable], [data-idea-select-wrap], [data-idea-actions], [data-idea-card-palette]")) return;
    var card = target.closest("[data-idea-open]");
    if (!card) return;
    if (card.__ideaLongPress) { card.__ideaLongPress = false; return; }
    ideaDetailOpen(card);
  });
}
function initializeIdeaSidebarToggle() {
  if (document.__ideaSidebarToggleReady === true) return;
  document.__ideaSidebarToggleReady = true;
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (!target.closest("[data-idea-sidebar-toggle]")) return;
    event.preventDefault();
    ideaSetSidebarOpen(true);
  });
}
function initializeIdea() {
  var page = ideaPage();
  if (!page || page.getAttribute("data-idea-initialized") === "true") return;
  page.setAttribute("data-idea-initialized", "true");
  initializeIdeaComposer(page);
  initializeIdeaSideNew(page);
  initializeIdeaSidebarToggle();
  initializeIdeaActions();
  initializeIdeaSelection(page);
  initializeIdeaSearch(page);
  initializeIdeaKeyboard(page);
  initializeIdeaPaste(page);
  initializeIdeaDetail(page);
  initializeIdeaSideOpen(page);
  initializeIdeaAttachmentDrops(page);
  ideaSelectionRefresh();
  if (document.__ideaResizeReady !== true) {
    document.__ideaResizeReady = true;
    window.addEventListener("resize", function () {
      ideaLayoutMasonry();
      ideaRepositionSnackbar();
    });
    window.addEventListener("scroll", ideaRepositionSnackbar, { passive: true });
    window.addEventListener("load", ideaLayoutMasonry);
    document.addEventListener("load", function (event) {
      var target = event.target;
      if (target && target.tagName === "IMG") ideaLayoutMasonry();
    }, true);
  }
  ideaLayoutMasonry();
}
document.addEventListener("DOMContentLoaded", initializeIdea);
document.addEventListener("htmx:load", initializeIdea);
`;
