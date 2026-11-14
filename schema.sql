-- ============================================================
-- RollCall V2 schema  —  rollcall-v2-db
-- Run via:  wrangler d1 execute rollcall-v2-db --file=schema_v2.sql
-- Safe to re-run: all CREATE TABLE uses IF NOT EXISTS,
-- ALTER TABLE uses IF NOT EXISTS (D1 supports this via PRAGMA).
-- ============================================================

-- ── Core tables (carry over from V1, with additions) ────────

CREATE TABLE IF NOT EXISTS labourers (
  phone       TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  civil_id    TEXT,
  team        TEXT NOT NULL DEFAULT 'FOREMAN',
  nationality TEXT,                          -- V2 addition
  is_casual   INTEGER NOT NULL DEFAULT 0,
  is_active   INTEGER NOT NULL DEFAULT 1,
  confirmed   INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token            TEXT PRIMARY KEY,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  supervisor_phone TEXT,                     -- V2 addition
  created_at       INTEGER NOT NULL,
  expires_at       INTEGER NOT NULL,
  revoked          INTEGER NOT NULL DEFAULT 0,  -- V2 addition
  confirmed        INTEGER NOT NULL DEFAULT 0   -- V2 addition
);

CREATE TABLE IF NOT EXISTS attendance (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  phone            TEXT NOT NULL,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  scanned_at       INTEGER NOT NULL,
  token            TEXT NOT NULL,
  ot_hours         REAL,                     -- V2 addition
  ot_scanned_at    INTEGER,                  -- V2 addition
  supervisor_phone TEXT,                     -- V2 addition
  UNIQUE(phone, site, date)
);

CREATE TABLE IF NOT EXISTS login_fail (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);

-- ── V2 new tables ────────────────────────────────────────────

CREATE TABLE IF NOT EXISTS supervisors (
  phone            TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  role             TEXT NOT NULL DEFAULT 'supervisor',  -- supervisor | engineer | driver
  is_active        INTEGER NOT NULL DEFAULT 1,
  telegram_chat_id TEXT,       -- store engineer Telegram chat IDs here
  created_at       INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS equipment_log (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  equipment_type   TEXT NOT NULL,
  vendor           TEXT,
  count            INTEGER NOT NULL DEFAULT 1,
  status           TEXT NOT NULL DEFAULT 'present',   -- present | idle
  idle_reason      TEXT,
  ot_hours         REAL NOT NULL DEFAULT 0,
  operator_name    TEXT,
  remarks          TEXT,
  supervisor_phone TEXT,
  logged_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS supply_log (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  item             TEXT NOT NULL,
  quantity         REAL NOT NULL DEFAULT 0,
  unit             TEXT,
  remarks          TEXT,
  supervisor_phone TEXT,
  logged_at        INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS driver_log (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_phone     TEXT NOT NULL,
  driver_name      TEXT NOT NULL,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  vehicle_id       INTEGER NOT NULL,
  notes            TEXT,
  punch_in         INTEGER,         -- epoch ms
  punch_out        INTEGER,         -- epoch ms, NULL = still out
  ot_hours         REAL,            -- calculated on punch_out
  supervisor_phone TEXT             -- future use
);

CREATE TABLE IF NOT EXISTS vehicles (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  plate      TEXT,
  type       TEXT,                  -- truck | pickup | crane | etc.
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS scan_removals (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  attendance_id    INTEGER NOT NULL,
  supervisor_phone TEXT NOT NULL,
  reason           TEXT,
  removed_at       INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- ── Indexes ──────────────────────────────────────────────────

CREATE INDEX IF NOT EXISTS idx_att_date     ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_att_phone    ON attendance(phone);
CREATE INDEX IF NOT EXISTS idx_att_token    ON attendance(token);
CREATE INDEX IF NOT EXISTS idx_ses_date     ON sessions(date);
CREATE INDEX IF NOT EXISTS idx_eqlog_site   ON equipment_log(site, date);
CREATE INDEX IF NOT EXISTS idx_suplog_site  ON supply_log(site, date);
CREATE INDEX IF NOT EXISTS idx_drlog_phone  ON driver_log(driver_phone, date);
CREATE INDEX IF NOT EXISTS idx_drlog_date   ON driver_log(date);

-- ── Default settings ─────────────────────────────────────────

INSERT OR IGNORE INTO settings(key, value) VALUES('session_hours', '8');
INSERT OR IGNORE INTO settings(key, value) VALUES('tz_offset',     '3');
