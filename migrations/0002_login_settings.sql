ALTER TABLE accounts ADD COLUMN username TEXT;
ALTER TABLE accounts ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0 CHECK (is_admin IN (0, 1));

CREATE UNIQUE INDEX accounts_login_name ON accounts (COALESCE(username, email) COLLATE NOCASE);

CREATE TABLE login_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  login_required INTEGER NOT NULL CHECK (login_required IN (0, 1)),
  turnstile_enabled INTEGER NOT NULL CHECK (turnstile_enabled IN (0, 1))
);

INSERT INTO login_settings VALUES (1, 1, 1);

CREATE TABLE login_attempts (
  client_hash TEXT NOT NULL,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL,
  PRIMARY KEY (window_start, client_hash)
);
