-- up
-- What came in the last minutes, one by one, for the live page.
CREATE TABLE readings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  number INTEGER NOT NULL,
  read_at DATETIME NOT NULL,
  state TEXT NOT NULL,
  counter INTEGER,
  said TEXT NOT NULL
);
CREATE INDEX readings_by_machine ON readings (machine_id, read_at);

-- down
DROP TABLE readings;
