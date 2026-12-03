# 👷 RollCall — QR Site Attendance, OT & Payroll Feed

**One QR at the morning toolbox talk. Every worker marked in seconds. Overtime approved by you. Excel refreshed at night.**

RollCall is a single Cloudflare Worker that runs the whole daily site cycle for a construction crew in Kuwait: attendance, new‑worker approval, overtime, equipment & supply logs, driver trips, supervisor presence, and two live CSV feeds that feed an Excel payroll workbook.

No app store. No install. No server. No monthly bill. Workers open a link, type their phone number, done.

![Runtime](https://img.shields.io/badge/runtime-Cloudflare%20Workers-f38020?style=flat-square)
![Database](https://img.shields.io/badge/database-Cloudflare%20D1%20(SQLite)-0051c3?style=flat-square)
![Version](https://img.shields.io/badge/version-V2.2-e8202f?style=flat-square)
![Branch](https://img.shields.io/badge/branch-development-b3121f?style=flat-square)
![Languages](https://img.shields.io/badge/UI-EN%20%7C%20%D8%B9%20%7C%20%E0%A4%B9%E0%A4%BF%20%7C%20%D8%A7%D8%B1%D8%AF%D9%88-25c268?style=flat-square)
![Frontend](https://img.shields.io/badge/frontend-zero%20dependencies-5b6474?style=flat-square)
![Cost](https://img.shields.io/badge/running%20cost-free%20tier-12833f?style=flat-square)

---

## 📌 Table of contents

1. [Why this exists](#-why-this-exists)
2. [Screens & URL map](#-screens--url-map)
3. [Roles & permissions](#-roles--permissions)
4. [The daily cycle](#-the-daily-cycle)
5. [Scan decision logic](#-scan-decision-logic)
6. [Feature set](#-feature-set)
7. [Languages](#-languages)
8. [Notifications (Telegram)](#-notifications-telegram)
9. [Architecture](#-architecture)
10. [Data model](#-data-model)
11. [API reference](#-api-reference)
12. [Excel / Power Query feeds](#-excel--power-query-feeds)
13. [Configuration](#-configuration)
14. [Deploy](#-deploy)
15. [Local development](#-local-development)
16. [Security model](#-security-model)
17. [Known limitations](#-known-limitations)
18. [Roadmap](#-roadmap)
19. [Troubleshooting](#-troubleshooting)
20. [Branch policy](#-branch-policy)
21. [Credits & licence](#-credits--licence)

---

## 🎯 Why this exists

Paper attendance sheets get lost, names get spelled three different ways, civil IDs are forgotten at the gate, and overtime lives in someone's memory. Month‑end becomes archaeology.

RollCall replaces that with:

| Old way | RollCall |
| --- | --- |
| Paper sheet passed around at TBT | Supervisor shows one QR on his phone; each worker types his own number |
| Names typed by hand, duplicates everywhere | Phone number is the primary key — one row per worker per site per day |
| "Who worked extra yesterday?" | Supervisor taps a name, enters hours; admin approves; worker gets a Telegram receipt |
| Manual attendance → salary sheet | Excel pulls a live CSV feed; **Data → Refresh All** |
| Anyone can claim attendance | Unregistered numbers become *pending workers* — nothing reaches payroll until the admin approves |
| Driver hours guessed | Punch in / break / vehicle change / punch out, net hours computed, OT beyond duty hours |

Built for **day‑based work culture** (present / absent + OT hours), not hour‑clocked Western shift systems.

---

## 🖥 Screens & URL map

All paths are relative to the Worker URL printed by `wrangler deploy`.

| Path | Screen | Who | Auth |
| --- | --- | --- | --- |
| `/` or `/admin` | 👑 Admin console (11 tabs) | Admin | `ADMIN_PIN` → signed cookie |
| `/q/` | 👷‍♂️ Supervisor / engineer login → site picker → own QR + dashboard | Supervisor, Engineer, Admin | Phone must exist in `supervisors` |
| `/q/<token>` | 🎫 Live QR board (QR + running present list, auto‑refresh 15 s) | Anyone holding the link | Session token |
| `/scan?t=<token>` | 📱 Worker scan page (phone entry, self‑registration) | Labourers | Session token |
| `/driver` | 🚗 Driver trip console | Drivers | Phone must exist with role `driver` |

**Admin console tabs**

| Tab | What it does |
| --- | --- |
| 🏗️ **Sites** | Create sites (name + location), activate / deactivate |
| 🎫 **QR** | Generate a session QR for any site + date, reopen expired ones, re‑show today's QRs |
| 📋 **Labourers** | Day register across all sites: time, site, name, team, approved OT |
| 🚗 **Drivers** | Trips per day: vehicle, punch in/out, break minutes, net hours, OT + driver roster |
| 👷‍♂️ **Leads** | Supervisor / engineer presence — confirmed by the first worker scan on their QR |
| ⏳ **Approvals** | New self‑registered workers (approve with civil ID / team, or deny) + pending overtime |
| 👷 **Workers** | Master manpower roster, bulk paste import, activate / deactivate, live search |
| 👔 **Staff** | Add supervisors / engineers / drivers / admins, Telegram chat ID, preferred language |
| 🚚 **Vehicles** | Fleet list (name, plate, type) used by the driver console |
| 📊 **Excel** | Copy the two authenticated CSV feed URLs |
| 🔒 **Lock** | Record a payroll period lock (year / month / site or all) |

**Supervisor tabs:** 🎫 Show QR · 📋 Present (count) · ⏰ Mark OT · 🚜 Equipment · 📦 Supply

---

## 🎭 Roles & permissions

| Capability | Labourer | Supervisor | Engineer | Driver | Admin |
| --- | :---: | :---: | :---: | :---: | :---: |
| Mark own attendance by phone | ✅ | — | — | — | — |
| Self‑register when unknown | ✅ | — | — | — | — |
| Generate a site QR | — | ✅ | ✅ | ❌ | ✅ |
| See **all** workers scanned at that site today | — | ✅ | ✅ | — | ✅ |
| Mark OT for present workers / equipment | — | ✅ | ✅ | — | ✅ |
| Log equipment & supplies | — | ✅ | ✅ | — | ✅ |
| Punch trips / breaks / vehicle change | — | — | — | ✅ | — |
| Approve workers & OT | — | — | — | — | ✅ |
| Manage sites, staff, fleet, roster | — | — | — | — | ✅ |
| Receive Telegram alerts | ✅ (own) | optional | ✅ (all events) | — | ✅ (all events) |
| Export CSV feeds | — | — | — | — | ✅ (key) |

> 🔎 **Design choice:** a supervisor does **not** see only "his" scans. If two or three supervisors are on one site, they all see the full site list. *Admin* is the one who gets per‑lead presence attribution (👷‍♂️ Leads tab).

---

## 🔁 The daily cycle

```text
07:00  Supervisor opens /q/ → picks site → QR appears (valid 8 h, screen wake-lock requested)
07:05  Toolbox talk. Workers open /scan?t=… → type phone → ✅ marked
       Unknown number? → 🆕 name + nationality + team → attendance recorded, worker "pending"
       Every scan → Telegram receipt to the worker + live alert to engineers/admin
10:00  Cron sweep: everyone with no approved scan today gets an ❌ absent notice;
       engineers get the full absent list with count
Shift  Supervisor logs 🚜 equipment (present / idle + reason) and 📦 supplies
End    Supervisor → ⏰ Mark OT → taps each worker staying late → hours → sent for approval
Admin  ⏳ Approvals → approve/deny OT and new workers → approved OT flows to the CSV feed
Night  Excel → Data → Refresh All → payroll sheet updated
Month  🔒 Lock the period
```

---

## 🧠 Scan decision logic

```mermaid
flowchart TD
    A["Worker opens /scan?t=TOKEN"] --> B{"Session exists?"}
    B -- "no" --> B1["⛔ Wrong or old QR"]
    B -- "expired / revoked" --> B2["⏰ Attendance closed"]
    B -- "open" --> C["Worker types phone number"]
    C --> D{"Normalised phone valid and active?"}
    D -- "bad length" --> D1["⚠️ Check the number"]
    D -- "unknown" --> G["🆕 Self-register: name, nationality, team"]
    G --> H["Attendance written, confirmed = 0"]
    H --> I["⏳ Admin Approvals"]
    I -- "approve" --> J["confirmed = 1 → enters Excel feed + welcome notice"]
    I -- "deny" --> K["is_active = 0, all scans set to denied"]
    D -- "known" --> E{"Row already exists for phone + site + date?"}
    E -- "yes" --> E1["⚠️ Already marked — shows original time, site, date, supervisor"]
    E -- "no" --> F["✅ Attendance approved"]
    F --> L["✈️ Telegram: worker receipt + engineer alert"]
    J --> L
```

Phone numbers are normalised before lookup: Arabic‑Indic `٠١٢`, Persian `۰۱۲` and Devanagari `०१२` digits are converted to ASCII, spaces/dashes/`+` stripped, leading `00` removed, and a leading `965` dropped from 11‑digit numbers. Accepted length: 7–15 digits.

---

## 🧩 Feature set

### 📋 Attendance
- Daily session token per **site + date** (admin) or **site + date + supervisor** (self‑generated).
- Tokens are 16 characters from a confusion‑free alphabet, generated with `crypto.getRandomValues`.
- Validity `SESSION_HOURS` (default **8 h**); expired sessions auto‑extend on next use; admin can force‑reopen.
- Hard uniqueness: `UNIQUE(phone, site, date)` — double scans are impossible, and the duplicate screen shows the **original** time and supervisor so a worker cannot claim a second entry.
- Soft deletion only: removed scans become `status='denied'` and stay auditable.

### 🆕 Manpower control (no gate‑crashing)
- Unknown phone → self‑registration form (name, nationality, team) → row in `pending_labourers`.
- Attendance is captured immediately (nobody is turned away at the gate) but **unconfirmed workers are excluded from the payroll CSV**.
- Admin approves with civil ID + team → `confirmed=1`, worker gets a 🎉 welcome message. Deny → deactivated + all their scans denied.
- Bulk roster import: paste `PHONE, NAME, CIVIL ID, TEAM, NATIONALITY` (CSV **or** tab‑separated straight from Excel), upserted in batches of 50, invalid lines counted and skipped.
- Teams normalise to `SANJEEV` or `FOREMAN`.

### ⏰ Overtime with an approval chain
```mermaid
sequenceDiagram
    participant S as Supervisor
    participant W as Worker
    participant A as Admin
    participant E as Engineer
    S->>W: taps name in ⏰ Mark OT, enters hours
    S->>A: overtime_log row (status = pending)
    S->>E: ✈️ "OT pending approval" alert
    A->>A: ⏳ Approvals → approve / deny
    A->>W: ✈️ "Overtime approved" in worker's language
    A->>A: approved hours appear in CSV + day register
```
- OT can be attached to a **worker** or to an **equipment log entry**.
- Only `approved` OT is summed into the export; the supervisor dashboard shows pending + approved so he can see what he already submitted.
- Every decision stores `approved_by` and `approved_at`.

### 🚜 Equipment log
Type, vendor, count, `present` / `idle` + idle reason, operator name, remarks, optional OT hours (routed into the same approval chain), logging supervisor, timestamp.

### 📦 Supply log
Item, quantity, unit, remarks, supervisor, timestamp — a per‑site daily material received record.

### 🚗 Driver trips
- Login by phone (role `driver`), no QR needed.
- **Start trip** (site + vehicle + notes) → **Break / Resume** → **Change vehicle** → **End trip**.
- Breaks accumulate in `pause_ms` and are excluded from `net_hours`.
- Changing vehicle mid‑shift closes the current trip with its real net hours and opens trip #n+1 on the new vehicle — multiple trips per day are fully supported.
- On punch out: `ot_hours = max(0, net_hours − driver_duty_hours)` (default **12 h**), rounded to 2 decimals.
- Console auto‑refreshes every 20 s; admin sees break minutes and live 🟢 running / ⏸️ break state.

### 👷‍♂️ Lead presence (zero effort)
Supervisors and engineers never "check in". Their presence is proven when their QR receives its **first worker scan** — the Leads tab shows Present / Waiting, first scan time, and scan count per lead per site.

### 🌍 Field‑friendly UI
- Emoji‑first, giant tap targets, glossy red gradient theme, sticky header, works on cheap Android phones.
- QR codes are drawn **locally on a canvas** by a bundled MIT library — no third‑party QR service, no external image request, nothing to leak the token.
- Supervisor screen requests a **wake lock** so the QR doesn't die mid‑queue.
- Live lists auto‑refresh (15 s supervisor / QR board, 20 s driver).
- Supervisor login is remembered in `localStorage`; language choice persists per device.

---

## 🗣 Languages

Four full UI languages with automatic RTL: **English · العربية · हिन्दी · اردو** (`EN | ع | हि | اردو` bar on every worker/supervisor/driver screen).

Notification language is resolved server‑side: **manual override → nationality prediction → English**.

| Nationality contains | Language |
| --- | --- |
| Pakistan | `ur` Urdu |
| India, Bangla, Nepal, Sri Lanka | `hi` Hindi |
| Egypt, Saudi, Kuwait, UAE, Qatar, Bahrain, Oman, Jordan, Lebanon, Syria, Iraq, Sudan, Yemen, Morocco, Tunisia, Algeria, Libya, Palestine | `ar` Arabic |
| anything else | `en` English |

Every worker notice is sent as **primary language block + English block**, so a supervisor or engineer can always read the same receipt.

---

## ✈️ Notifications (Telegram)

Free, instant, and it works on the phones the crew already has.

| Event | Worker | Engineers / Admin |
| --- | :---: | :---: |
| ✅ Attendance marked (site, time, supervisor) | ✅ | ✅ |
| 🔁 Duplicate scan attempt | — | ✅ |
| 🆕 New worker awaiting approval | — | ✅ |
| 🎉 Registration approved | ✅ | ✅ |
| ⏰ OT submitted | — | ✅ |
| 💰 OT approved (site, date, hours) | ✅ | — |
| ❌ Absent today (after 10:00) | ✅ | ✅ full list + count |

**Setup**

1. Create a bot with `@BotFather` → copy the token.
2. `npx wrangler secret put TELEGRAM_BOT_TOKEN`
3. Each person opens the bot and sends `/start`; get their chat ID (e.g. via `@userinfobot`).
4. Staff chat IDs: admin console → 👔 **Staff** → *Telegram chat ID* field.
5. Worker chat IDs: stored in `labourers.telegram_chat_id` (no UI field yet — set with SQL, see [Known limitations](#-known-limitations)).

Notifications are fired through `ctx.waitUntil()` so a slow Telegram API never delays a worker's ✅ screen, and all send failures are swallowed silently.

**Absent sweep:** cron `0 7 * * *` = **07:00 UTC = 10:00 Kuwait**. It can also be triggered manually via `POST /api/admin/absent` (optionally with a session `token` to target that session's date/site label).

---

## 🏗 Architecture

```text
Phone browser ──HTTPS──▶ Cloudflare Worker (rollcall-v2)
                          ├── fetch()      → HTML pages + JSON API + CSV feeds
                          ├── scheduled()  → 10:00 Kuwait absent sweep
                          ├── D1 (rollcall-v2-db) ─ SQLite, 18 tables
                          └── Telegram Bot API (outbound only)
Excel workbook ──Power Query──▶ /api/export?key=…  &  /api/driver/export?key=…
```

| Layer | Choice | Notes |
| --- | --- | --- |
| Compute | Cloudflare Workers (ES modules) | `compatibility_date = 2024-11-01` |
| Database | Cloudflare D1 / SQLite | binding `DB`, database `rollcall-v2-db` |
| Frontend | Vanilla ES5‑style JS in template strings | **zero npm runtime dependencies**, no bundler, no framework |
| QR | Bundled *QRCode for JavaScript* (Kazuhiko Arase, MIT) | `RCQRdraw(canvas, text, px)`, canvas render, quiet zone 4 |
| Scheduler | Workers cron triggers | daily absent sweep |
| Messaging | Telegram Bot API | free, outbound only, no webhook |
| Reporting | CSV over HTTPS + Excel Power Query | no ODBC, no gateway, no macros |
| Tooling | Wrangler `^4.158.0` (only devDependency) | Node.js 20 LTS+ |

### File map

```text
RollCall/
├── src/
│   ├── index.js        # Worker entry: routing, auth, all API handlers, cron, CSV exports
│   ├── pages.js        # re-export shim → scanPage / supervisorPage / adminPage
│   ├── adminPage.js    # 👑 admin console (11 tabs, PIN login, QR modal)
│   ├── supPage.js      # 👷‍♂️ supervisor login, site picker, QR, present, OT, equipment, supply
│   ├── scanPage.js     # 📱 worker scan + self-registration + duplicate screen
│   ├── driverPage.js   # 🚗 driver trip console
│   ├── ui.js           # shared CSS (glossy red theme), language bar, translations, helpers
│   ├── i18n.js         # server-side language resolution + notification templates
│   └── qrbundle.js     # bundled MIT QR encoder exposed as RCQR / RCQRdraw
├── schema.sql          # ⚠️ destructive rebuild script (DROP + CREATE + seed)
├── wrangler.toml       # worker name, D1 binding, vars, cron
├── package.json        # private, type: module, deploy script
├── SETUP_GUIDE.md      # original V1 walkthrough (historical — V2 names differ)
└── .gitignore          # node_modules, .wrangler, .dev.vars, secrets
```

---

## 🗄 Data model

18 tables, all timestamps are **epoch milliseconds**, all dates are `YYYY-MM-DD` in Kuwait time.

| Table | Purpose | Key columns / constraints |
| --- | --- | --- |
| `sites` | Site registry | `name` UNIQUE, `location`, `is_active` |
| `site_access` | Intended per‑site staff mapping | `(site, supervisor_phone)` PK — *not enforced yet* |
| `labourers` | Manpower master | `phone` PK, `civil_id`, `team`, `nationality`, `lang`, `telegram_chat_id`, `is_casual`, `is_active`, `confirmed` |
| `supervisors` | Staff (supervisor / engineer / driver / admin) | `phone` PK, `role`, `telegram_chat_id`, `preferred_lang`, `is_active` |
| `sessions` | Daily QR sessions | `token` PK, `site`, `date`, `supervisor_phone`, `expires_at`, `revoked`, `confirmed` |
| `attendance` | One row per worker per site per day | `UNIQUE(phone, site, date)`, `status` approved/denied, `token`, `scanned_at` |
| `pending_labourers` | Self‑registration queue | `status` pending/approved/denied, `approved_by`, `approved_at` |
| `overtime_log` | OT for workers **and** equipment | `phone` \| `equipment_log_id`, `ot_hours`, `marked_by`, `status`, `approved_by/at` |
| `equipment_log` | Daily plant/equipment register | `equipment_type`, `vendor`, `count`, `status`, `idle_reason`, `operator_name` |
| `supply_log` | Daily material received | `item`, `quantity`, `unit`, `remarks` |
| `vehicles` | Fleet | `name`, `plate`, `type`, `is_active` |
| `driver_trips` | Multi‑trip driver day | `trip_number`, `punch_in/out`, `pause_ms`, `pause_start`, `net_hours`, `ot_hours` |
| `payroll_periods` | Period lock register | `UNIQUE(year, month, site)` |
| `scan_removals` | Audit of supervisor scan removals | `attendance_id`, `supervisor_phone`, `reason`, `removed_at` |
| `login_fail` | Admin PIN brute‑force counter | `ip`, `ts` (15‑minute window) |
| `settings` | Runtime key/value config | `session_hours`, `tz_offset`, `driver_duty_hours`, `absent_hour` |

Indexes exist on every hot path: attendance (site+date, phone, token, status), sessions (site+date), OT (site+date, status), pending status, equipment/supply (site+date), trips (driver+date, site+date), login failures (ip+ts).

---

## 🔌 API reference

All JSON responses are `Cache-Control: no-store` and carry the security headers listed below. Writes are `POST` with a JSON body; reads are `GET` with query parameters.

### Public / shared

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/info?t=<token>` | Session state: `open` / `closed` / `invalid` + site + date |
| GET | `/api/live?t=<token>` | Live roster for that site/date (newest first, max 400) + `open` + `until` |
| GET | `/api/export?key=<EXPORT_KEY>&from=&to=` | Labourer attendance CSV |

### Labourer

| Method | Path | Body | Result |
| --- | --- | --- | --- |
| POST | `/api/scan` | `{t, phone}` | `ok` · `already` · `unknown` · `bad` · `closed` · `invalid` |
| POST | `/api/register` | `{t, phone, name, nationality, team}` | `ok` / `already` (creates pending worker) |

### Supervisor / engineer

| Method | Path | Body / query |
| --- | --- | --- |
| POST | `/api/supervisor/login` | `{phone}` → name, role, active site list |
| POST | `/api/supervisor/session` | `{phone, site, date?}` → `{token, site, date, until}` |
| GET | `/api/supervisor/dashboard` | `?phone=&site=&date=` → attendance, equipment, supply, `present`, `present_since` |
| POST | `/api/supervisor/ot` | `{supervisor_phone, phone \| equipment_log_id, site, date?, ot_hours, remarks?}` |
| POST | `/api/supervisor/remove` | `{supervisor_phone, attendance_id, reason?}` → soft deny + audit row |

### Site logs

| Method | Path | Body / query |
| --- | --- | --- |
| POST | `/api/equipment` | `{site, date?, equipment_type, vendor, count, status, idle_reason, operator_name, ot_hours, remarks, supervisor_phone}` |
| GET | `/api/equipment` | `?site=&date=` |
| POST | `/api/supply` | `{site, date?, item, quantity, unit, remarks, supervisor_phone}` |
| GET | `/api/supply` | `?site=&date=` |

### Driver

| Method | Path | Body / query |
| --- | --- | --- |
| GET | `/api/driver/login` | `?phone=` → name + today's trips |
| POST | `/api/driver/punch` | `{phone, action: in\|pause\|resume\|change\|out, site, vehicle_id, notes}` |
| GET | `/api/driver/trips` | `?phone=&date=` |
| GET | `/api/driver/vehicles` | active fleet |
| GET | `/api/driver/sites` | active site names |
| GET | `/api/driver/export?key=…&from=&to=` | driver trips CSV |

Driver error codes: `bad_phone`, `not_found`, `vehicle_required`, `site_required`, `trip_already_open`, `no_open_trip`, `already_paused`, `not_paused`.

### Admin (signed cookie required — except `login`)

| Method | Path | Body / query |
| --- | --- | --- |
| POST | `/api/admin/login` | `{pin}` → sets `rc_admin` cookie (12 h) |
| GET | `/api/admin/ping` | session probe |
| POST | `/api/admin/logout` | clears cookie |
| POST | `/api/admin/session` | `{site, date?, supervisor_phone?, reopen?}` |
| GET | `/api/admin/sessions` | `?date=` → sessions + scan counts |
| GET | `/api/admin/attendance` | `?date=` → all sites day register |
| POST | `/api/admin/attendance/delete` | `{id}` → `status='denied'` |
| GET | `/api/admin/casuals` | pending self‑registrations |
| POST | `/api/admin/casual/confirm` | `{phone, name, civil_id, team, nationality?}` |
| POST | `/api/admin/casual/reject` | `{phone}` |
| GET | `/api/admin/labourers` | full roster |
| POST | `/api/admin/labourer` | `{phone, is_active}` |
| POST | `/api/admin/labourers/import` | `{text}` → `{imported, skipped}` |
| GET | `/api/admin/supervisors` | staff list |
| POST | `/api/admin/supervisor/upsert` | `{phone, name, role, telegram_chat_id, preferred_lang}` |
| POST | `/api/admin/supervisor/toggle` | `{phone, is_active}` |
| GET | `/api/admin/vehicles` | fleet |
| POST | `/api/admin/vehicle/upsert` | `{id?, name, plate, type, is_active?}` |
| GET | `/api/admin/sites` | sites |
| POST | `/api/admin/site/upsert` | `{name, location}` |
| POST | `/api/admin/site/toggle` | `{id, is_active}` |
| GET | `/api/admin/ot` | `?status=pending\|approved\|denied` |
| POST | `/api/admin/ot/decide` | `{id, approve}` |
| GET | `/api/admin/drivers` | `?date=` → trips + roster |
| GET | `/api/admin/presence` | `?date=` → lead presence |
| POST | `/api/admin/absent` | `{token?}` → run the absent sweep now |
| POST | `/api/admin/lock` | `{year, month, site?, notes?}` |
| GET | `/api/admin/locks` | lock register |
| GET | `/api/admin/exporturl` | full labourer feed URL incl. key |
| GET | `/api/admin/driver/exporturl` | full driver feed URL incl. key |
| POST | `/api/admin/settings` | `{key: value, …}` → upsert into `settings` |

---

## 📊 Excel / Power Query feeds

Two authenticated CSV endpoints, designed to be pasted straight into Excel.

**Labourer feed** — `/api/export?key=…`

```csv
phone,site,ymd,time,name,civil_id,team,ot_hours,ot_scanned_at,supervisor_phone
```

| Column | Meaning |
| --- | --- |
| `phone` | Normalised worker phone (primary key) |
| `site` | Site name exactly as created in 🏗️ Sites |
| `ymd` | Date as `YYYYMMDD` (matches day‑column headers) |
| `time` | Scan time `HH:MM`, Kuwait time |
| `name`, `civil_id`, `team` | From the approved manpower master |
| `ot_hours` | **Sum of approved** OT for that worker/site/date |
| `ot_scanned_at` | Approval timestamp `HH:MM` |
| `supervisor_phone` | Who marked the OT (`marked_by`) |

Filters: `confirmed = 1` **and** `status = 'approved'` only. Pending workers, denied scans and unapproved OT never reach payroll.

**Driver feed** — `/api/driver/export?key=…`

```csv
phone,name,site,date,vehicle,notes,punch_in,punch_out,hours_worked,ot_hours
```

Both feeds accept `from` / `to` as `YYYY-MM-DD`; default window is **today back 45 days**. Values are RFC‑style CSV escaped (quotes, commas, newlines safe).

**Connect once**

1. Admin console → 📊 **Excel** → 📋 Copy (labourers) and 📋 Copy (drivers).
2. Excel → **Data → Get Data → From Other Sources → From Web** → paste → OK.
3. Credentials prompt → **Anonymous → Connect**.
4. Preview → arrow next to *Load* → **Load To… → Existing worksheet → `QR_DATA!A1`** → OK.
5. Every night: **Data → Refresh All**.

> 🔑 The feed URL contains `EXPORT_KEY`. Treat it like a password: keep it inside the workbook, don't paste it into chats. Rotating the key also invalidates admin cookies (it is part of the cookie signing key).

---

## ⚙️ Configuration

### `wrangler.toml` (committed)

```toml
name = "rollcall-v2"
main = "src/index.js"
compatibility_date = "2024-11-01"

[[d1_databases]]
binding = "DB"
database_name = "rollcall-v2-db"

[vars]
TZ_OFFSET_HOURS = "3"   # Kuwait = UTC+3
SESSION_HOURS   = "8"   # QR validity window

[triggers]
crons = ["0 7 * * *"]   # 07:00 UTC = 10:00 Kuwait → absent sweep
```

`account_id` and `database_id` are also present in the file. They are **identifiers, not credentials** — they are useless without account access.

### Secrets (never committed)

| Secret | Used for | Set with |
| --- | --- | --- |
| `ADMIN_PIN` | Admin console login + cookie signing | `npx wrangler secret put ADMIN_PIN` |
| `EXPORT_KEY` | CSV feed authentication + cookie signing | `npx wrangler secret put EXPORT_KEY` |
| `TELEGRAM_BOT_TOKEN` | All outbound notifications | `npx wrangler secret put TELEGRAM_BOT_TOKEN` |

Generate a strong export key (PowerShell):

```powershell
-join ((48..57)+(97..122) | Get-Random -Count 32 | % {[char]$_})
```

### `settings` table (database)

| Key | Seed | Read at runtime? |
| --- | --- | --- |
| `driver_duty_hours` | `12` | ✅ used to compute driver OT |
| `session_hours` | `8` | ❌ timing comes from `SESSION_HOURS` var |
| `tz_offset` | `3` | ❌ timezone comes from `TZ_OFFSET_HOURS` var |
| `absent_hour` | `10` | ❌ schedule comes from the cron expression |

Change driver duty hours without redeploying:

```bash
npx wrangler d1 execute rollcall-v2-db --remote --command "UPDATE settings SET value='10' WHERE key='driver_duty_hours';"
```

---

## 🚀 Deploy

**Requirements:** Node.js 20 LTS or newer, a Cloudflare account, this repo.

### A. Deploy this repo to the existing instance

`wrangler.toml` already points at the live D1 database, so there is nothing to edit:

```bash
npm install
npx wrangler login
npx wrangler deploy
```

The deploy output prints the Worker URL — that is the address for `/admin`, `/q/`, `/driver`.

Set the secrets once (they survive redeploys):

```bash
npx wrangler secret put ADMIN_PIN
npx wrangler secret put EXPORT_KEY
npx wrangler secret put TELEGRAM_BOT_TOKEN
```

### B. Continuous deployment

The Worker is connected to this repository through **Cloudflare Workers Builds**: a push to `development` installs dependencies and runs `npx wrangler deploy` (no separate build command — Wrangler bundles the ES modules itself). A green tick in GitHub only means the commit/PR status is fine; **the deploy result lives in the Cloudflare build log**.

### C. Standing up a *separate* second instance

Only for a brand‑new, empty environment:

```bash
npx wrangler d1 create rollcall-v2-db
# copy the printed database_id into wrangler.toml, then:
npx wrangler d1 execute rollcall-v2-db --remote --file=schema.sql
npx wrangler deploy
```

> ⛔ **`schema.sql` is destructive.** It starts with `DROP TABLE IF EXISTS` for all 18 tables. Running it against the live database **erases every worker, scan, trip and OT record**. For live schema changes use targeted `ALTER TABLE` statements instead.

---

## 💻 Local development

```bash
npm install
npx wrangler dev
```

Create `.dev.vars` in the repo root (already git‑ignored) with local‑only sample values:

```ini
ADMIN_PIN=123456
EXPORT_KEY=localdevkey123
TELEGRAM_BOT_TOKEN=
TZ_OFFSET_HOURS=3
SESSION_HOURS=8
```

Local D1 comes from `schema.sql`:

```bash
npx wrangler d1 execute rollcall-v2-db --local --file=schema.sql
```

Then open the printed `http://localhost:8787` and use `/admin`, `/q/`, `/driver`.
With an empty `TELEGRAM_BOT_TOKEN`, notification sends are skipped silently — perfect for offline development.

Useful inspection commands:

```bash
npx wrangler d1 execute rollcall-v2-db --remote --command "SELECT site,date,COUNT(*) FROM attendance GROUP BY site,date ORDER BY date DESC LIMIT 20;"
npx wrangler d1 execute rollcall-v2-db --remote --command "SELECT name,phone,team,confirmed,is_active FROM labourers ORDER BY name;"
npx wrangler tail
```

---

## 🔐 Security model

| Control | Implementation |
| --- | --- |
| Admin authentication | `ADMIN_PIN` compared with a constant‑time equality function |
| Session cookie | `rc_admin=<expiry>.<HMAC-SHA256>`, key = `ADMIN_PIN\|EXPORT_KEY`, **12 h**, `HttpOnly; Secure; SameSite=Strict` |
| Brute force | 5 wrong PINs per IP per 15 min → HTTP **429**; counters pruned automatically; success clears the IP |
| Export authentication | `EXPORT_KEY` required, constant‑time compare, otherwise **403** |
| Response headers | `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `Cache-Control: no-store` |
| Injection | Every SQL statement is a D1 prepared statement with bound parameters |
| XSS | All rendered user data passes an HTML escaper; names/sites/remarks are length‑capped |
| Token entropy | 16 chars via `crypto.getRandomValues` |
| QR privacy | Encoded and drawn on‑device — the token never touches a third‑party QR service |
| Data minimisation | Civil IDs stored only for approved workers; digits only |
| Audit trail | Soft deletes (`status='denied'`), `scan_removals`, `approved_by` / `approved_at` on every decision |
| Secret hygiene | `.dev.vars`, `.env*`, `*.key`, `*.pem` git‑ignored |

**Operational notes**

- Rotating `ADMIN_PIN` or `EXPORT_KEY` invalidates all admin cookies **and** the Excel feed URLs — update the workbook after rotation.
- Worker/supervisor/driver endpoints authenticate by **phone number only** (no OTP). This is a deliberate low‑friction trade‑off for a crew that cannot handle passwords; it assumes the site QR link stays inside the crew.
- Phone numbers and civil IDs are personal data. Keep the Worker URL, PIN and export key out of public groups.

---

## ⚠️ Known limitations

Honest list of what V2.2 does **not** do yet:

1. **Labourer Telegram chat IDs have no UI field.** The column exists, but the roster import and approval flow don't set it. Until a field is added, link a worker with:
   ```bash
   npx wrangler d1 execute rollcall-v2-db --remote --command "UPDATE labourers SET telegram_chat_id='123456789' WHERE phone='55555555';"
   ```
2. **`site_access` is unused.** Every active supervisor/engineer sees every active site in the picker; per‑site restriction is not enforced.
3. **Period locks are advisory.** `payroll_periods` records the lock, but the CSV export does not yet block locked months.
4. **Absent sweep is global.** It compares all active confirmed workers against all approved scans for that date, so a worker legitimately at another site is still counted as absent. Site‑scoped sweeps are pending.
5. **Admin‑generated QRs are unattributed.** The 🎫 QR tab sends only site + date, so `supervisor_phone` is null and 👷‍♂️ Leads shows nothing for that session. For presence tracking, let each lead generate the QR from `/q/` (or pass `supervisor_phone` to `/api/admin/session`).
6. **No session revoke endpoint.** `revoked` is honoured when reading a session, but nothing in the UI sets it; the only control is expiry / reopen.
7. **One scan per site per day, not per company per day.** The same phone can be marked at two different sites on one date.
8. **`settings` is partially wired.** Only `driver_duty_hours` is read at runtime; timezone, session length and absent hour come from `wrangler.toml`.
9. **No WhatsApp channel.** Notifications are Telegram‑only (chosen because it is free and scriptable).
10. **No watchman module** and no month‑end submission gate yet.
11. **No automated tests, no LICENSE file, no CI workflow on `development`** (the GitHub Actions workflow lives on `main`).
12. `package.json` still says `1.0.0` while the code identifies itself as **V2.2** — version strings are not synchronised.
13. `SETUP_GUIDE.md` describes the **V1** flow (`rollcall-db`, WhatsApp share button). This README is the current source of truth.

---

## 🗺 Roadmap

- [ ] 👮 Watchman module with monthly rotation + a hard gate: no month‑end submission until watchman attendance is complete
- [ ] 🔒 Enforce period locks inside the export queries
- [ ] 🏗 Enforce `site_access` so each lead only sees their assigned sites
- [ ] 📍 Site‑scoped absent sweep + configurable cut‑off per site
- [ ] ✈️ Worker Telegram linking from the admin UI (and a `/start` deep‑link flow)
- [ ] 💬 WhatsApp notification channel as a fallback
- [ ] 🧑‍💼 Dedicated engineer dashboard (multi‑site roll‑up)
- [ ] 🔑 Optional OTP for supervisor/driver logins
- [ ] 📤 Equipment & supply CSV feeds for Excel
- [ ] 📱 PWA manifest + offline queue for weak site connectivity
- [ ] ✅ Test suite + CI on `development`, and a proper LICENSE

---

## 🧯 Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| ⛔ *Wrong or old QR* | Token not in `sessions` (typo, truncated link) | Re‑send the full `/scan?t=…` link, or re‑show the QR from 🎫 QR |
| ⏰ *Attendance closed* | Past `expires_at` | Supervisor reopens his site (auto‑extends), or admin regenerates |
| ⚠️ *Already marked* | Row exists for phone + site + date | Correct behaviour — screen shows the original time and supervisor |
| Worker stuck as pending | Self‑registered, not yet approved | Admin → ⏳ Approvals → approve with civil ID + team |
| Worker missing from Excel | `confirmed=0`, `is_active=0`, or scan denied | Approve the worker; check the day register |
| `401 {"error":"auth"}` | Admin cookie expired (12 h) or secrets rotated | Log in again with the PIN |
| `429 Too many wrong tries` | 5 failed PINs from that IP | Wait 15 minutes |
| `403 Forbidden` on export | Wrong / missing `key` | Copy the URL again from 📊 Excel |
| Excel asks for credentials | Power Query default | Choose **Anonymous → Connect** |
| Deploy: `No matching export in "src/pages.js"` | Stale import after a page was split into its own file | Fix the import/export names — `pages.js` re‑exports `scanPage`, `supervisorPage`, `adminPage`; `driverPage` comes from `driverPage.js` |
| Deploy: `Unterminated string literal` | Unclosed quote/backtick in a page template | esbuild reports end‑of‑input, so search **above** the reported line |
| GitHub green tick but old page still live | GitHub status ≠ Cloudflare build | Open the Workers Builds log and fix the deploy error |
| No Telegram messages | Missing bot token, missing chat ID, or worker never sent `/start` | Set the secret, fill the chat ID, ask the person to message the bot first |
| All data gone after a schema run | `schema.sql` drops every table | Restore from a D1 backup / Time Travel; never run it on live |

---

## 🌿 Branch policy

| Branch | Meaning |
| --- | --- |
| `main` | V1 stable line — original single‑file system + GitHub Actions workflow |
| `development` | **Active V2.2 line** — everything documented here. Deploys through Cloudflare Workers Builds |

Work happens on `development`; `main` is only updated when a V2 milestone is proven on site for a full payroll cycle.

---

## 🙏 Credits & licence

- **QR encoder:** *QRCode for JavaScript* © 2009 **Kazuhiko Arase**, MIT licence (`src/qrbundle.js`, adapted to expose `RCQR` / `RCQRdraw`). "QR Code" is a registered trademark of DENSO WAVE INCORPORATED.
- **Infrastructure:** Cloudflare Workers & D1.
- **Messaging:** Telegram Bot API.

This repository is marked `"private": true` in `package.json` and is an internal company system. **No public licence is granted** — third‑party components retain their own licences.

---

## 👤 Maintainer

**Ahamed** — [@towertruck](https://github.com/towertruck)
Site engineer, Kuwait. Built because paper attendance and month‑end salary archaeology were costing more time than the actual work.

<p align="center"><b>👷 RollCall V2.2 — one QR, one truth, one payroll.</b></p>
