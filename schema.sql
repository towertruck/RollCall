-- ============================================================
-- RollCall V2.2  —  rollcall-v2-db  (fresh build)
-- Paste into: Cloudflare D1 → rollcall-v2-db → Console → Execute
-- ============================================================

DROP TABLE IF EXISTS attendance;
DROP TABLE IF EXISTS sessions;
DROP TABLE IF EXISTS labourers;
DROP TABLE IF EXISTS supervisors;
DROP TABLE IF EXISTS sites;
DROP TABLE IF EXISTS site_access;
DROP TABLE IF EXISTS pending_labourers;
DROP TABLE IF EXISTS overtime_log;
DROP TABLE IF EXISTS equipment_log;
DROP TABLE IF EXISTS supply_log;
DROP TABLE IF EXISTS driver_trips;
DROP TABLE IF EXISTS driver_log;
DROP TABLE IF EXISTS vehicles;
DROP TABLE IF EXISTS payroll_periods;
DROP TABLE IF EXISTS scan_removals;
DROP TABLE IF EXISTS login_fail;
DROP TABLE IF EXISTS settings;

-- ── Sites registry (drives Admin "create site" + Supervisor big buttons) ──
CREATE TABLE sites (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL UNIQUE,        -- also the Excel tab name
  location   TEXT,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

-- Optional restriction: if a supervisor has rows here, they ONLY see these sites.
-- If they have NO rows, they see ALL active sites (your "people keep changing" rule).
CREATE TABLE site_access (
  site             TEXT NOT NULL,
  supervisor_phone TEXT NOT NULL,
  PRIMARY KEY (site, supervisor_phone)
);

-- ── People ──
CREATE TABLE labourers (
  phone            TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  civil_id         TEXT,
  team             TEXT NOT NULL DEFAULT 'FOREMAN',   -- SANJEEV | FOREMAN
  nationality      TEXT,
  lang             TEXT,                              -- override; else predicted from nationality
  telegram_chat_id TEXT,                              -- for present/absent proof messages
  is_casual        INTEGER NOT NULL DEFAULT 0,
  is_active        INTEGER NOT NULL DEFAULT 1,
  confirmed        INTEGER NOT NULL DEFAULT 0,
  created_at       INTEGER NOT NULL
);

CREATE TABLE supervisors (
  phone            TEXT PRIMARY KEY,
  name             TEXT NOT NULL,
  role             TEXT NOT NULL DEFAULT 'supervisor', -- supervisor | engineer | driver | admin
  is_active        INTEGER NOT NULL DEFAULT 1,
  telegram_chat_id TEXT,
  preferred_lang   TEXT NOT NULL DEFAULT 'en',
  created_at       INTEGER NOT NULL DEFAULT 0
);

-- ── QR sessions (site stays TEXT = Excel tab name) ──
CREATE TABLE sessions (
  token            TEXT PRIMARY KEY,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  supervisor_phone TEXT,                  -- WHO generated this QR (admin audit)
  created_at       INTEGER NOT NULL,
  expires_at       INTEGER NOT NULL,
  revoked          INTEGER NOT NULL DEFAULT 0,
  confirmed        INTEGER NOT NULL DEFAULT 0
);

-- ── Attendance (soft approve/deny — never hard delete) ──
CREATE TABLE attendance (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  phone            TEXT NOT NULL,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  scanned_at       INTEGER NOT NULL,
  token            TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'approved',  -- approved | denied | pending
  supervisor_phone TEXT,
  UNIQUE(phone, site, date)
);

-- ── Self-registration queue (name + phone + nationality + team) ──
CREATE TABLE pending_labourers (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  phone            TEXT NOT NULL,
  name             TEXT NOT NULL,
  nationality      TEXT,
  team             TEXT NOT NULL DEFAULT 'FOREMAN',
  site             TEXT NOT NULL,
  supervisor_phone TEXT,
  token            TEXT,
  scanned_at       INTEGER NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | denied
  approved_by      TEXT,
  approved_at      INTEGER,
  created_at       INTEGER NOT NULL
);

-- ── Overtime: supervisor/engineer marks → admin approves ──
CREATE TABLE overtime_log (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  phone            TEXT,                  -- labourer (NULL if equipment OT)
  equipment_log_id INTEGER,               -- equipment (NULL if labourer OT)
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  ot_hours         REAL NOT NULL,
  marked_by        TEXT NOT NULL,
  status           TEXT NOT NULL DEFAULT 'pending',   -- pending | approved | denied
  approved_by      TEXT,
  approved_at      INTEGER,
  remarks          TEXT,
  created_at       INTEGER NOT NULL
);

-- ── Equipment & supply ──
CREATE TABLE equipment_log (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  equipment_type   TEXT NOT NULL,
  vendor           TEXT,
  count            INTEGER NOT NULL DEFAULT 1,
  status           TEXT NOT NULL DEFAULT 'present',   -- present | idle
  idle_reason      TEXT,
  operator_name    TEXT,
  remarks          TEXT,
  supervisor_phone TEXT,
  logged_at        INTEGER NOT NULL
);

CREATE TABLE supply_log (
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

-- ── Vehicles & driver trips (multi-trip + pause + vehicle change) ──
CREATE TABLE vehicles (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  plate      TEXT,
  type       TEXT,
  is_active  INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE driver_trips (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_phone     TEXT NOT NULL,
  driver_name      TEXT NOT NULL,
  site             TEXT NOT NULL,
  date             TEXT NOT NULL,
  vehicle_id       INTEGER NOT NULL,
  trip_number      INTEGER NOT NULL DEFAULT 1,
  punch_in         INTEGER NOT NULL,
  punch_out        INTEGER,               -- NULL = still out
  pause_ms         INTEGER NOT NULL DEFAULT 0,  -- accumulated break time
  pause_start      INTEGER,               -- NULL = not currently paused
  net_hours        REAL,                  -- (out-in-pause)/3.6e6
  ot_hours         REAL DEFAULT 0,
  notes            TEXT,
  supervisor_phone TEXT,
  created_at       INTEGER NOT NULL
);

-- ── Monthly lock ──
CREATE TABLE payroll_periods (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  year       INTEGER NOT NULL,
  month      INTEGER NOT NULL,            -- 1-12
  site       TEXT,                        -- NULL = all sites
  locked_by  TEXT NOT NULL,
  locked_at  INTEGER NOT NULL,
  notes      TEXT,
  UNIQUE(year, month, site)
);

-- ── Audit + security + settings ──
CREATE TABLE scan_removals (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  attendance_id    INTEGER NOT NULL,
  supervisor_phone TEXT NOT NULL,
  action           TEXT NOT NULL DEFAULT 'denied',
  reason           TEXT,
  removed_at       INTEGER NOT NULL
);

CREATE TABLE login_fail ( ip TEXT NOT NULL, ts INTEGER NOT NULL );

CREATE TABLE settings ( key TEXT PRIMARY KEY, value TEXT NOT NULL );

-- ── Indexes ──
CREATE INDEX idx_att_site_date  ON attendance(site, date);
CREATE INDEX idx_att_phone      ON attendance(phone);
CREATE INDEX idx_att_token      ON attendance(token);
CREATE INDEX idx_att_status     ON attendance(status);
CREATE INDEX idx_ses_site_date  ON sessions(site, date);
CREATE INDEX idx_ot_site_date   ON overtime_log(site, date);
CREATE INDEX idx_ot_status      ON overtime_log(status);
CREATE INDEX idx_pend_status    ON pending_labourers(status);
CREATE INDEX idx_eq_site_date   ON equipment_log(site, date);
CREATE INDEX idx_sup_site_date  ON supply_log(site, date);
CREATE INDEX idx_trip_drv_date  ON driver_trips(driver_phone, date);
CREATE INDEX idx_trip_site_date ON driver_trips(site, date);
CREATE INDEX idx_fail_ip_ts     ON login_fail(ip, ts);

-- ── Defaults ──
INSERT INTO settings(key,value) VALUES('session_hours','8');
INSERT INTO settings(key,value) VALUES('tz_offset','3');
INSERT INTO settings(key,value) VALUES('driver_duty_hours','12');  -- OT beyond this
INSERT INTO settings(key,value) VALUES('absent_hour','10');        -- 10:00 Kuwait absent sweep

-- ── Seed yourself as admin (EDIT phone/name before running) ──
INSERT INTO supervisors(phone,name,role,is_active,created_at)
VALUES('96500000000','Master Admin','admin',1,0);
