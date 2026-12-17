-- ゴミ箱のメモを ideas から分離し、30日後の自動削除で扱いやすくする。
CREATE TABLE IF NOT EXISTS ideas_trash (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 0 AND 256),
  body TEXT NOT NULL DEFAULT '',
  color TEXT NOT NULL DEFAULT 'default' CHECK (color IN ('default', 'red', 'orange', 'yellow', 'green', 'blue', 'purple')),
  pinned INTEGER NOT NULL DEFAULT 0 CHECK (pinned IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NOT NULL,
  preview_title TEXT,
  preview_description TEXT,
  preview_image TEXT,
  preview_domain TEXT,
  preview_fetched_at TEXT
);

CREATE INDEX IF NOT EXISTS ideas_trash_owner_deleted_idx ON ideas_trash (owner_id, deleted_at);

INSERT INTO ideas_trash (
  id, owner_id, title, body, color, pinned, created_at, updated_at, deleted_at,
  preview_title, preview_description, preview_image, preview_domain, preview_fetched_at
)
SELECT
  id, owner_id, title, body, color, pinned, created_at, updated_at, COALESCE(deleted_at, updated_at),
  preview_title, preview_description, preview_image, preview_domain, preview_fetched_at
FROM ideas
WHERE deleted_at IS NOT NULL;

DELETE FROM ideas WHERE deleted_at IS NOT NULL;
