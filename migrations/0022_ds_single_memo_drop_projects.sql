-- Migration number: 0022
CREATE TABLE IF NOT EXISTS ds_memos (
  owner_id TEXT PRIMARY KEY,
  content TEXT NOT NULL,
  version INTEGER NOT NULL,
  updated_at TEXT NOT NULL
);

DROP INDEX IF EXISTS tasks_project_idx;
ALTER TABLE tasks DROP COLUMN project;
DROP TABLE IF EXISTS projects;
