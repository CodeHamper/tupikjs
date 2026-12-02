-- Output of D1SessionStore.schema(): the store keeps only sha256(session id).
CREATE TABLE IF NOT EXISTS tupik_sessions (key TEXT PRIMARY KEY, user_id TEXT, record TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS tupik_sessions_user_id ON tupik_sessions (user_id);
CREATE INDEX IF NOT EXISTS tupik_sessions_expires_at ON tupik_sessions (expires_at);
