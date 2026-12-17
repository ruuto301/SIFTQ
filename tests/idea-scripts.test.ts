import { describe, expect, it } from "vite-plus/test";
import { IDEA_SCRIPT } from "../src/client/idea-scripts";
import { scriptDiagnostics } from "./helpers/client-script";

describe("Ideas browser script", () => {
  it("is valid JavaScript", () => {
    expect(scriptDiagnostics(IDEA_SCRIPT)).toEqual([]);
  });

  it("does not keep sort or saved searches in localStorage", () => {
    expect(IDEA_SCRIPT).not.toContain("idea-sort:v1");
    expect(IDEA_SCRIPT).not.toContain("idea-saved-searches:v1");
    expect(IDEA_SCRIPT).not.toContain("localStorage");
    expect(IDEA_SCRIPT).not.toContain("sessionStorage");
    // The theme switch is gone: the memo colors are fixed.
    expect(IDEA_SCRIPT).not.toContain("idea-theme:v1");
    expect(IDEA_SCRIPT).not.toContain("data-theme");
  });

  it("opens the detail dialog from a card and autosaves the text", () => {
    expect(IDEA_SCRIPT).toContain("data-idea-detail");
    expect(IDEA_SCRIPT).toContain("ideaDetailOpen");
    expect(IDEA_SCRIPT).toContain('ideaApi("/api/ideas/notes/" + encodeURIComponent(id), { method: "PATCH"');
    expect(IDEA_SCRIPT).toContain("ideaDetailSave(root);");
    expect(IDEA_SCRIPT).toContain("}, 400)");
  });

  it("keeps the composer scroll position while the body grows", () => {
    expect(IDEA_SCRIPT).toContain("var savedFieldTop = field.scrollTop;");
    expect(IDEA_SCRIPT).toContain("var savedWindowY = window.scrollY;");
    expect(IDEA_SCRIPT).toContain("window.scrollTo(0, savedWindowY)");
  });

  it("keeps the detail scroll position while the body grows", () => {
    expect(IDEA_SCRIPT).toContain("var savedScrollTop = scroll ? scroll.scrollTop : 0;");
    expect(IDEA_SCRIPT).toContain("if (scroll && scroll.scrollTop !== savedScrollTop) scroll.scrollTop = savedScrollTop;");
  });

  it("drops the filter panel hooks", () => {
    expect(IDEA_SCRIPT).not.toContain("data-idea-date-form");
    expect(IDEA_SCRIPT).not.toContain("data-idea-sort-field");
    expect(IDEA_SCRIPT).not.toContain("data-idea-color-filter");
    expect(IDEA_SCRIPT).not.toContain("data-idea-saved-searches");
    expect(IDEA_SCRIPT).not.toContain("data-idea-chips");
  });

  it("auto-fetches the link preview when the detail dialog opens", () => {
    expect(IDEA_SCRIPT).toContain("ideaDetailFetchPreview(card)");
    expect(IDEA_SCRIPT).toContain('"/preview", { method: "POST" }');
    expect(IDEA_SCRIPT).toContain("ideaCardPreviewNode");
  });

  it("uses non-reload card actions and keeps preview fetching on save", () => {
    expect(IDEA_SCRIPT).toContain("function ideaSetPinned(card)");
    expect(IDEA_SCRIPT).toContain("function ideaSetCardColor(card, color)");
    expect(IDEA_SCRIPT).toContain("function ideaCardRequestPreview(card, force)");
    expect(IDEA_SCRIPT).toContain("data-idea-card-trash");
    expect(IDEA_SCRIPT).toContain("data-idea-card-restore");
    expect(IDEA_SCRIPT).toContain("data-idea-card-purge");
    expect(IDEA_SCRIPT).toContain("data-idea-palette");
    expect(IDEA_SCRIPT).not.toContain("🎨");
    expect(IDEA_SCRIPT).not.toContain("🗑");
  });
});

