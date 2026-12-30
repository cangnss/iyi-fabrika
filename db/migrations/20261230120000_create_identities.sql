-- up
-- The accounts elsewhere that users sign in with: who signed it, and the name
-- it gives the user, which stays when an address changes.
CREATE TABLE identities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  issuer TEXT NOT NULL,
  subject TEXT NOT NULL,
  created_at DATETIME,
  updated_at DATETIME,
  UNIQUE (issuer, subject),
  UNIQUE (user_id, issuer)
);

-- down
DROP TABLE identities;
