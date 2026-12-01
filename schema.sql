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

CREATE TABLE sites (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  location TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);

CREATE TABLE site_access (
  site TEXT NOT NULL,
  supervisor_phone TEXT NOT NULL,
  PRIMARY KEY (site, supervisor_phone)
);

CREATE TABLE labourers (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  civil_id TEXT,
  team TEXT NOT NULL DEFAULT 'FOREMAN',
  nationality TEXT,
  lang TEXT,
  telegram_chat_id TEXT,
  is_casual INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  confirmed INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL
);

CREATE TABLE supervisors (
  phone TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'supervisor',
  is_active INTEGER NOT NULL DEFAULT 1,
  telegram_chat_id TEXT,
  preferred_lang TEXT NOT NULL DEFAULT 'en',
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE sessions (
  token TEXT PRIMARY KEY,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  supervisor_phone TEXT,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  revoked INTEGER NOT NULL DEFAULT 0,
  confirmed INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  scanned_at INTEGER NOT NULL,
  token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'approved',
  supervisor_phone TEXT,
  UNIQUE(phone, site, date)
);

CREATE TABLE pending_labourers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  name TEXT NOT NULL,
  nationality TEXT,
  team TEXT NOT NULL DEFAULT 'FOREMAN',
  site TEXT NOT NULL,
  supervisor_phone TEXT,
  token TEXT,
  scanned_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by TEXT,
  approved_at INTEGER,
  created_at INTEGER NOT NULL
);

CREATE TABLE overtime_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT,
  equipment_log_id INTEGER,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  ot_hours REAL NOT NULL,
  marked_by TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  approved_by TEXT,
  approved_at INTEGER,
  remarks TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE equipment_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  equipment_type TEXT NOT NULL,
  vendor TEXT,
  count INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'present',
  idle_reason TEXT,
  operator_name TEXT,
  remarks TEXT,
  supervisor_phone TEXT,
  logged_at INTEGER NOT NULL
);

CREATE TABLE supply_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  item TEXT NOT NULL,
  quantity REAL NOT NULL DEFAULT 0,
  unit TEXT,
  remarks TEXT,
  supervisor_phone TEXT,
  logged_at INTEGER NOT NULL
);

CREATE TABLE vehicles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  plate TEXT,
  type TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE driver_trips (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  driver_phone TEXT NOT NULL,
  driver_name TEXT NOT NULL,
  site TEXT NOT NULL,
  date TEXT NOT NULL,
  vehicle_id INTEGER NOT NULL,
  trip_number INTEGER NOT NULL DEFAULT 1,
  punch_in INTEGER NOT NULL,
  punch_out INTEGER,
  pause_ms INTEGER NOT NULL DEFAULT 0,
  pause_start INTEGER,
  net_hours REAL,
  ot_hours REAL DEFAULT 0,
  notes TEXT,
  supervisor_phone TEXT,
  created_at INTEGER NOT NULL
);

CREATE TABLE payroll_periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  year INTEGER NOT NULL,
  month INTEGER NOT NULL,
  site TEXT,
  locked_by TEXT NOT NULL,
  locked_at INTEGER NOT NULL,
  notes TEXT,
  UNIQUE(year, month, site)
);

CREATE TABLE scan_removals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  attendance_id INTEGER NOT NULL,
  supervisor_phone TEXT NOT NULL,
  action TEXT NOT NULL DEFAULT 'denied',
  reason TEXT,
  removed_at INTEGER NOT NULL
);

CREATE TABLE login_fail (
  ip TEXT NOT NULL,
  ts INTEGER NOT NULL
);

CREATE TABLE settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE INDEX idx_att_site_date ON attendance(site, date);
CREATE INDEX idx_att_phone ON attendance(phone);
CREATE INDEX idx_att_token ON attendance(token);
CREATE INDEX idx_att_status ON attendance(status);
CREATE INDEX idx_ses_site_date ON sessions(site, date);
CREATE INDEX idx_ot_site_date ON overtime_log(site, date);
CREATE INDEX idx_ot_status ON overtime_log(status);
CREATE INDEX idx_pend_status ON pending_labourers(status);
CREATE INDEX idx_eq_site_date ON equipment_log(site, date);
CREATE INDEX idx_sup_site_date ON supply_log(site, date);
CREATE INDEX idx_trip_drv_date ON driver_trips(driver_phone, date);
CREATE INDEX idx_trip_site_date ON driver_trips(site, date);
CREATE INDEX idx_fail_ip_ts ON login_fail(ip, ts);

INSERT INTO settings(key,value) VALUES('session_hours','8');
INSERT INTO settings(key,value) VALUES('tz_offset','3');
INSERT INTO settings(key,value) VALUES('driver_duty_hours','12');
INSERT INTO settings(key,value) VALUES('absent_hour','10');

INSERT INTO supervisors(phone,name,role,is_active,created_at) VALUES('55308556','Ahamed','admin',1,0);
