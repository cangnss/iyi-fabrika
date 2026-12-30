-- up
-- The machines, as the site and machines.json name them.
CREATE TABLE machines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT '',
  simulated BOOLEAN NOT NULL DEFAULT 1,
  active BOOLEAN NOT NULL DEFAULT 1,
  created_at DATETIME,
  updated_at DATETIME
);
-- What each said last. Only the recorder writes it: the site saves whole rows, and one
-- saved in between would put an old reading back.
CREATE TABLE conditions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER NOT NULL UNIQUE REFERENCES machines(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  measures TEXT NOT NULL DEFAULT '[]',
  latest TEXT NOT NULL DEFAULT '{}',
  error TEXT,
  read_at DATETIME NOT NULL,
  counter INTEGER,
  run TEXT NOT NULL,
  number INTEGER NOT NULL,
  missing INTEGER NOT NULL DEFAULT 0
);
-- How long a machine ran, stood still or did not answer. `ended_at` moves on
-- with every reading, so the last one of a machine is the present one.
CREATE TABLE periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  state TEXT NOT NULL,
  started_at DATETIME NOT NULL,
  ended_at DATETIME NOT NULL
);
CREATE INDEX periods_by_machine ON periods (machine_id, ended_at);
-- The values, one row a minute.
CREATE TABLE samples (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  minute DATETIME NOT NULL,
  readings INTEGER NOT NULL,
  low REAL NOT NULL,
  high REAL NOT NULL,
  total REAL NOT NULL,
  UNIQUE (machine_id, name, minute)
);
-- What was made, one row a minute.
CREATE TABLE outputs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  machine_id INTEGER NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
  minute DATETIME NOT NULL,
  pieces INTEGER NOT NULL,
  UNIQUE (machine_id, minute)
);

-- down
DROP TABLE outputs;
DROP TABLE samples;
DROP TABLE periods;
DROP TABLE conditions;
DROP TABLE machines;
