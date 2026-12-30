-- up
-- Who may open the site, and what each may do there.
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  encrypted_password TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'viewer',
  active BOOLEAN NOT NULL DEFAULT 1,
  remember_created_at DATETIME,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_at DATETIME,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX users_email ON users (email);
-- Who gave a reason. Those from before nobody signed in have none.
ALTER TABLE reasons ADD COLUMN user_id INTEGER;

-- down
ALTER TABLE reasons DROP COLUMN user_id;
DROP TABLE users;
