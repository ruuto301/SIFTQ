import type { JSX } from "hono/jsx/jsx-runtime";
import { IDEA_COLORS } from "../idea";
import type { IdeaColor, IdeaNoteCounts, IdeaFilter, IdeaImage, IdeaNote } from "../idea";
import { splitDescription } from "../description";
import type { DescriptionSegment } from "../description";
import {
  IDEA_ATTACHMENT_CONTENT_TYPES,
  formatIdeaAttachmentBytes,
  ideaAttachmentKind,
} from "../idea-attachment";
import type { IdeaAttachment } from "../idea-attachment";
import { extractIdeaPreviewUrl } from "../idea-link-preview";
import { DescriptionContent } from "../components/DescriptionContent";
import { displayHostname, displayUrl } from "../url-display";

const IDEA_ATTACHMENT_ACCEPT = IDEA_ATTACHMENT_CONTENT_TYPES.join(",");

const IDEA_FILTER_LABELS: Record<IdeaFilter, string> = {
  notes: "メモ",
  pinned: "ピンあり",
  unpinned: "ピンなし",
  trash: "ゴミ箱",
};

/** The list controls carry the sidebar view and the search query. */
export type IdeaState = {
  readonly filter: IdeaFilter;
  readonly query: string;
};

export function ideaListHref(state: IdeaState): string {
  const params = new URLSearchParams();
  params.set("filter", state.filter);
  if (state.query.trim() !== "") params.set("q", state.query);
  return `/ideas?${params.toString()}`;
}

function IdeaSwatchButton({
  color,
  label,
  pressed,
  attributes,
}: {
  readonly color: IdeaColor;
  readonly label: string;
  readonly pressed: boolean;
  readonly attributes: Record<string, string>;
}): JSX.Element {
  return (
    <button
      class={`idea-swatch idea-swatch--${color}`}
      type="button"
      aria-label={label}
      aria-pressed={pressed ? "true" : "false"}
      {...attributes}
    />
  );
}

function IdeaSwatchButtons({
  pressed,
  labelSuffix,
  attributeName,
}: {
  readonly pressed: (color: IdeaColor) => boolean;
  readonly labelSuffix: string;
  readonly attributeName: string;
}): JSX.Element[] {
  return IDEA_COLORS.map((color) => (
    <IdeaSwatchButton
      key={color}
      color={color}
      label={`${color}${labelSuffix}`}
      pressed={pressed(color)}
      attributes={{ [attributeName]: color }}
    />
  ));
}

function IdeaComposerColors() {
  return (
    <div
      class="idea-composer__colors"
      id="idea-composer-colors"
      data-idea-composer-colors
      hidden
      role="group"
      aria-label="メモの色"
    >
      <IdeaSwatchButtons
        pressed={(color) => color === "default"}
        labelSuffix=" の色"
        attributeName="data-idea-composer-color"
      />
    </div>
  );
}

