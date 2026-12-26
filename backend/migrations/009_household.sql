-- MON-57: the household as data. member_id NULL on an account = joint.
CREATE TABLE members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'blue',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

ALTER TABLE accounts ADD COLUMN iban TEXT;
ALTER TABLE accounts ADD COLUMN member_id INTEGER REFERENCES members(id);
ALTER TABLE accounts ADD COLUMN currency TEXT NOT NULL DEFAULT 'EUR';

CREATE TABLE app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
