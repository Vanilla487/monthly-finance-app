-- MON-62 (first part): the starting savings figure. 'adjustment' is for the
-- later "Finish month" step, where the real total is compared with the expected one.
CREATE TABLE savings_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  month TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('start', 'adjustment')),
  amount REAL NOT NULL,
  note TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX one_savings_start ON savings_entries (type) WHERE type = 'start';