function IdeaComposerGlyph({ children }: { readonly children: JSX.Element | JSX.Element[] }) {
  return (
    <svg class="idea-composer__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

function IdeaComposerChecklistIcon() {
  return (
    <IdeaComposerGlyph>
      <>
        <path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17M11 6h9M11 12h9M11 18h9" />
      </>
    </IdeaComposerGlyph>
  );
}

function IdeaComposerPaletteIcon() {
  return (
    <IdeaComposerGlyph>
      <>
        <path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 0-3.6h-.8a1.2 1.2 0 0 1 0-2.4H16a5 5 0 0 0 0-10h-4z" />
        <circle cx="7.8" cy="11.2" r="1" />
        <circle cx="10" cy="7.4" r="1" />
        <circle cx="14.4" cy="7.4" r="1" />
      </>
    </IdeaComposerGlyph>
  );
}

function IdeaComposerBellIcon() {
  return (
    <IdeaComposerGlyph>
      <path d="M12 3a5 5 0 0 0-5 5v4l-2 3h14l-2-3V8a5 5 0 0 0-5-5zM10 19a2 2 0 0 0 4 0" />
    </IdeaComposerGlyph>
  );
}

function IdeaComposerPersonIcon() {
  return (
    <IdeaComposerGlyph>
      <>
        <circle cx="10" cy="8" r="3" />
        <path d="M4 19a6 6 0 0 1 10-4.5M18 11v6M15 14h6" />
      </>
    </IdeaComposerGlyph>
  );
}

function IdeaComposerImageIcon() {
  return (
    <IdeaComposerGlyph>
      <>
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="8.5" cy="9.5" r="1.5" />
        <path d="M4 17l4.5-4.5L13 17l2.5-2.5L20 19" />
      </>
    </IdeaComposerGlyph>
  );
}

function IdeaComposerMoreIcon() {
  return (
    <IdeaComposerGlyph>
      <>
        <circle cx="12" cy="5" r="1.4" />
        <circle cx="12" cy="12" r="1.4" />
        <circle cx="12" cy="19" r="1.4" />
      </>
    </IdeaComposerGlyph>
  );
}

function IdeaComposerUndoIcon() {
  return (
    <IdeaComposerGlyph>
      <path d="M9 7L4 12l5 5M4 12h9a6 6 0 0 1 0 12" />
    </IdeaComposerGlyph>
  );
}

function IdeaComposerRedoIcon() {
  return (
    <IdeaComposerGlyph>
      <path d="M15 7l5 5-5 5M20 12h-9a6 6 0 0 0 0 12" />
    </IdeaComposerGlyph>
  );
}

function IdeaComposerFormatIcon() {
  return (
    <IdeaComposerGlyph>
      <path d="M5 19h14M7 15l5-10 5 10M8.5 12h7" />
    </IdeaComposerGlyph>
  );
}

function IdeaComposerQuickActions() {
  return (
    <div class="idea-composer__quick" role="group" aria-label="メモのクイック操作">
      <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true">
        <IdeaComposerChecklistIcon />
      </span>
      <button
        class="idea-composer__tool"
        type="button"
        data-idea-composer-quick-palette
        aria-label="色を変更"
        aria-controls="idea-composer-colors"
        aria-expanded="false"
      >
        <IdeaComposerPaletteIcon />
      </button>
      <button class="idea-composer__tool" type="button" data-idea-composer-quick-image aria-label="画像を追加">
        <IdeaComposerImageIcon />
      </button>
    </div>
  );
}

function IdeaComposerFileInput() {
  return (
    <input
      class="idea-composer__file"
      type="file"
      accept={IDEA_ATTACHMENT_ACCEPT}
      multiple
      tabindex={-1}
      aria-hidden="true"
      data-idea-composer-file
    />
  );
}

function IdeaComposerToolbar() {
  return (
    <div class="idea-composer__toolbar" data-idea-composer-toolbar>
      <div class="idea-composer__tools">
        <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true" data-idea-composer-format>
          <IdeaComposerFormatIcon />
        </span>
        <button
          class="idea-composer__tool"
          type="button"
          data-idea-composer-palette
          aria-label="背景色"
          aria-controls="idea-composer-colors"
          aria-expanded="false"
        >
          <IdeaComposerPaletteIcon />
        </button>
        <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true" data-idea-composer-reminder>
          <IdeaComposerBellIcon />
        </span>
        <span
          class="idea-composer__tool idea-composer__tool--static"
          aria-hidden="true"
          data-idea-composer-collaborator
        >
          <IdeaComposerPersonIcon />
        </span>
        <button
          class="idea-composer__tool"
          type="button"
          data-idea-composer-image-add
          aria-label="画像・ファイルを追加"
          title="画像を追加（Ctrl+V で貼り付け / ドロップで添付）"
        >
          <IdeaComposerImageIcon />
        </button>
        <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true" data-idea-composer-more>
          <IdeaComposerMoreIcon />
        </span>
        <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true" data-idea-composer-undo>
          <IdeaComposerUndoIcon />
        </span>
        <span class="idea-composer__tool idea-composer__tool--static" aria-hidden="true" data-idea-composer-redo>
          <IdeaComposerRedoIcon />
        </span>
      </div>
      <div class="idea-composer__actions">
        <button class="button small primary" type="button" data-idea-composer-save>
          保存
        </button>
        <button class="button small" type="button" data-idea-composer-cancel>
          閉じる
        </button>
      </div>
    </div>
  );
}

/**
 * Ideas の本文は既定で「編集」を開く（短文が多いため）。
 * プレビューは DS / Tasks の description と同じ [data-description-tabs] を
 * 使うので、タブ切替とプレビュー更新は共通スクリプトが担う。
 */
/**
 * Ideas の本文は WYSIWYG（DS / Tasks の description と同じ contenteditable）。
 * 画像は貼った位置にそのまま表示され、編集/プレビューの切り替えは要らない。
 * 保存値は隠し textarea が持ち、共通スクリプトが同期する。
 */
function IdeaBodyEditor({
  editorClass,
  label,
  placeholder,
  bodyAttributes,
  description = "",
}: {
  readonly editorClass: string;
  readonly label: string;
  readonly placeholder?: string;
  readonly bodyAttributes: Record<string, string>;
  readonly description?: string;
}): JSX.Element {
  return (
    <div class="idea-body-editor" data-description-scope>
      <div
        class={`${editorClass} idea-body-editor__surface`}
        contenteditable={true}
        role="textbox"
        aria-multiline="true"
        aria-label={label}
        data-description-editor
        data-idea-body-editor
        data-description-image-upload="off"
        data-placeholder={placeholder}
      >
        <DescriptionContent description={description} />
      </div>
      <textarea class="idea-body-editor__value" data-description-value hidden {...bodyAttributes} />
    </div>
  );
}

function IdeaComposer() {
  return (
    <div class="idea-composer" data-idea-composer data-idea-composer-open="false" data-idea-color="default">
      <div class="idea-composer__collapsed" data-idea-composer-collapsed>
        <button class="idea-composer__trigger" type="button" data-idea-composer-trigger aria-expanded="false">
          <span>メモを取る...</span>
        </button>
        <IdeaComposerQuickActions />
      </div>
      <div class="idea-composer__editor" data-idea-composer-editor hidden>
        <input
          class="idea-composer__title"
          name="title"
          type="text"
          maxlength={256}
          autocomplete="off"
          placeholder="タイトル"
          aria-label="メモのタイトル"
          data-idea-composer-title
        />
        <IdeaBodyEditor
          editorClass="idea-composer__body"
          label="メモの本文"
          placeholder="メモを取る..."
          bodyAttributes={{ "data-idea-composer-body": "" }}
        />
        <div class="idea-composer__images" data-idea-composer-images hidden>
          <ul class="idea-composer__image-list" data-idea-composer-image-list></ul>
        </div>
        <p class="idea-composer__error" data-idea-composer-error role="status" hidden></p>
        <button class="button small idea-composer__retry" type="button" data-idea-composer-retry hidden>
          再試行
        </button>
        <IdeaComposerColors />
        <IdeaComposerToolbar />
        <IdeaComposerFileInput />
      </div>
    </div>
  );
}

type SidebarProps = {
  readonly counts: IdeaNoteCounts;
  readonly state: IdeaState;
};

const IDEA_NAV_FILTERS = ["notes", "pinned", "unpinned", "trash"] as const satisfies readonly IdeaFilter[];

function IdeaFilterLinks({ counts, state }: SidebarProps) {
  return (
    <nav class="idea-filters" aria-label="メモの絞り込み">
      {IDEA_NAV_FILTERS.map((candidate) => (
        <a
          key={candidate}
          class={candidate === state.filter ? "idea-filter is-active" : "idea-filter"}
          aria-current={candidate === state.filter ? "true" : undefined}
          href={ideaListHref({ ...state, filter: candidate })}
        >
          <span class="idea-filter__label">{IDEA_FILTER_LABELS[candidate]}</span>
          <span class="idea-filter__count" data-idea-count={candidate}>
            {counts[candidate]}
          </span>
        </a>
      ))}
    </nav>
  );
}

function IdeaSidebar({ counts, state }: SidebarProps) {
  return (
    <aside class="idea-sidebar" data-idea-sidebar>
      <div class="idea-sidebar__head">
        <span class="idea-sidebar__title">メニュー</span>
        <button class="idea-sidebar__close" type="button" data-idea-sidebar-close aria-label="メニューを閉じる">
          ×
        </button>
      </div>
      <IdeaFilterLinks counts={counts} state={state} />
    </aside>
  );
}

function IdeaPinIcon() {
  return (
    <svg class="idea-card__icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
      <path d="M16 12V4h1V2H7v2h1v8l-2 2v2h5.8v6h2.4v-6H20v-2z" />
    </svg>
  );
}

function IdeaPaletteIcon() {
  return (
    <svg class="idea-card__icon" viewBox="0 0 24 24" role="img" aria-hidden="true">
      <path d="M12 3a9 9 0 1 0 0 18h1.2a1.8 1.8 0 0 0 0-3.6h-.8a1.2 1.2 0 0 1 0-2.4H16a5 5 0 0 0 0-10h-4z" />
      <circle cx="7.8" cy="11.2" r="1" />
      <circle cx="10" cy="7.4" r="1" />
      <circle cx="14.4" cy="7.4" r="1" />
    </svg>
  );
}

function IdeaCardActions({ note, inTrash }: { readonly note: IdeaNote; readonly inTrash: boolean }) {
  return (
    <div class={inTrash ? "idea-card__actions idea-card__actions--trash" : "idea-card__actions"} data-idea-actions>
      {inTrash ? null : (
        <button
          class="idea-card__action idea-card__pin"
          type="button"
          data-idea-pin
          aria-pressed={note.pinned ? "true" : "false"}
          aria-label={note.pinned ? "ピンを外す" : "ピンする"}
        >
          <IdeaPinIcon />
        </button>
      )}
      <div class="idea-card__bottom-actions">
        {inTrash ? null : (
          <button
            class="idea-card__action"
            type="button"
            data-idea-palette
            aria-label="色を変更"
            aria-expanded="false"
          >
            <IdeaPaletteIcon />
          </button>
        )}
        <details class="idea-card__more" data-idea-card-more data-popover-close>
          <summary class="idea-card__action" aria-label="その他">
            ⋯
          </summary>
          <div class="idea-card__more-menu">
            {inTrash ? (
              <>
                <button type="button" data-idea-card-restore>
                  元に戻す
                </button>
                <button type="button" data-idea-card-purge>
                  完全に削除
                </button>
              </>
            ) : (
              <button type="button" data-idea-card-trash>
                削除
              </button>
            )}
          </div>
        </details>
      </div>
    </div>
  );
}

function IdeaCardPalette({ note }: { readonly note: IdeaNote }) {
  return (
    <div class="idea-card__palette" data-idea-card-palette hidden role="group" aria-label="メモの色">
      <IdeaSwatchButtons
        pressed={(color) => note.color === color}
        labelSuffix=" に変更"
        attributeName="data-idea-card-color"
      />
    </div>
  );
}

function IdeaCardImage({ image }: { readonly image: IdeaImage | undefined }) {
  if (image === undefined) return null;
  return (
    <div class="idea-card__image-wrap">
      <img class="idea-card__image" src={`/api/images/${encodeURIComponent(image.image_id)}`} alt="" loading="lazy" />
      <button class="idea-card__image-remove" type="button" data-idea-image-remove={image.id} aria-label="画像を削除">
        ×
      </button>
    </div>
  );
}

/** カードと詳細が共有する添付チップ。画像はサムネイル、それ以外は名前とサイズ。 */
function IdeaAttachmentChip({ attachment }: { readonly attachment: IdeaAttachment }) {
  const kind = ideaAttachmentKind(attachment.content_type);
  return (
    <span
      class={`idea-attachment idea-attachment--${kind}`}
      data-idea-attachment-id={attachment.id}
      data-idea-attachment-kind={kind}
      data-idea-attachment-preview={attachment.preview}
      data-idea-attachment-type={attachment.content_type}
    >
      {kind === "image" ? (
        <img
          class="idea-attachment__thumb"
          src={`/api/attachments/${encodeURIComponent(attachment.id)}`}
          alt=""
          loading="lazy"
        />
      ) : (
        <span class="idea-attachment__icon" aria-hidden="true">
          📄
        </span>
      )}
      <span class="idea-attachment__name">{attachment.name}</span>
      <span class="idea-attachment__size">{formatIdeaAttachmentBytes(attachment.bytes)}</span>
      <button
        class="idea-attachment__remove"
        type="button"
        data-idea-attachment-remove={attachment.id}
        aria-label={`${attachment.name} を削除`}
      >
        ×
      </button>
    </span>
  );
}

function IdeaCardAttachments({ attachments }: { readonly attachments: readonly IdeaAttachment[] }) {
  return (
    <div class="idea-card__attachments" data-idea-attachment-panel>
      <span class="idea-card__attachment-drop" data-idea-attachment-drop hidden>
        ここに添付
      </span>
      <span class="idea-card__attachment-count" data-idea-attachment-count hidden={attachments.length === 0}>
        📎 {attachments.length}
      </span>
      <div class="idea-card__attachment-items" data-idea-attachment-items>
        {attachments.map((attachment) => (
          <IdeaAttachmentChip key={attachment.id} attachment={attachment} />
        ))}
      </div>
      <div class="idea-attachment__progress" data-idea-attachment-progress hidden>
        <i />
      </div>
      <p class="idea-card__attachment-status" data-idea-attachment-status hidden />
    </div>
  );
}

function ideaPreviewDomain(note: IdeaNote, url: string): string {
  if (note.preview_domain !== null && note.preview_domain !== "") return displayHostname(note.preview_domain);
  try {
    return displayHostname(new URL(url).hostname);
  } catch {
    return url;
  }
}

function hasIdeaPreview(note: IdeaNote): boolean {
  return note.preview_domain !== null || note.preview_title !== null || note.preview_image !== null;
}

/** The note body keeps the raw link; the card upgrades it to a preview once metadata exists. */
function IdeaCardPreview({ note }: { readonly note: IdeaNote }) {
  const url = extractIdeaPreviewUrl(`${note.title}\n${note.body}`);
  if (url === null) return null;
  const link = (
    <a class="idea-card__link" href={url} target="_blank" rel="noopener noreferrer nofollow" data-idea-link>
      {ideaPreviewDomain(note, url)}
    </a>
  );
  if (!hasIdeaPreview(note)) {
    return (
      <p class="idea-card__plain-link">
        <a class="idea-card__link" href={url} target="_blank" rel="noopener noreferrer nofollow" data-idea-link>
          {displayUrl(url)}
        </a>
      </p>
    );
  }
  return (
    <div class="idea-card__preview" data-idea-preview>
      {note.preview_image === null ? null : (
        <img
          class="idea-card__preview-image"
          src={note.preview_image}
          alt=""
          loading="lazy"
          decoding="async"
          referrerpolicy="no-referrer"
        />
      )}
      <div class="idea-card__preview-text">
        {link}
        {note.preview_title === null ? null : <p class="idea-card__preview-title">{note.preview_title}</p>}
        {note.preview_description === null ? null : (
          <p class="idea-card__preview-description">{note.preview_description}</p>
        )}
      </div>
    </div>
  );
}

/** 詳細ダイアログが JS で描画するため、添付はカード上の JSON にも持たせる。 */
function ideaAttachmentJson(attachments: readonly IdeaAttachment[]): string {
  return JSON.stringify(
    attachments.map((attachment) => ({
      id: attachment.id,
      name: attachment.name,
      content_type: attachment.content_type,
      bytes: attachment.bytes,
      kind: attachment.kind,
      preview: attachment.preview,
      url: `/api/attachments/${encodeURIComponent(attachment.id)}`,
    })),
  );
}

/** 本文はテキスト・リンク・画像のセグメントで描画する。貼り付けた画像もここで表示する。 */
function ideaBodySegment(segment: DescriptionSegment, index: number): JSX.Element | string {
  if (segment.src !== undefined) {
    return (
      <img
        key={index}
        class="idea-card__image"
        src={segment.src}
        data-token={`![](${segment.src})`}
        alt=""
        loading="lazy"
        decoding="async"
      />
    );
  }
  if (segment.href !== undefined) {
    return (
      <a
        key={index}
        class="idea-card__link"
        href={segment.href}
        data-initial-text={segment.text}
        target="_blank"
        rel="noopener noreferrer nofollow"
      >
        {segment.text}
      </a>
    );
  }
  return segment.text;
}

function IdeaBody({ body }: { readonly body: string }) {
  return <p class="idea-card__body">{splitDescription(body).map(ideaBodySegment)}</p>;
}

function IdeaCard({
  note,
  images,
  attachments,
  inTrash,
}: {
  readonly note: IdeaNote;
  readonly images: readonly IdeaImage[];
  readonly attachments: readonly IdeaAttachment[];
  readonly inTrash: boolean;
}) {
  const previewUrl = extractIdeaPreviewUrl(`${note.title}\n${note.body}`);
  return (
    <article
      class={`idea-card idea-card--${note.color}`}
      data-idea-id={note.id}
      data-idea-color={note.color}
      data-idea-pinned={note.pinned ? "true" : "false"}
      data-idea-title={note.title}
      data-idea-body={note.body}
      data-idea-updated={note.updated_at}
      data-idea-deleted={note.deleted_at === null ? "false" : "true"}
      data-idea-preview-url={previewUrl ?? ""}
      data-idea-images={JSON.stringify(
        images.map((image) => ({
          link: image.id,
          src: `/api/images/${encodeURIComponent(image.image_id)}`,
        })),
      )}
      data-idea-attachments={ideaAttachmentJson(attachments)}
      data-idea-open
    >
      <label class="idea-card__select-wrap" data-idea-select-wrap>
        <input class="idea-card__select" type="checkbox" data-idea-select aria-label="メモを選択" />
      </label>
      <IdeaCardActions note={note} inTrash={inTrash} />
      {inTrash ? null : <IdeaCardPalette note={note} />}
      <h2 class="idea-card__title">{note.title}</h2>
      <IdeaCardImage image={images[0]} />
      <IdeaBody body={note.body} />
      <IdeaCardPreview note={note} />
      <IdeaCardAttachments attachments={attachments} />
    </article>
  );
}

function IdeaSearch({ state }: { readonly state: IdeaState }) {
  return (
    <form class="idea-search" action="/ideas" method="get" data-idea-search autocomplete="off">
      <input type="hidden" name="filter" value={state.filter} />
      <input
        type="search"
        name="q"
        aria-label="メモを検索"
        value={state.query}
        placeholder="メモを検索（タイトル / 本文）"
        data-idea-search-input
      />
      {state.query.trim() === "" ? null : (
        <a
          class="idea-search__clear"
          href={ideaListHref({ ...state, query: "" })}
          aria-label="検索を解除"
          data-idea-search-clear
        >
          ×
        </a>
      )}
    </form>
  );
}

/** Keep の「⋯」: ゴミ箱へ / 削除。 */
function IdeaDetailMoreMenu() {
  return (
    <details class="idea-detail__more">
      <summary class="idea-detail__icon" aria-label="その他">
        ⋯
      </summary>
      <div class="idea-detail__menu">
        <button type="button" data-idea-detail-restore hidden>
          元に戻す
        </button>
        <button type="button" data-idea-detail-trash>
          ゴミ箱へ
        </button>
        <button type="button" data-idea-detail-delete>
          削除
        </button>
      </div>
    </details>
  );
}

function IdeaDetailSwatches() {
  return (
    <div class="idea-detail__swatches" data-idea-detail-swatches hidden>
      {IDEA_COLORS.map((color) => (
        <button
          key={color}
          class={`idea-swatch idea-swatch--${color}`}
          type="button"
          data-idea-detail-color={color}
          aria-label={`${color} に変更`}
        />
      ))}
    </div>
  );
}

/** 詳細の添付一覧。中身は開いたときに JS がカードの JSON から描く。 */
function IdeaDetailAttachments() {
  return (
    <div class="idea-detail__attachments" data-idea-detail-attachments>
      <div class="idea-detail__attachment-items" data-idea-detail-attachment-items />
      <div class="idea-attachment__progress" data-idea-attachment-progress hidden>
        <i />
      </div>
      <p class="idea-detail__attachment-status" data-idea-attachment-status hidden />
    </div>
  );
}

/**
 * Keep のノート画面に合わせた詳細ダイアログ。実際の値はカードから JS が流し込む。
 */
function IdeaDetailDialog() {
  return (
    <div class="idea-detail" data-idea-detail hidden>
      <div class="idea-detail__backdrop" data-idea-detail-backdrop />
      <div
        class="idea-detail__dialog"
        data-idea-detail-dialog
        role="dialog"
        aria-modal="true"
        aria-label="メモの詳細"
      >
        <div class="idea-detail__head">
          <input
            class="idea-detail__title"
            type="text"
            maxlength={256}
            aria-label="メモのタイトル"
            data-idea-detail-title
          />
          <button
            class="idea-detail__pin"
            type="button"
            data-idea-detail-pin
            aria-pressed="false"
            aria-label="ピン"
          >
            <IdeaPinIcon />
          </button>
        </div>
        <div class="idea-detail__body" data-idea-detail-scroll>
          <IdeaBodyEditor
            editorClass="idea-detail__text"
            label="メモの本文"
            bodyAttributes={{ "data-idea-detail-body": "", maxlength: "16384" }}
          />
          <div class="idea-detail__images" data-idea-detail-images />
          <IdeaDetailAttachments />
        </div>
        <p class="idea-detail__drop" data-idea-detail-drop hidden>
          ここに添付
        </p>
        <div class="idea-detail__bar">
          <IdeaDetailMoreMenu />
          <button class="idea-detail__icon" type="button" data-idea-detail-palette aria-label="パレット">
            <IdeaPaletteIcon />
          </button>
          <IdeaDetailSwatches />
          <button class="idea-detail__close" type="button" data-idea-detail-close>
            閉じる
          </button>
        </div>
        <p class="idea-detail__error" data-idea-detail-error role="alert" hidden />
      </div>
    </div>
  );
}

function IdeaHeader() {
  return (
    <div class="page-header">
      <div>
        <h1 class="page-title">Ideas</h1>
      </div>
    </div>
  );
}

function IdeaBulkBar({ inTrash }: { readonly inTrash: boolean }) {
  return (
    <div class="idea-bulk-bar" data-idea-bulk-bar hidden role="region" aria-label="選択したメモの一括操作">
      <button class="button small" type="button" data-idea-bulk-clear>
        <span aria-hidden="true">×</span> 選択解除
      </button>
      <span class="idea-bulk-bar__count" data-idea-bulk-count>
        0 件選択
      </span>
      {inTrash ? (
        <>
          <button class="button small" type="button" data-idea-bulk-restore>
            元に戻す
          </button>
          <button class="button small" type="button" data-idea-bulk-purge>
            完全に削除
          </button>
        </>
      ) : (
        <>
          <div class="idea-bulk-bar__colors" role="group" aria-label="一括で色を変更">
            {IDEA_COLORS.map((color) => (
              <button
                key={color}
                class={`idea-swatch idea-swatch--${color}`}
                type="button"
                data-idea-bulk-color={color}
                aria-label={`一括で ${color} に変更`}
              />
            ))}
          </div>
          <button class="button small" type="button" data-idea-bulk-pin>
            ピン
          </button>
          <button class="button small" type="button" data-idea-bulk-trash>
            削除
          </button>
        </>
      )}
    </div>
  );
}

function IdeaSnackbar() {
  return (
    <div class="idea-snackbar" data-idea-snackbar hidden role="status" aria-live="polite">
      <span data-idea-snackbar-message />
      <button type="button" data-idea-snackbar-undo>
        元に戻す
      </button>
    </div>
  );
}

function IdeaGrid({
  notes,
  images,
  attachments,
  inTrash,
}: {
  readonly notes: readonly IdeaNote[];
  readonly images: Readonly<Record<string, readonly IdeaImage[]>>;
  readonly attachments: Readonly<Record<string, readonly IdeaAttachment[]>>;
  readonly inTrash: boolean;
}) {
  return (
    <>
      <div class="idea-grid" data-idea-grid>
        {notes.map((note) => (
          <IdeaCard
            key={note.id}
            note={note}
            images={images[note.id] ?? []}
            attachments={attachments[note.id] ?? []}
            inTrash={inTrash}
          />
        ))}
      </div>
      {notes.length === 0 ? (
        <p class="idea-empty" data-idea-empty>
          メモはありません。
        </p>
      ) : null}
    </>
  );
}

export function IdeasPage({
  notes,
  counts,
  state,
  images,
  attachments,
}: {
  readonly notes: readonly IdeaNote[];
  readonly counts: IdeaNoteCounts;
  readonly state: IdeaState;
  readonly images: Readonly<Record<string, readonly IdeaImage[]>>;
  readonly attachments: Readonly<Record<string, readonly IdeaAttachment[]>>;
}) {
  return (
    <div class="page page--idea" data-idea-page data-idea-filter={state.filter} data-idea-query={state.query}>
      <IdeaHeader />
      <div class="idea-layout">
        <IdeaSidebar counts={counts} state={state} />
        <div class="idea-sidebar__backdrop" data-idea-sidebar-backdrop hidden />
        <section class="idea-main">
          <div class="idea-toolbar">
            <button
              class="idea-toolbar__menu"
              type="button"
              data-idea-sidebar-toggle
              aria-label="メニューを開く"
              aria-expanded="false"
            >
              ☰
            </button>
            <IdeaSearch state={state} />
            <IdeaBulkBar inTrash={state.filter === "trash"} />
          </div>
          {state.filter === "trash" ? (
            <p class="idea-trash-notice" data-idea-trash-notice>
              ゴミ箱のメモは30日後に自動削除されます。
            </p>
          ) : null}
          <IdeaComposer />
          <IdeaGrid notes={notes} images={images} attachments={attachments} inTrash={state.filter === "trash"} />
        </section>
      </div>
      <IdeaSnackbar />
      <IdeaDetailDialog />
    </div>
  );
}
