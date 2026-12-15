-- クイックキャプチャのタイトルを任意にし、本文だけのメモを保存できるようにする。
-- SQLite は CHECK 制約を直接変更できないため、ideas テーブルを作り直す。
CREATE TABLE ideas_new (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 0 AND 256),
  body TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'default' CHECK (color IN ('default', 'red', 'orange', 'yellow', 'green', 'blue', 'purple')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  preview_title TEXT,
  preview_description TEXT,
  preview_image TEXT,
  preview_domain TEXT,
  preview_fetched_at TEXT,
  archived_at TEXT,
  deleted_at TEXT
);

INSERT INTO ideas_new (
  id, owner_id, title, body, color, pinned, created_at, updated_at,
  preview_title, preview_description, preview_image, preview_domain, preview_fetched_at,
  archived_at, deleted_at
)
SELECT
  id, owner_id, title, body, color, pinned, created_at, updated_at,
  preview_title, preview_description, preview_image, preview_domain, preview_fetched_at,
  archived_at, deleted_at
FROM ideas;

DROP TABLE ideas;
ALTER TABLE ideas_new RENAME TO ideas;

CREATE INDEX IF NOT EXISTS ideas_owner_pinned_updated_idx ON ideas (owner_id, pinned, updated_at);
CREATE INDEX IF NOT EXISTS ideas_owner_archived_updated_idx ON ideas (owner_id, archived_at, updated_at);
CREATE INDEX IF NOT EXISTS ideas_owner_deleted_updated_idx ON ideas (owner_id, deleted_at, updated_at);
