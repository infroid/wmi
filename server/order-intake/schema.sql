CREATE TABLE IF NOT EXISTS commissions (
  reference  TEXT PRIMARY KEY,
  created_at TEXT NOT NULL,
  name       TEXT NOT NULL,
  reach      TEXT NOT NULL,
  city       TEXT NOT NULL DEFAULT '',
  message    TEXT NOT NULL DEFAULT '',
  design     TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'new'
);
