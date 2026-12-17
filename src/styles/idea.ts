export const IDEA_CSS = `
.page--idea {
  background: transparent;
  color: #303030;
  margin: 0 auto;
  max-width: 1400px;
  min-height: calc(100vh - 63px);
  padding: 24px 16px 48px;
}

.idea-layout {
  display: grid;
  gap: 24px;
  grid-template-columns: minmax(0, 1fr);
}

@media (width >= 60rem) {
  .idea-layout {
    grid-template-columns: 220px minmax(0, 1fr);
  }
}

.idea-sidebar {
  align-self: start;
  display: grid;
  gap: 12px;
}

.idea-sidebar__head {
  align-items: center;
  display: flex;
  justify-content: space-between;
}

.idea-sidebar__close {
  background: transparent;
  border: 0;
  color: #303030;
  cursor: pointer;
  display: none;
  font: inherit;
  font-size: 20px;
  padding: 4px 8px;
}

.idea-sidebar__backdrop {
  background: rgb(32 33 36 / 45%);
  inset: 0;
  position: fixed;
  z-index: 70;
}

.idea-filters {
  display: grid;
  gap: 4px;
}

.idea-filter {
  align-items: center;
  border-radius: 999px;
  color: #303030;
  display: flex;
  gap: 8px;
  justify-content: space-between;
  padding: 8px 12px;
  text-decoration: none;
}

.idea-filter:hover,
.idea-filter:focus-visible {
  background: #e4e4e4;
}

.idea-filter.is-active {
  background: #262626;
  border: 2px solid #dcdcdc;
  color: #dcdcdc;
}

.idea-filter__count {
  font-size: 12px;
  opacity: 0.7;
}

.idea-color-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.idea-color-filter {
  border: 2px solid #1f1f1f;
  border-radius: 999px;
  display: inline-flex;
  padding: 3px;
}

.idea-color-filter.is-active {
  background: #262626;
  border-color: #dcdcdc;
}

.idea-color-filter__dot {
  border: 1px solid #1f1f1f;
  border-radius: 50%;
  display: block;
  height: 18px;
  width: 18px;
}

.idea-color-filter__dot--default {
  background: #2c2e31;
}

.idea-color-filter__dot--red {
  background: #563433;
}

.idea-color-filter__dot--orange {
  background: #58402d;
}

.idea-color-filter__dot--yellow {
  background: #544b2d;
}

.idea-color-filter__dot--green {
  background: #304a37;
}

.idea-color-filter__dot--blue {
  background: #2c4059;
}

.idea-color-filter__dot--purple {
  background: #473851;
}

.idea-main {
  display: grid;
  gap: 16px;
  min-width: 0;
}

.idea-toolbar {
  align-items: center;
  display: flex;
  gap: 12px;
}

.idea-toolbar__menu {
  background: #e4e4e4;
  border: 2px solid #1f1f1f;
  border-radius: 8px;
  color: #303030;
  cursor: pointer;
  display: none;
  font: inherit;
  font-size: 18px;
  height: 38px;
  padding: 0 10px;
}

.idea-search {
  align-items: center;
  display: flex;
  flex: 1 1 auto;
  gap: 8px;
  min-width: 0;
}

.idea-search input[type="search"] {
  background: #e4e4e4;
  border: 2px solid #1f1f1f;
  border-radius: 999px;
  color: #303030;
  flex: 1 1 auto;
  font: inherit;
  min-width: 0;
  padding: 6px 14px;
  width: 100%;
}

.idea-composer {
  background: #d8d8d8;
  border: 2px solid #1f1f1f;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
}

.idea-composer__trigger {
  background: transparent;
  border: 0;
  color: #555555;
  cursor: text;
  display: block;
  font: inherit;
  font-size: 14px;
  min-height: 48px;
  padding: 0 16px;
  text-align: left;
  width: 100%;
}

.idea-composer--open .idea-composer__trigger {
  display: none;
}

.idea-composer__editor {
  display: grid;
  gap: 12px;
  padding: 16px;
}


.idea-composer__title,
.idea-composer__body {
  background: transparent;
  border: 0;
  color: #303030;
  font: inherit;
  outline: 0;
  padding: 0;
  width: 100%;
}

.idea-composer__title {
  font-size: 17px;
  font-weight: 700;
}

.idea-composer__body {
  line-height: 1.55;
  min-height: 44px;
  overflow: hidden;
  resize: none;
}

.idea-composer__colors,
.idea-composer__actions {
  display: flex;
  gap: 8px;
  justify-content: flex-end;
}


.idea-composer__image-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.idea-composer__image {
  position: relative;
}

.idea-composer__image-thumb {
  border: 1px solid #bdbdbd;
  border-radius: 6px;
  display: block;
  height: 72px;
  object-fit: cover;
  width: 72px;
}

.idea-composer__image-remove {
  background: #262626;
  border: 2px solid #dcdcdc;
  border-radius: 50%;
  color: #dcdcdc;
  cursor: pointer;
  font: inherit;
  height: 20px;
  line-height: 1;
  padding: 0;
  position: absolute;
  right: -6px;
  top: -6px;
  width: 20px;
}

.idea-composer__error {
  color: #1f1f1f;
  font-size: 13px;
  margin: 0;
}

.idea-composer__attachments {
  align-items: center;
  display: flex;
  gap: 8px;
  justify-content: flex-start;
}

.idea-composer__hint {
  color: #555555;
  font-size: 11px;
}

.idea-composer__file {
  height: 1px;
  opacity: 0;
  overflow: hidden;
  position: absolute;
  width: 1px;
}

.idea-card__image-wrap {
  margin-top: 8px;
  position: relative;
}

.idea-card__image {
  border-radius: 6px;
  display: block;
  height: 120px;
  object-fit: cover;
  width: 100%;
}

.idea-card__image-remove {
  background: #262626;
  border: 2px solid #dcdcdc;
  border-radius: 50%;
  color: #dcdcdc;
  cursor: pointer;
  font: inherit;
  height: 22px;
  line-height: 1;
  padding: 0;
  position: absolute;
  right: 6px;
  top: 6px;
  width: 22px;
}

.idea-swatch {
  border: 1px solid #eeeae0a6;
  border-radius: 50%;
  cursor: pointer;
  height: 24px;
  padding: 0;
  width: 24px;
}

.idea-swatch[aria-pressed="true"] {
  border-color: #ffffff;
  box-shadow: 0 0 0 2px #ffffff33;
  outline: 2px solid #1f1f1f;
  outline-offset: 1px;
}

.idea-swatch--default {
  background: #2c2e31;
}

.idea-swatch--red {
  background: #563433;
}

.idea-swatch--orange {
  background: #58402d;
}

.idea-swatch--yellow {
  background: #544b2d;
}

.idea-swatch--green {
  background: #304a37;
}

.idea-swatch--blue {
  background: #2c4059;
}

.idea-swatch--purple {
  background: #473851;
}

/* 列ごとに高さを詰めるメイソンリー。列の配置は idea-scripts.ts が計算する。 */
.idea-grid {
  display: block;
  max-width: 100%;
  min-width: 0;
  position: relative;
  width: 100%;
}

.idea-card {
  background: #d8d8d8;
  border: 2px solid #1f1f1f;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgb(0 0 0 / 8%);
  display: inline-block;
  margin: 0;
  padding: 38px 14px 42px;
  position: absolute;
  vertical-align: top;
  width: 220px;
}

.idea-card.is-selected {
  border-color: #1f1f1f;
  box-shadow: inset 4px 0 0 #1f1f1f, 0 1px 3px rgb(0 0 0 / 8%);
}

.idea-card__select-wrap {
  align-items: center;
  display: flex;
  height: 28px;
  justify-content: center;
  left: 4px;
  position: absolute;
  top: 4px;
  visibility: hidden;
  width: 28px;
  z-index: 3;
}

.idea-card__select {
  accent-color: #1f1f1f;
  cursor: pointer;
  height: 18px;
  width: 18px;
}

.idea-card__actions {
  inset: 0;
  pointer-events: none;
  position: absolute;
  visibility: hidden;
  z-index: 4;
}

.idea-card__bottom-actions {
  align-items: center;
  bottom: 6px;
  display: flex;
  gap: 2px;
  left: 6px;
  pointer-events: auto;
  position: absolute;
}

.idea-card__actions .idea-card__pin {
  pointer-events: auto;
  position: absolute;
  right: 6px;
  top: 6px;
}

.idea-card__icon {
  fill: none;
  height: 16px;
  stroke: currentColor;
  stroke-width: 1.5;
  width: 16px;
}

.idea-card__action {
  align-items: center;
  background: transparent;
  border: 0;
  border-radius: 50%;
  color: #eeeae0d9;
  cursor: pointer;
  display: inline-flex;
  font: inherit;
  font-size: 13px;
  height: 28px;
  justify-content: center;
  line-height: 1;
  list-style: none;
  padding: 0;
  width: 28px;
}

.idea-card__action:hover,
.idea-card__action:focus-visible {
  background: #ffffff1f;
}

.idea-card__action::-webkit-details-marker {
  display: none;
}

.idea-card__pin {
  background: transparent;
  border: 0;
  border-radius: 50%;
  color: #eeeae0;
  cursor: pointer;
  font: inherit;
  padding: 0;
}

/* ピン中は輪郭を強調する（塗りは使わない: 背景色と同化するため） */
.idea-card[data-idea-pinned="true"] .idea-card__pin .idea-card__icon {
  stroke-width: 2;
}

.idea-card__title {
  font-size: 16px;
  line-height: 1.4;
  margin: 0;
  min-height: 1.4em;
  outline: 0;
  overflow-wrap: anywhere;
  padding-right: 8px;
}

.idea-card__body {
  color: #555555;
  font-size: 14px;
  line-height: 1.55;
  margin: 8px 0 0;
  min-height: 1.55em;
  outline: 0;
  padding-right: 4px;
  white-space: pre-wrap;
  word-break: break-word;
}

.idea-card__title:empty::before,
.idea-card__body:empty::before {
  color: #eeeae080;
  content: attr(data-placeholder);
  pointer-events: none;
}

.idea-card__title:focus,
.idea-card__body:focus {
  background: #ffffff0d;
  box-shadow: 0 0 0 2px #ffffff33;
  border-radius: 4px;
}

/* 本文に貼り付けた画像はカード幅に収め、角を丸める。 */
.idea-card__image {
  border-radius: 8px;
  display: block;
  height: auto;
  margin: 6px 0;
  max-width: 100%;
}

.idea-card--default {
  background: #ffffff;
}

.idea-card--red {
  background: #ffe9e7;
}

.idea-card--orange {
  background: #ffeddc;
}

.idea-card--yellow {
  background: #fff5cf;
}

.idea-card--green {
  background: #e4f3df;
}

.idea-card--blue {
  background: #e1efff;
}

.idea-card--purple {
  background: #efe7fb;
}

.idea-empty {
  color: #555555;
}

.idea-sidebar__title {
  font-size: 13px;
  letter-spacing: 0.04em;
  margin: 0;
}

.idea-dates,
.idea-sort,
.idea-saved {
  display: grid;
  gap: 6px;
}

.idea-dates__row,
.idea-sort__row {
  align-items: center;
  display: flex;
  gap: 6px;
  justify-content: space-between;
}

.idea-dates__row select,
.idea-dates__row input,
.idea-sort__row select,
.idea-saved__input {
  background: #ffffff;
  border: 1px solid #bdbdbd;
  border-radius: 4px;
  font: inherit;
  min-width: 0;
  padding: 3px 6px;
}

.idea-dates__actions {
  align-items: center;
  display: flex;
  gap: 8px;
}

.idea-dates__clear {
  color: #555555;
  font-size: 16px;
  text-decoration: none;
}

.idea-dates__active {
  color: #555555;
  font-size: 12px;
  margin: 0;
}

.idea-saved__create {
  display: flex;
  gap: 6px;
}

.idea-saved__input {
  flex: 1 1 auto;
}

.idea-saved__empty {
  color: #555555;
  font-size: 12px;
  margin: 0;
}

.idea-saved__list {
  display: grid;
  gap: 4px;
  list-style: none;
  margin: 0;
  padding: 0;
}

.idea-saved__row {
  align-items: center;
  display: flex;
  gap: 4px;
}

.idea-saved__name {
  color: #303030;
  flex: 1 1 auto;
  font-size: 13px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.idea-saved__action {
  background: transparent;
  border: 0;
  color: #555555;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  padding: 2px 4px;
}

.idea-card__preview {
  display: grid;
  gap: 8px;
  grid-template-columns: 72px minmax(0, 1fr);
  margin-top: 8px;
}

.idea-card__preview-image {
  border: 1px solid #bdbdbd;
  border-radius: 6px;
  height: 72px;
  object-fit: cover;
  width: 72px;
}

.idea-card__preview-text {
  min-width: 0;
}

.idea-card__link {
  color: #1b4b8f;
  font-size: 12px;
  text-decoration: none;
}

.idea-card__preview-title {
  font-size: 13px;
  font-weight: 700;
  margin: 2px 0 0;
}

.idea-card__preview-description {
  color: #555555;
  font-size: 12px;
  line-height: 1.4;
  margin: 2px 0 0;
  max-height: 54px;
  overflow: hidden;
}

.idea-card__plain-link {
  margin: 8px 0 0;
}

/* Keep 踏襲: カードはダーク配色に固定（文字は明るい色） */
.idea-card {
  border-color: #00000026;
  color: #eeeae0;
}

.idea-card__title {
  color: #eeeae0;
}

.idea-card__body {
  color: #eeeae0d9;
}

.idea-card__link,
.idea-card__plain-link {
  background: #ffffff14;
  border-color: #ffffff33;
  color: #eeeae0;
}

.idea-card__preview {
  background: #ffffff14;
  border-color: #ffffff2e;
}

.idea-card__preview-title,
.idea-card__preview-description {
  color: #eeeae0cc;
}

.idea-card--default { background: #2c2e31; }
.idea-card--red { background: #563433; }
.idea-card--orange { background: #58402d; }
.idea-card--yellow { background: #544b2d; }
.idea-card--green { background: #304a37; }
.idea-card--blue { background: #2c4059; }
.idea-card--purple { background: #473851; }

/* Keep: カードの操作はホバー/フォーカス/タッチ/選択中に出す */
.idea-card[data-idea-pinned="true"] .idea-card__actions,
.idea-card:hover .idea-card__actions,
.idea-card:focus-within .idea-card__actions,
.idea-card.is-selected .idea-card__actions {
  visibility: visible;
}

.idea-card:hover .idea-card__select-wrap,
.idea-card:focus-within .idea-card__select-wrap,
.idea-card.is-selected .idea-card__select-wrap,
.page--idea.is-selecting .idea-card__select-wrap {
  visibility: visible;
}

@media (hover: none) {
  .idea-card__actions,
  .idea-card__select-wrap {
    visibility: visible;
  }
}

/* 検索欄の右に置く絞り込みメニュー */
.idea-menu {
  position: relative;
}

.idea-menu__panel {
  background: #ffffff;
  border: 1px solid #d8dde3;
  border-radius: 8px;
  box-shadow: 0 8px 24px rgb(31 35 40 / 16%);
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  position: absolute;
  right: 0;
  top: 34px;
  width: 280px;
  z-index: 20;
}

/* Keep のノート画面 */
.idea-detail {
  align-items: center;
  display: flex;
  inset: 0;
  justify-content: center;
  position: fixed;
  z-index: 100;
}


.idea-detail__backdrop {
  background: rgb(32 33 36 / 50%);
  inset: 0;
  position: absolute;
}

.idea-detail__dialog {
  background: #2c2e31;
  border-radius: 8px;
  box-shadow: 0 12px 32px rgb(0 0 0 / 32%);
  color: #eeeae0;
  display: flex;
  flex-direction: column;
  max-height: 86vh;
  max-width: calc(100vw - 32px);
  position: relative;
  width: 620px;
}

.idea-detail__dialog[data-idea-color="default"] { background: #2c2e31; }
.idea-detail__dialog[data-idea-color="red"] { background: #563433; }
.idea-detail__dialog[data-idea-color="orange"] { background: #58402d; }
.idea-detail__dialog[data-idea-color="yellow"] { background: #544b2d; }
.idea-detail__dialog[data-idea-color="green"] { background: #304a37; }
.idea-detail__dialog[data-idea-color="blue"] { background: #2c4059; }
.idea-detail__dialog[data-idea-color="purple"] { background: #473851; }

.idea-detail__head {
  align-items: flex-start;
  display: flex;
  gap: 8px;
  padding: 16px 16px 0;
}

.idea-detail__title {
  background: transparent;
  border: 0;
  color: #eeeae0;
  flex: 1;
  font: inherit;
  font-size: 19px;
  font-weight: 600;
  min-width: 0;
  padding: 0;
}

.idea-detail__pin {
  background: transparent;
  border: 0;
  border-radius: 50%;
  color: #eeeae0a6;
  cursor: pointer;
  font-size: 14px;
  height: 30px;
  width: 30px;
}

.idea-detail__pin .idea-card__icon,
.idea-detail__icon .idea-card__icon {
  height: 16px;
  width: 16px;
}

.idea-detail__pin[aria-pressed="true"] {
  background: #ffffff26;
  color: #ffffff;
}

/* 本文側だけがスクロールする（本文欄は中身に合わせて伸びる）。 */
.idea-detail__body {
  min-height: 0;
  overflow-y: auto;
  scrollbar-color: #ffffff59 transparent;
  scrollbar-width: thin;
}

.idea-detail__body::-webkit-scrollbar {
  width: 8px;
}

.idea-detail__body::-webkit-scrollbar-thumb {
  background: #ffffff59;
  border-radius: 8px;
}

.idea-detail__text {
  background: transparent;
  border: 0;
  color: #eeeae0e6;
  display: block;
  font: inherit;
  font-size: 13px;
  line-height: 1.7;
  margin: 4px 16px 0;
  min-height: 0;
  overflow: hidden;
  resize: none;
  width: calc(100% - 32px);
}

.idea-detail__images {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px 16px 0;
}

.idea-detail__thumb {
  position: relative;
}

.idea-detail__thumb img {
  border-radius: 6px;
  height: 72px;
  object-fit: cover;
  width: 96px;
}

.idea-detail__thumb button {
  background: #1b1f24;
  border: 0;
  border-radius: 50%;
  color: #ffffff;
  cursor: pointer;
  font-size: 10px;
  height: 18px;
  position: absolute;
  right: -6px;
  top: -6px;
  width: 18px;
}

.idea-detail__bar {
  align-items: center;
  display: flex;
  gap: 2px;
  padding: 8px 10px 10px;
}

.idea-detail__icon {
  background: transparent;
  border: 0;
  border-radius: 50%;
  color: #eeeae0d9;
  cursor: pointer;
  font-size: 13px;
  height: 30px;
  list-style: none;
  width: 30px;
}

.idea-detail__icon:hover {
  background: #ffffff1f;
}

.idea-detail__more {
  position: relative;
}

.idea-detail__more summary::-webkit-details-marker {
  display: none;
}

.idea-detail__menu {
  background: #ffffff;
  border-radius: 6px;
  bottom: 36px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 30%);
  color: #1b1f24;
  display: flex;
  flex-direction: column;
  gap: 2px;
  left: 0;
  padding: 6px;
  position: absolute;
  width: 176px;
  z-index: 5;
}

.idea-detail__menu button,
.idea-detail__menu select {
  background: transparent;
  border: 0;
  border-radius: 4px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  padding: 6px 8px;
  text-align: left;
}

.idea-detail__menu button:hover {
  background: #f1f3f4;
}

.idea-detail__swatches {
  display: flex;
  gap: 6px;
  padding: 0 6px;
}


.idea-detail__close {
  background: transparent;
  border: 0;
  color: #eeeae0d9;
  cursor: pointer;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  margin-left: auto;
  padding: 6px 14px;
}

.idea-detail__error {
  color: #ffb4a9;
  font-size: 12px;
  margin: 0 16px 10px;
}


/* 既存 Idea（カード・詳細）への添付と、R2 添付のチップ表示 */
.idea-card--dragover {
  border-color: #7fd1a3;
  box-shadow: inset 0 0 0 2px #7fd1a3;
}

.idea-card__attachment-drop {
  align-items: center;
  background: #00000073;
  border: 2px dashed #7fd1a3;
  border-radius: 8px;
  color: #d7f5e4;
  display: flex;
  font-size: 12px;
  font-weight: 700;
  inset: 0;
  justify-content: center;
  position: absolute;
  z-index: 2;
}


.idea-card__attachments {
  display: grid;
  gap: 6px;
  margin-top: 8px;
}

.idea-card__attachment-count {
  color: #eeeae0b3;
  font-size: 11px;
}


.idea-card__attachment-items,
.idea-detail__attachment-items {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.idea-card__attachment-status,
.idea-detail__attachment-status {
  color: #eeeae0b3;
  font-size: 11px;
  margin: 0;
}


.idea-card__attachment-status[data-idea-attachment-status-bad="true"],
.idea-detail__attachment-status[data-idea-attachment-status-bad="true"] {
  color: #ffb4a9;
}

.idea-attachment {
  align-items: center;
  background: #ffffff14;
  border: 1px solid #ffffff2e;
  border-radius: 8px;
  color: #eeeae0;
  display: inline-flex;
  font-size: 11px;
  gap: 5px;
  max-width: 100%;
  padding: 3px 6px;
}

.idea-attachment__thumb {
  border-radius: 4px;
  height: 28px;
  object-fit: cover;
  width: 28px;
}

.idea-attachment__icon {
  font-size: 13px;
}

.idea-attachment__name {
  max-width: 130px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.idea-attachment__size {
  color: #eeeae099;
}

.idea-attachment__remove {
  background: transparent;
  border: 0;
  color: #eeeae0b3;
  cursor: pointer;
  font: inherit;
  line-height: 1;
  padding: 0 2px;
}

.idea-attachment__retry,
.idea-attachment__download {
  background: transparent;
  border: 0;
  color: #a3caff;
  cursor: pointer;
  font: inherit;
  padding: 0 2px;
  text-decoration: underline;
}

.idea-attachment__progress {
  background: #ffffff1f;
  border-radius: 999px;
  height: 4px;
  overflow: hidden;
  width: 100%;
}


.idea-attachment__progress i {
  background: #7fd1a3;
  display: block;
  height: 100%;
  transition: width 0.2s;
  width: 0;
}

.idea-detail__attachments {
  display: grid;
  gap: 8px;
  padding: 8px 16px 0;
}

.idea-detail__attachment {
  display: grid;
  gap: 6px;
}

.idea-attachment__tabs {
  display: flex;
  gap: 4px;
}

.idea-attachment__tab {
  background: transparent;
  border: 1px solid #ffffff2e;
  border-radius: 999px;
  color: #eeeae0b3;
  cursor: pointer;
  font: inherit;
  font-size: 11px;
  padding: 2px 10px;
}

.idea-attachment__tab.is-active {
  background: #eeeae0;
  border-color: #eeeae0;
  color: #18191b;
}

.idea-attachment__view {
  background: #ffffff0f;
  border: 1px solid #ffffff2e;
  border-radius: 8px;
  overflow: hidden;
}

.idea-attachment__frame {
  background: #ffffff;
  border: 0;
  display: block;
  height: 200px;
  width: 100%;
}

.idea-attachment__preview-image {
  display: block;
  max-height: 240px;
  max-width: 100%;
}

.idea-attachment__source {
  color: #eeeae0d9;
  font: 11px/1.5 ui-monospace, Menlo, monospace;
  margin: 0;
  max-height: 200px;
  overflow: auto;
  padding: 8px;
  white-space: pre-wrap;
}

.idea-attachment__download {
  display: inline-block;
  font-size: 12px;
  padding: 6px 8px;
}

.idea-detail__drop {
  align-items: center;
  background: #000000a6;
  border: 2px dashed #7fd1a3;
  border-radius: 8px;
  color: #d7f5e4;
  display: flex;
  font-size: 13px;
  font-weight: 700;
  inset: 0;
  justify-content: center;
  margin: 0;
  position: absolute;
  z-index: 3;
}


.idea-composer__image-icon {
  font-size: 22px;
}

.idea-composer__image-name {
  display: block;
  font-size: 11px;
  max-width: 72px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.idea-composer__image-size {
  color: #555555;
  display: block;
  font-size: 10px;
}

.idea-composer__image-error {
  color: #8a1f10;
  display: block;
  font-size: 10px;
  max-width: 96px;
}

/* Ideas の本文は WYSIWYG。背景・文字色は従来のエディタ（composer / detail）に合わせる。 */
.idea-body-editor {
  display: grid;
  min-width: 0;
}

.idea-body-editor__surface {
  outline: 0;
  white-space: pre-wrap;
  word-break: break-word;
}

.idea-body-editor__surface img {
  border-radius: 6px;
  display: block;
  margin: 6px 0;
  max-width: 100%;
}

.idea-composer__body.idea-body-editor__surface {
  min-height: 44px;
}

.idea-body-editor__surface:empty::before {
  color: #8b8b8b;
  content: attr(data-placeholder);
  pointer-events: none;
}

.idea-detail__text.idea-body-editor__surface {
  min-height: 32px;
}


.idea-card__palette {
  background: #ffffff;
  border: 1px solid #d8dde3;
  border-radius: 10px;
  bottom: 42px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 28%);
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  left: 6px;
  padding: 8px;
  position: absolute;
  width: 206px;
  z-index: 12;
}

.idea-card__more {
  position: relative;
}

.idea-card__more-menu {
  background: #ffffff;
  border-radius: 6px;
  bottom: 32px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 30%);
  color: #1b1f24;
  display: flex;
  flex-direction: column;
  left: 0;
  padding: 4px;
  position: absolute;
  width: 140px;
  z-index: 14;
}

.idea-card__more-menu button {
  background: transparent;
  border: 0;
  border-radius: 4px;
  color: inherit;
  cursor: pointer;
  font: inherit;
  font-size: 12px;
  padding: 6px 8px;
  text-align: left;
  white-space: nowrap;
}

.idea-card__more-menu button:hover {
  background: #f1f3f4;
}

.idea-chips {
  align-items: flex-start;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-width: 100%;
  min-width: 0;
}

.idea-chip {
  align-items: center;
  background: #d8d8d8;
  border: 2px solid #1f1f1f;
  border-radius: 12px;
  box-sizing: border-box;
  flex: 0 0 auto;
  gap: 8px;
  min-width: 0;
  padding: 8px 12px;
}

.idea-chip--colors {
  align-items: center;
  border-radius: 999px;
  display: flex;
}

.idea-chip__label {
  color: #303030;
  font-size: 12px;
  font-weight: 700;
  white-space: nowrap;
}

.idea-chip .idea-color-filters {
  flex-wrap: nowrap;
  gap: 4px;
}

.idea-chip.idea-dates,
.idea-chip.idea-sort,
.idea-chip.idea-saved,
.idea-dates,
.idea-sort,
.idea-saved {
  display: grid;
  gap: 6px;
}

.idea-chip.idea-dates,
.idea-chip.idea-sort,
.idea-chip.idea-saved {
  align-items: stretch;
  border-radius: 12px;
  flex: 0 0 auto;
}

.idea-chip.idea-dates {
  min-width: 260px;
}

.idea-chip.idea-sort {
  min-width: 210px;
}

.idea-chip.idea-saved {
  min-width: 220px;
}

.idea-dates__row > span,
.idea-sort__row > span {
  flex: 0 0 auto;
  white-space: nowrap;
}

.idea-dates__row select,
.idea-dates__row input,
.idea-sort__row select,
.idea-saved__input {
  flex: 1 1 auto;
  min-width: 0;
}

.idea-dates__actions .button,
.idea-saved__create .button {
  flex: 0 0 auto;
  white-space: nowrap;
}

.idea-chip .idea-sidebar__title {
  display: none;
}

.idea-trash-notice {
  background: #d8d8d8;
  border: 2px solid #1f1f1f;
  border-radius: 8px;
  color: #303030;
  font-size: 13px;
  margin: 0;
  padding: 8px 12px;
}

.idea-bulk-bar {
  align-items: center;
  background: #262626;
  border: 2px solid #dcdcdc;
  border-radius: 999px;
  bottom: 16px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
  color: #dcdcdc;
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  justify-content: center;
  left: 50%;
  max-width: calc(100vw - 24px);
  padding: 8px 14px;
  position: fixed;
  transform: translateX(-50%);
  z-index: 95;
}

.idea-bulk-bar .button {
  background: transparent;
  border-color: #dcdcdc;
  color: #dcdcdc;
}

.idea-bulk-bar__count {
  font-size: 13px;
  font-weight: 700;
  white-space: nowrap;
}

.idea-bulk-bar__colors {
  display: flex;
  gap: 4px;
}

.idea-snackbar {
  align-items: center;
  background: #262626;
  border: 2px solid #dcdcdc;
  border-radius: 8px;
  bottom: 16px;
  box-shadow: 0 8px 24px rgb(0 0 0 / 30%);
  color: #dcdcdc;
  display: flex;
  gap: 14px;
  left: 50%;
  max-width: calc(100vw - 24px);
  padding: 10px 16px;
  position: fixed;
  transform: translateX(-50%);
  z-index: 96;
}

.idea-snackbar button {
  background: transparent;
  border: 0;
  color: #a3caff;
  cursor: pointer;
  font: inherit;
  font-weight: 700;
  padding: 0;
  text-decoration: underline;
  white-space: nowrap;
}

@media (width < 60rem) {
  .idea-sidebar {
    background: #d8d8d8;
    border-right: 2px solid #1f1f1f;
    bottom: 0;
    left: 0;
    max-width: min(280px, 86vw);
    overflow-y: auto;
    padding: 16px;
    position: fixed;
    top: 0;
    transform: translateX(-100%);
    transition: transform 0.18s ease;
    width: 280px;
    z-index: 80;
  }

  .page--idea.is-sidebar-open .idea-sidebar {
    transform: translateX(0);
  }

  .idea-sidebar__head {
    display: flex;
  }

  .idea-sidebar__close,
  .idea-toolbar__menu {
    display: inline-flex;
  }

  .idea-chips {
    flex-wrap: nowrap;
    overflow-x: auto;
    padding-bottom: 4px;
    scrollbar-width: thin;
  }

  .idea-chip {
    max-width: 86vw;
  }

  .idea-chip.idea-dates,
  .idea-chip.idea-sort,
  .idea-chip.idea-saved {
    width: min(320px, 86vw);
  }

  .idea-search input[type="search"] {
    min-width: 0;
  }

  .idea-snackbar {
    bottom: 72px;
  }
}
`;