describe("Ideas Keep UX browser script", () => {
  it("saves the composer only on explicit save and inserts the card without a reload", () => {
    expect(IDEA_SCRIPT).not.toContain("ideaComposerScheduleSave");
    expect(IDEA_SCRIPT).not.toContain("}, 800)");
    expect(IDEA_SCRIPT).toContain("function saveIdeaComposer(composer)");
    expect(IDEA_SCRIPT).toContain("function ideaPrependCard(card)");
    expect(IDEA_SCRIPT).toContain("function ideaCardNode(note, attachments, images)");
    expect(IDEA_SCRIPT).toContain("resetIdeaComposer(composer);");
    expect(IDEA_SCRIPT).not.toContain('window.location.assign("/ideas")');
  });

  it("toggles the composer color palette and collapsed quick actions", () => {
    expect(IDEA_SCRIPT).toContain("function setIdeaComposerPalette(composer, open)");
    expect(IDEA_SCRIPT).toContain("data-idea-composer-palette");
    expect(IDEA_SCRIPT).toContain("data-idea-composer-quick-palette");
    expect(IDEA_SCRIPT).toContain("data-idea-composer-quick-image");
  });

  it("opens the detail dialog from a card click instead of inline editing", () => {
    expect(IDEA_SCRIPT).not.toContain("ideaSaveInlineTitle");
    expect(IDEA_SCRIPT).not.toContain("ideaSaveInlineBody");
    expect(IDEA_SCRIPT).not.toContain("data-idea-inline-title");
    expect(IDEA_SCRIPT).not.toContain("data-idea-inline-body");
    expect(IDEA_SCRIPT).toContain("ideaDetailOpen(card)");
    expect(IDEA_SCRIPT).toContain("data-idea-open");
  });

  it("restores trashed notes from the card menu, detail dialog and bulk bar", () => {
    expect(IDEA_SCRIPT).toContain("function ideaRestoreCards(cards)");
    expect(IDEA_SCRIPT).toContain("data-idea-card-restore");
    expect(IDEA_SCRIPT).toContain('ideaDetailField(root, "restore")');
    expect(IDEA_SCRIPT).toContain("data-idea-detail-mode");
    expect(IDEA_SCRIPT).toContain("data-idea-bulk-restore");
  });

  it("trashes immediately with a 5 second undo snackbar", () => {
    expect(IDEA_SCRIPT).toContain("function ideaTrashCards(cards)");
    expect(IDEA_SCRIPT).toContain("action: \"restore\"");
    expect(IDEA_SCRIPT).toContain("}, 5000)");
    expect(IDEA_SCRIPT).toContain("[data-idea-snackbar-undo]");
  });

  it("searches without a full navigation and keeps the query in the URL", () => {
    expect(IDEA_SCRIPT).toContain("function initializeIdeaSearch(page)");
    expect(IDEA_SCRIPT).toContain("history.replaceState(null, \"\", url)");
    expect(IDEA_SCRIPT).toContain("HX-Request");
    expect(IDEA_SCRIPT).toContain("}, 200)");
  });

  it("supports multi-select bulk actions, keyboard shortcuts and a focus trap", () => {
    expect(IDEA_SCRIPT).toContain("[data-idea-bulk-bar]");
    expect(IDEA_SCRIPT).toContain("data-idea-bulk-color");
    expect(IDEA_SCRIPT).toContain("[data-idea-select]");
    expect(IDEA_SCRIPT).toContain("search.hidden = selected.length > 0;");
    expect(IDEA_SCRIPT).toContain("initializeIdeaKeyboard(page)");
    expect(IDEA_SCRIPT).toContain("event.key === \"/\"");
    expect(IDEA_SCRIPT).toContain("event.key === \"n\"");
    expect(IDEA_SCRIPT).toContain("ideaDetailFocusable(root)");
  });

});
describe("Ideas image paste script", () => {
  it("deduplicates clipboard files by name, size, type, and lastModified", () => {
    expect(IDEA_SCRIPT).toContain("function ideaFileFingerprint(file)");
    expect(IDEA_SCRIPT).toContain('[file.name || "", file.size || 0, file.type || "", file.lastModified || 0]');
    expect(IDEA_SCRIPT).toContain("if (seen.indexOf(key) !== -1) return;");
  });

  it("deduplicates clipboard files by name, size, type, and lastModified", () => {
    expect(IDEA_SCRIPT).toContain("function ideaFileFingerprint(file)");
    expect(IDEA_SCRIPT).toContain('[file.name || "", file.size || 0, file.type || "", file.lastModified || 0]');
    expect(IDEA_SCRIPT).toContain("if (seen.indexOf(key) !== -1) return;");
  });

  it("inserts a pasted image at the caret of the body textarea", () => {
    expect(IDEA_SCRIPT).toContain('document.execCommand("insertText", false, text)');
    expect(IDEA_SCRIPT).toContain("field.setRangeText(text, start, end, \"end\")");
    expect(IDEA_SCRIPT).toContain("target.closest(\"[data-idea-composer-body]\")");
    expect(IDEA_SCRIPT).toContain("target.closest(\"[data-idea-detail-body]\")");
  });

  it("replaces the pending token with the uploaded attachment URL", () => {
    expect(IDEA_SCRIPT).toContain('var IDEA_PENDING_PREFIX = "pending-";');
    expect(IDEA_SCRIPT).toContain('return "![](" + IDEA_PENDING_PREFIX + String(Date.now()) + "-" + String(ideaPasteSequence) + ")";');
    expect(IDEA_SCRIPT).toContain('field.setRangeText(replacement, index, index + token.length, "preserve")');
    expect(IDEA_SCRIPT).toContain('ideaInsertReplace(field, token, "![](" + attachment.url + ")")');
  });

  it("keeps non-image files on the attachment path", () => {
    expect(IDEA_SCRIPT).toContain("function ideaPasteAttachments(page, files)");
    expect(IDEA_SCRIPT).toContain("function ideaPasteIsImage(file) { return ideaAttachmentKindOf(file) === \"image\"; }");
    expect(IDEA_SCRIPT).toContain("ideaQueueComposerFiles(composer, files);");
  });

  it("uploads composer images after the note exists and patches the replaced body", () => {
    expect(IDEA_SCRIPT).toContain("function ideaUploadComposerInline(composer, noteId)");
    expect(IDEA_SCRIPT).toContain("ideaUploadComposerInline(composer, noteId)");
    expect(IDEA_SCRIPT).toContain('method: "PATCH",');
    expect(IDEA_SCRIPT).toContain("body: JSON.stringify({ body: field.value })");
  });

  it("re-renders the card body segments after autosave", () => {
    expect(IDEA_SCRIPT).toContain("function ideaBodySegments(body)");
    expect(IDEA_SCRIPT).toContain("function ideaCardBodyNode(body)");
    expect(IDEA_SCRIPT).toContain('image.className = "idea-card__image"');
    expect(IDEA_SCRIPT).toContain('card.querySelector(".idea-card__body")');
  });
});
