-- RollCall database (Cloudflare D1 / SQLite)
CREATE TABLE IF NOT EXISTS labourers (
  phone       TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  civil_id    TEXT,
  team        TEXT NOT NULL DEFAULT 'FOREMAN',
  is_casual   INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1,
  confirmed   INTEGER NOT NULL DEFAULT 1,
  created_at  INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (
  token       TEXT PRIMARY KEY,
  site        TEXT NOT NULL,
  date        TEXT NOT NULL,
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_sessions_date ON sessions(date);
CREATE TABLE IF NOT EXISTS attendance (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  phone       TEXT NOT NULL,
  site        TEXT NOT NULL,
  date        TEXT NOT NULL,
  scanned_at  INTEGER NOT NULL,
  token       TEXT NOT NULL,
  UNIQUE(phone, site, date)
);
CREATE INDEX IF NOT EXISTS idx_att_date ON attendance(date);
CREATE TABLE IF NOT EXISTS login_fail (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);
