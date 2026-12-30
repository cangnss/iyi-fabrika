-- up
-- Why a machine stood still, as the operator says. A table of its own: the
-- recorder goes on writing the period while somebody gives its reason.
CREATE TABLE reasons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_id INTEGER NOT NULL UNIQUE REFERENCES periods(id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  created_at DATETIME,
  updated_at DATETIME
);

-- down
DROP TABLE reasons;
