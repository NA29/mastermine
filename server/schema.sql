-- Accounts are a passkey and nothing else.
CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, made INTEGER NOT NULL, nick TEXT NOT NULL DEFAULT '', erased INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS creds (id TEXT PRIMARY KEY, user TEXT NOT NULL, key TEXT NOT NULL, counter INTEGER NOT NULL, transports TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS creds_user ON creds (user);
-- Only a hash of the token is kept, so this table cannot be used to sign in.
CREATE TABLE IF NOT EXISTS sessions (hash TEXT PRIMARY KEY, user TEXT NOT NULL, until INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions (user);
CREATE TABLE IF NOT EXISTS challenges (id TEXT PRIMARY KEY, challenge TEXT NOT NULL, user TEXT, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS logs (user TEXT NOT NULL, device TEXT NOT NULL, log TEXT NOT NULL, at INTEGER NOT NULL, PRIMARY KEY (user, device));
-- Counters, not events. Nothing here belongs to anyone.
CREATE TABLE IF NOT EXISTS tally (day TEXT NOT NULL, what TEXT NOT NULL, level TEXT NOT NULL, detail TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, what, level, detail)) WITHOUT ROWID;
