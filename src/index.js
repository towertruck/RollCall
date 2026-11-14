/**
 * RollCall V2 — development branch
 * Worker: rollcall-v2   DB: rollcall-v2-db
 *
 * NEW vs V1:
 *  - supervisors table (role: supervisor | engineer | driver)
 *  - sessions: supervisor_phone, revoked, confirmed
 *  - attendance: ot_hours, ot_scanned_at, supervisor_phone
 *  - equipment_log table + endpoints
 *  - supply_log table + endpoints
 *  - driver_log table + endpoints (multi-trip punch in/out)
 *  - vehicles table + admin CRUD
 *  - Telegram bot: per-scan DM to engineers + absent list after session closes
 *  - WhatsApp share button on scan success page
 *  - Supervisor dashboard (own site, today only)
 *  - Driver dashboard (own trips)
 *  - Export: adds ot_hours, ot_scanned_at, supervisor_phone cols (cols H–J)
 *
 * ENV VARS (set in wrangler.toml [vars] or via `wrangler secret put`):
 *  ADMIN_PIN, EXPORT_KEY, TZ_OFFSET_HOURS, SESSION_HOURS
 *  TELEGRAM_BOT_TOKEN   — from BotFather
 *  (engineer Telegram chat IDs stored in DB settings table, managed via admin page)
 */

import { scanPage, supervisorPage, adminPage, driverPage } from './pages.js';

const enc = new TextEncoder();
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY',
};

/* ═══════════════════════════════════════ HELPERS ═══════════════════════════ */

const json = (obj, status = 200, extra = {}) =>
  new Response(JSON.stringify(obj), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC, ...extra },
  });

const html = (body) =>
  new Response(body, {
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...SEC },
  });

const tzOff    = (env) => Number(env.TZ_OFFSET_HOURS || 3) * 3_600_000;
const kwDate   = (env, ms = Date.now()) => new Date(ms + tzOff(env)).toISOString().slice(0, 10);
const kwTime   = (env, ms)             => new Date(ms + tzOff(env)).toISOString().slice(11, 16);
const sesMs    = (env) => Number(env.SESSION_HOURS || 8) * 3_600_000;

/** Normalise phone — strips country prefix, handles Arabic-Indic digits */
export function normPhone(s) {
  let out = '';
  for (const ch of String(s || '')) {
    const c = ch.codePointAt(0);
    if (c >= 0x0660 && c <= 0x0669) out += c - 0x0660;
    else if (c >= 0x06f0 && c <= 0x06f9) out += c - 0x06f0;
    else if (c >= 0x0966 && c <= 0x096f) out += c - 0x0966;
    else if (c >= 48 && c <= 57) out += ch;
  }
  out = out.replace(/^00/, '');
  if (out.startsWith('965') && out.length === 11) out = out.slice(3);
  return out;
}

const validPhone = (p) => p.length >= 7 && p.length <= 15;
const normTeam   = (t) => (/SANJ/i.test(String(t || '')) ? 'SANJEEV' : 'FOREMAN');
const cleanName  = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
const cleanSite  = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
const safeNum    = (v, def = 0) => { const n = Number(v); return isFinite(n) ? n : def; };

function newToken() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}

const hex = (buf) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey('raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

function safeEq(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const secretKey  = (env) => `${env.ADMIN_PIN}|${env.EXPORT_KEY}`;

async function adminCookie(env) {
  const exp = Date.now() + 12 * 3_600_000;
  const sig = await hmac(secretKey(env), 'admin.' + exp);
  return `rc_admin=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`;
}

async function isAdmin(req, env) {
  const m = /(?:^|;\s*)rc_admin=(\d+)\.([0-9a-f]+)/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEq(await hmac(secretKey(env), 'admin.' + m[1]), m[2]);
}

async function body(req) { try { return await req.json(); } catch { return {}; } }

/* ═══════════════════════════════════════ DB HELPERS ════════════════════════ */

const getSession     = (env, token) =>
  env.DB.prepare('SELECT * FROM sessions WHERE token=?').bind(String(token || '')).first();
const isOpen         = (s) => !s.revoked && Date.now() <= s.expires_at;

async function getSupervisor(env, phone) {
  return env.DB.prepare('SELECT * FROM supervisors WHERE phone=? AND is_active=1').bind(phone).first();
}

async function getLabourer(env, phone) {
  return env.DB.prepare('SELECT * FROM labourers WHERE phone=? AND is_active=1').bind(phone).first();
}

async function getSetting(env, key) {
  const r = await env.DB.prepare('SELECT value FROM settings WHERE key=?').bind(key).first();
  return r ? r.value : null;
}

async function setSetting(env, key, value) {
  await env.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value')
    .bind(key, String(value)).run();
}

/* ═══════════════════════════════════════ TELEGRAM ══════════════════════════ */

/**
 * Send a Telegram message to a single chat_id.
 * Uses env.TELEGRAM_BOT_TOKEN.
 * Silent failure — never throws, never blocks a scan response.
 */
async function tgSend(env, chatId, text) {
  if (!env.TELEGRAM_BOT_TOKEN || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, parse_mode: 'HTML' }),
    });
  } catch { /* silent */ }
}

/**
 * Notify all engineers (role='engineer') stored in supervisors table.
 * Each gets an individual DM.
 */
async function notifyEngineers(env, text) {
  const rows = await env.DB.prepare(
    "SELECT telegram_chat_id FROM supervisors WHERE role='engineer' AND is_active=1 AND telegram_chat_id IS NOT NULL"
  ).all();
  await Promise.all(rows.results.map((r) => tgSend(env, r.telegram_chat_id, text)));
}

/**
 * Notify the supervisor of a specific session (if they have a Telegram chat ID).
 */
async function notifySupervisor(env, supervisorPhone, text) {
  if (!supervisorPhone) return;
  const sup = await env.DB.prepare(
    'SELECT telegram_chat_id FROM supervisors WHERE phone=? AND is_active=1').bind(supervisorPhone).first();
  if (sup?.telegram_chat_id) await tgSend(env, sup.telegram_chat_id, text);
}

/* ─── Scan notification ─────────────────────────────────────────────────── */
async function sendScanNotification(env, session, labName, scanTime, status) {
  const emoji   = status === 'already' ? '🔁' : '✅';
  const statusTxt = status === 'already' ? 'already marked (duplicate scan)' : 'marked present';
  const msg =
    `${emoji} <b>RollCall</b>\n` +
    `👷 ${labName}\n` +
    `📍 Site: ${session.site}\n` +
    `🕐 Time: ${scanTime}\n` +
    `📅 Date: ${session.date}\n` +
    `ℹ️ Status: ${statusTxt}`;
  await notifyEngineers(env, msg);
}

/* ─── Absent list (called by Cloudflare Cron or manually via admin) ─────── */
async function sendAbsentList(env, sessionToken) {
  const s = await getSession(env, sessionToken);
  if (!s) return;

  // All confirmed labourers
  const allLabs = await env.DB.prepare(
    'SELECT name FROM labourers WHERE is_active=1 AND confirmed=1 ORDER BY name'
  ).all();

  // Those who scanned this session
  const scanned = await env.DB.prepare(
    'SELECT DISTINCT l.name FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.token=?'
  ).bind(sessionToken).all();

  const scannedSet = new Set(scanned.results.map((r) => r.name));
  const absent = allLabs.results.filter((r) => !scannedSet.has(r.name));

  if (absent.length === 0) {
    await notifyEngineers(env,
      `✅ <b>RollCall – ${s.site} ${s.date}</b>\nAll registered labourers were present today! 🎉`);
    return;
  }

  const list = absent.map((r) => `• ${r.name}`).join('\n');
  const msg =
    `⚠️ <b>RollCall – End of Day</b>\n` +
    `📍 Site: ${s.site}  |  📅 ${s.date}\n\n` +
    `<b>Absent today (${absent.length} of ${allLabs.results.length}):</b>\n${list}`;

  await notifyEngineers(env, msg);
}

/* ═══════════════════════════════════════ ATTENDANCE HELPERS ════════════════ */

async function markAttendance(env, s, phone, lab, supervisorPhone = null) {
  const now = Date.now();
  const r = await env.DB.prepare(
    'INSERT OR IGNORE INTO attendance(phone,site,date,scanned_at,token,supervisor_phone) VALUES(?,?,?,?,?,?)'
  ).bind(phone, s.site, s.date, now, s.token, supervisorPhone || s.supervisor_phone || null).run();

  if (r.meta.changes === 0) {
    const old = await env.DB.prepare(
      'SELECT scanned_at FROM attendance WHERE phone=? AND site=? AND date=?'
    ).bind(phone, s.site, s.date).first();
    return { status: 'already', name: lab.name, time: kwTime(env, old?.scanned_at ?? now), phone };
  }
  return { status: 'ok', name: lab.name, time: kwTime(env, now), site: s.site, date: s.date, pending: lab.confirmed ? 0 : 1, phone };
}

/* ═══════════════════════════════════════ PUBLIC API ════════════════════════ */

async function apiInfo(env, url) {
  const s = await getSession(env, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  return json({ status: isOpen(s) ? 'open' : 'closed', site: s.site, date: s.date });
}

async function apiScan(env, req) {
  const b   = await body(req);
  const s   = await getSession(env, b.t);
  if (!s)         return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed', site: s.site, date: s.date });

  const phone = normPhone(b.phone);
  if (!validPhone(phone)) return json({ status: 'bad' });

  const lab = await getLabourer(env, phone);
  if (!lab) return json({ status: 'unknown', phone });

  const result = await markAttendance(env, s, phone, lab);

  // Fire-and-forget Telegram notification to engineers
  env.ctx?.waitUntil?.(sendScanNotification(env, s, lab.name, result.time, result.status));

  return json(result);
}

async function apiRegister(env, req) {
  const b   = await body(req);
  const s   = await getSession(env, b.t);
  if (!s)         return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed' });

  const phone = normPhone(b.phone);
  const name  = cleanName(b.name);
  if (!validPhone(phone) || name.length < 2) return json({ status: 'bad' });

  let lab = await env.DB.prepare('SELECT * FROM labourers WHERE phone=?').bind(phone).first();
  if (!lab) {
    const pend = await env.DB.prepare(
      'SELECT COUNT(*) c FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.token=? AND l.confirmed=0'
    ).bind(s.token).first();
    if (pend && pend.c >= 40) return json({ status: 'bad' });
    await env.DB.prepare(
      'INSERT INTO labourers(phone,name,team,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,1,0,?)'
    ).bind(phone, name, normTeam(b.team), 1, Date.now()).run();
    lab = { phone, name, confirmed: 0 };
  } else if (!lab.is_active) {
    return json({ status: 'unknown', phone });
  }

  const result = await markAttendance(env, s, phone, lab);
  env.ctx?.waitUntil?.(sendScanNotification(env, s, lab.name, result.time, result.status));
  return json(result);
}

async function apiLive(env, url) {
  const s = await getSession(env, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  const rows = await env.DB.prepare(
    `SELECT l.name,l.confirmed,a.scanned_at
       FROM attendance a JOIN labourers l ON l.phone=a.phone
      WHERE a.token=? ORDER BY a.scanned_at DESC LIMIT 400`
  ).bind(s.token).all();
  return json({
    status: 'ok', site: s.site, date: s.date, open: isOpen(s), until: kwTime(env, s.expires_at),
    list: rows.results.map((r) => ({ name: r.name, time: kwTime(env, r.scanned_at), pending: r.confirmed ? 0 : 1 })),
  });
}

/* ═══════════════════════════════════════ EXPORT (Power Query) ══════════════ */

function csvCell(v) {
  v = String(v ?? '');
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}

async function apiExport(env, url) {
  const key = url.searchParams.get('key') || '';
  if (!env.EXPORT_KEY || !safeEq(key, env.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });

  const to   = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to')   || '') ? url.searchParams.get('to')   : kwDate(env);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : kwDate(env, Date.now() - 45 * 86_400_000);

  const rows = await env.DB.prepare(
    `SELECT a.phone, a.site, a.date, a.scanned_at,
            l.name, l.civil_id, l.team,
            a.ot_hours, a.ot_scanned_at, a.supervisor_phone
       FROM attendance a JOIN labourers l ON l.phone = a.phone
      WHERE l.confirmed=1 AND a.date>=? AND a.date<=?
      ORDER BY a.date, a.site, a.scanned_at`
  ).bind(from, to).all();

  /* Cols A–G: same as V1. Cols H–J: V2 additions.
     Excel HOW TO USE sheet already documents this layout. */
  const lines = ['phone,site,ymd,time,name,civil_id,team,ot_hours,ot_scanned_at,supervisor_phone'];
  for (const r of rows.results) {
    lines.push([
      r.phone, r.site, r.date.replace(/-/g, ''),
      kwTime(env, r.scanned_at),
      r.name, r.civil_id || '', r.team,
      r.ot_hours ?? '', r.ot_scanned_at ? kwTime(env, r.ot_scanned_at) : '', r.supervisor_phone || '',
    ].map(csvCell).join(','));
  }
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC },
  });
}

/* ═══════════════════════════════════════ DRIVER API ════════════════════════ */

/**
 * GET  /api/driver/login   ?phone=  → { ok, name, role, trips_today }
 * POST /api/driver/punch   { phone, action:'in'|'out', site, vehicle_id, notes }
 * GET  /api/driver/trips   ?phone=&date=
 * GET  /api/driver/vehicles          → list for dropdown
 */

async function driverLogin(env, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);
  const sup = await env.DB.prepare(
    "SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1"
  ).bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);

  const date  = kwDate(env);
  const trips = await env.DB.prepare(
    'SELECT * FROM driver_log WHERE driver_phone=? AND date=? ORDER BY punch_in'
  ).bind(phone, date).all();

  return json({
    ok: true, name: sup.name, phone,
    trips: trips.results.map((t) => ({
      id: t.id,
      site: t.site,
      vehicle: t.vehicle_id,
      notes: t.notes,
      punch_in:  t.punch_in  ? kwTime(env, t.punch_in)  : null,
      punch_out: t.punch_out ? kwTime(env, t.punch_out) : null,
      hours: t.punch_out ? Math.round(((t.punch_out - t.punch_in) / 3_600_000) * 100) / 100 : null,
      ot_hours: t.ot_hours,
    })),
  });
}

async function driverPunch(env, req) {
  const b     = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await env.DB.prepare(
    "SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1"
  ).bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);

  const action = b.action === 'out' ? 'out' : 'in';
  const site   = cleanSite(b.site || '');
  const now    = Date.now();
  const date   = kwDate(env);

  if (action === 'in') {
    // Open trip — vehicle required
    const vehicleId = safeNum(b.vehicle_id, 0);
    if (!vehicleId) return json({ error: 'vehicle_required' }, 400);
    if (!site)      return json({ error: 'site_required' }, 400);

    const r = await env.DB.prepare(
      `INSERT INTO driver_log(driver_phone,driver_name,site,date,vehicle_id,notes,punch_in,supervisor_phone)
       VALUES(?,?,?,?,?,?,?,?)`
    ).bind(phone, sup.name, site, date, vehicleId, String(b.notes || '').slice(0, 100), now, null).run();

    // Notify engineers
    const veh = await env.DB.prepare('SELECT name FROM vehicles WHERE id=?').bind(vehicleId).first();
    env.ctx?.waitUntil?.(notifyEngineers(env,
      `🚗 <b>Driver IN</b>\n👤 ${sup.name}\n📍 ${site}  🚙 ${veh?.name ?? vehicleId}\n🕐 ${kwTime(env, now)}`
    ));

    return json({ ok: true, trip_id: r.meta.last_row_id, action: 'in', time: kwTime(env, now) });
  }

  // action === 'out' — close the latest open trip for this driver today
  const open = await env.DB.prepare(
    'SELECT * FROM driver_log WHERE driver_phone=? AND date=? AND punch_out IS NULL ORDER BY punch_in DESC LIMIT 1'
  ).bind(phone, date).first();

  if (!open) return json({ error: 'no_open_trip' }, 400);

  const durationMs  = now - open.punch_in;
  const dutyHours   = 12;
  const totalHours  = durationMs / 3_600_000;
  const otHours     = Math.max(0, Math.round((totalHours - dutyHours) * 100) / 100);

  await env.DB.prepare(
    'UPDATE driver_log SET punch_out=?, ot_hours=? WHERE id=?'
  ).bind(now, otHours, open.id).run();

  const veh = await env.DB.prepare('SELECT name FROM vehicles WHERE id=?').bind(open.vehicle_id).first();
  env.ctx?.waitUntil?.(notifyEngineers(env,
    `🏁 <b>Driver OUT</b>\n👤 ${sup.name}\n📍 ${open.site}  🚙 ${veh?.name ?? open.vehicle_id}\n` +
    `⏱ ${Math.round(totalHours * 10) / 10}h worked  |  OT: ${otHours}h\n🕐 ${kwTime(env, now)}`
  ));

  return json({ ok: true, trip_id: open.id, action: 'out', time: kwTime(env, now), total_hours: Math.round(totalHours * 100) / 100, ot_hours: otHours });
}

async function driverTrips(env, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  const date  = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '')
    ? url.searchParams.get('date') : kwDate(env);

  const rows = await env.DB.prepare(
    `SELECT d.*, v.name AS vehicle_name
       FROM driver_log d LEFT JOIN vehicles v ON v.id=d.vehicle_id
      WHERE d.driver_phone=? AND d.date=? ORDER BY d.punch_in`
  ).bind(phone, date).all();

  return json({
    list: rows.results.map((t) => ({
      id: t.id,
      site: t.site, vehicle: t.vehicle_name ?? t.vehicle_id, notes: t.notes,
      punch_in:  t.punch_in  ? kwTime(env, t.punch_in)  : null,
      punch_out: t.punch_out ? kwTime(env, t.punch_out) : null,
      hours: t.punch_out ? Math.round(((t.punch_out - t.punch_in) / 3_600_000) * 100) / 100 : null,
      ot_hours: t.ot_hours,
    })),
  });
}

async function driverExport(env, url) {
  const key = url.searchParams.get('key') || '';
  if (!env.EXPORT_KEY || !safeEq(key, env.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });

  const to   = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('to')   || '') ? url.searchParams.get('to')   : kwDate(env);
  const from = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('from') || '') ? url.searchParams.get('from') : kwDate(env, Date.now() - 45 * 86_400_000);

  const rows = await env.DB.prepare(
    `SELECT d.driver_phone, d.driver_name, d.site, d.date, v.name AS vehicle,
            d.notes, d.punch_in, d.punch_out, d.ot_hours
       FROM driver_log d LEFT JOIN vehicles v ON v.id=d.vehicle_id
      WHERE d.date>=? AND d.date<=? ORDER BY d.date, d.driver_name, d.punch_in`
  ).bind(from, to).all();

  const lines = ['phone,name,site,date,vehicle,notes,punch_in,punch_out,hours_worked,ot_hours'];
  for (const r of rows.results) {
    const hrs = r.punch_out ? Math.round(((r.punch_out - r.punch_in) / 3_600_000) * 100) / 100 : '';
    lines.push([
      r.driver_phone, r.driver_name, r.site,
      r.date.replace(/-/g, ''),
      r.vehicle || '', r.notes || '',
      r.punch_in  ? kwTime(env, r.punch_in)  : '',
      r.punch_out ? kwTime(env, r.punch_out) : '',
      hrs, r.ot_hours ?? '',
    ].map(csvCell).join(','));
  }
  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC },
  });
}

/* ═══════════════════════════════════════ EQUIPMENT & SUPPLY ════════════════ */

async function apiLogEquipment(env, req) {
  const b          = await body(req);
  const supPhone   = normPhone(b.supervisor_phone || '');
  const site       = cleanSite(b.site || '');
  const date       = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : kwDate(env);

  if (!site) return json({ error: 'site_required' }, 400);

  await env.DB.prepare(
    `INSERT INTO equipment_log
       (site,date,equipment_type,vendor,count,status,idle_reason,ot_hours,operator_name,remarks,supervisor_phone,logged_at)
     VALUES(?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(
    site, date,
    String(b.equipment_type || '').slice(0, 50),
    String(b.vendor         || '').slice(0, 50),
    safeNum(b.count, 1),
    String(b.status         || 'present').slice(0, 20),
    String(b.idle_reason    || '').slice(0, 100),
    safeNum(b.ot_hours, 0),
    String(b.operator_name  || '').slice(0, 60),
    String(b.remarks        || '').slice(0, 200),
    supPhone || null,
    Date.now()
  ).run();

  return json({ ok: true });
}

async function apiGetEquipment(env, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '')
    ? url.searchParams.get('date') : kwDate(env);
  if (!site) return json({ error: 'site_required' }, 400);

  const rows = await env.DB.prepare(
    `SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at`
  ).bind(site, date).all();

  return json({ list: rows.results });
}

async function apiLogSupply(env, req) {
  const b        = await body(req);
  const supPhone = normPhone(b.supervisor_phone || '');
  const site     = cleanSite(b.site || '');
  const date     = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : kwDate(env);

  if (!site) return json({ error: 'site_required' }, 400);

  await env.DB.prepare(
    `INSERT INTO supply_log(site,date,item,quantity,unit,remarks,supervisor_phone,logged_at)
     VALUES(?,?,?,?,?,?,?,?)`
  ).bind(
    site, date,
    String(b.item     || '').slice(0, 60),
    safeNum(b.quantity, 0),
    String(b.unit     || '').slice(0, 20),
    String(b.remarks  || '').slice(0, 200),
    supPhone || null,
    Date.now()
  ).run();

  return json({ ok: true });
}

async function apiGetSupply(env, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(url.searchParams.get('date') || '')
    ? url.searchParams.get('date') : kwDate(env);
  if (!site) return json({ error: 'site_required' }, 400);

  const rows = await env.DB.prepare(
    `SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at`
  ).bind(site, date).all();

  return json({ list: rows.results });
}

/* ═══════════════════════════════════════ SUPERVISOR API ════════════════════ */

/**
 * POST /api/supervisor/login  { phone }
 * GET  /api/supervisor/dashboard?phone=&token=
 * POST /api/supervisor/remove  { phone, attendance_id, reason }  (logs removal)
 */

async function supervisorLogin(env, req) {
  const b     = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await getSupervisor(env, phone);
  if (!sup) return json({ error: 'not_found' }, 404);

  // Return their active session token for today if any, else list sites
  const date     = kwDate(env);
  const sessions = await env.DB.prepare(
    `SELECT s.token, s.site, s.expires_at,
            (SELECT COUNT(*) FROM attendance a WHERE a.token=s.token) AS cnt
       FROM sessions s WHERE s.date=? AND s.supervisor_phone=? ORDER BY s.created_at DESC`
  ).bind(date, phone).all();

  return json({
    ok: true, name: sup.name, role: sup.role, phone,
    sessions: sessions.results.map((s) => ({
      token: s.token, site: s.site, count: s.cnt, open: Date.now() <= s.expires_at,
    })),
  });
}

async function supervisorDashboard(env, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  const token = url.searchParams.get('token') || '';
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await getSupervisor(env, phone);
  if (!sup) return json({ error: 'not_found' }, 404);

  const s = await getSession(env, token);
  if (!s || s.supervisor_phone !== phone) return json({ error: 'invalid_token' }, 403);

  const att = await env.DB.prepare(
    `SELECT a.id, a.phone, l.name, l.team, l.confirmed, a.scanned_at, a.ot_hours
       FROM attendance a JOIN labourers l ON l.phone=a.phone
      WHERE a.token=? ORDER BY a.scanned_at`
  ).bind(token).all();

  const eq = await env.DB.prepare(
    'SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(s.site, s.date).all();

  const sup2 = await env.DB.prepare(
    'SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(s.site, s.date).all();

  return json({
    site: s.site, date: s.date, open: isOpen(s),
    attendance: att.results.map((r) => ({
      id: r.id, phone: r.phone, name: r.name, team: r.team, confirmed: r.confirmed,
      time: kwTime(env, r.scanned_at), ot_hours: r.ot_hours,
    })),
    equipment: eq.results,
    supply: sup2.results,
  });
}

async function supervisorRemoveScan(env, req) {
  const b     = await body(req);
  const phone = normPhone(b.supervisor_phone || '');
  const sup   = await getSupervisor(env, phone);
  if (!sup) return json({ error: 'not_found' }, 404);

  const id = Number(b.attendance_id) || 0;
  if (!id) return json({ error: 'invalid_id' }, 400);

  // Verify the attendance row belongs to a session owned by this supervisor
  const att = await env.DB.prepare(
    `SELECT a.*, s.supervisor_phone FROM attendance a
       JOIN sessions s ON s.token=a.token WHERE a.id=?`
  ).bind(id).first();

  if (!att || att.supervisor_phone !== phone) return json({ error: 'forbidden' }, 403);

  // Log the removal, then delete
  await env.DB.prepare(
    `INSERT INTO scan_removals(attendance_id,supervisor_phone,reason,removed_at)
     VALUES(?,?,?,?)`
  ).bind(id, phone, String(b.reason || '').slice(0, 200), Date.now()).run();

  await env.DB.prepare('DELETE FROM attendance WHERE id=?').bind(id).run();

  await notifyEngineers(env,
    `🗑️ <b>Scan removed by supervisor</b>\n` +
    `👷 Supervisor: ${sup.name}\n` +
    `🔑 Attendance ID: ${id}\n` +
    `📝 Reason: ${b.reason || '(none)'}`
  );

  return json({ ok: true });
}

/* ═══════════════════════════════════════ ADMIN API ════════════════════════ */

async function adminLogin(env, req) {
  const ip    = req.headers.get('CF-Connecting-IP') || 'x';
  const since = Date.now() - 15 * 60_000;
  await env.DB.prepare('DELETE FROM login_fail WHERE ts<?').bind(since).run();
  const f = await env.DB.prepare('SELECT COUNT(*) c FROM login_fail WHERE ip=?').bind(ip).first();
  if (f && f.c >= 5) return json({ error: 'Too many wrong tries. Wait 15 minutes.' }, 429);
  const b = await body(req);
  if (env.ADMIN_PIN && safeEq(String(b.pin || ''), String(env.ADMIN_PIN))) {
    await env.DB.prepare('DELETE FROM login_fail WHERE ip=?').bind(ip).run();
    return json({ ok: true }, 200, { 'Set-Cookie': await adminCookie(env) });
  }
  await env.DB.prepare('INSERT INTO login_fail(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();
  return json({ error: 'Wrong PIN' }, 401);
}

async function adminSession(env, req) {
  const b          = await body(req);
  const site       = cleanSite(b.site);
  const supPhone   = normPhone(b.supervisor_phone || '');
  const date       = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : kwDate(env);
  if (site.length < 2) return json({ error: 'Type the site name' }, 400);

  let s = await env.DB.prepare(
    'SELECT * FROM sessions WHERE lower(site)=lower(?) AND date=?'
  ).bind(site, date).first();

  const now = Date.now();
  if (!s) {
    s = {
      token: newToken(), site, date,
      supervisor_phone: supPhone || null,
      created_at: now, expires_at: now + sesMs(env),
      revoked: 0, confirmed: 0,
    };
    await env.DB.prepare(
      `INSERT INTO sessions(token,site,date,supervisor_phone,created_at,expires_at,revoked,confirmed)
       VALUES(?,?,?,?,?,?,0,0)`
    ).bind(s.token, s.site, s.date, s.supervisor_phone, s.created_at, s.expires_at).run();
  } else if (b.reopen || now > s.expires_at) {
    s.expires_at = now + sesMs(env);
    await env.DB.prepare('UPDATE sessions SET expires_at=?, revoked=0 WHERE token=?')
      .bind(s.expires_at, s.token).run();
  }

  return json({ token: s.token, site: s.site, date: s.date, until: kwTime(env, s.expires_at) });
}

async function adminSessions(env, url) {
  const date = url.searchParams.get('date') || kwDate(env);
  const rows = await env.DB.prepare(
    `SELECT s.*,
            (SELECT COUNT(*) FROM attendance a WHERE a.token=s.token) AS cnt
       FROM sessions s WHERE s.date=? ORDER BY s.created_at`
  ).bind(date).all();
  const sites = await env.DB.prepare('SELECT DISTINCT site FROM sessions ORDER BY site').all();
  return json({
    sites: sites.results.map((r) => r.site),
    list: rows.results.map((s) => ({
      token: s.token, site: s.site, date: s.date,
      count: s.cnt, open: isOpen(s), until: kwTime(env, s.expires_at),
      supervisor_phone: s.supervisor_phone,
    })),
  });
}

async function adminAttendance(env, url) {
  const date = url.searchParams.get('date') || kwDate(env);
  const rows = await env.DB.prepare(
    `SELECT a.id, a.phone, a.site, a.scanned_at, a.ot_hours, a.supervisor_phone,
            l.name, l.team, l.confirmed
       FROM attendance a JOIN labourers l ON l.phone=a.phone
      WHERE a.date=? ORDER BY a.site, a.scanned_at`
  ).bind(date).all();
  return json({
    list: rows.results.map((r) => ({
      id: r.id, phone: r.phone, site: r.site, name: r.name, team: r.team,
      confirmed: r.confirmed, time: kwTime(env, r.scanned_at),
      ot_hours: r.ot_hours, supervisor_phone: r.supervisor_phone,
    })),
  });
}

async function adminCasuals(env) {
  const rows = await env.DB.prepare(
    `SELECT l.phone, l.name, l.civil_id, l.team,
            (SELECT site FROM attendance a WHERE a.phone=l.phone ORDER BY scanned_at LIMIT 1) site,
            (SELECT date FROM attendance a WHERE a.phone=l.phone ORDER BY scanned_at LIMIT 1) date
       FROM labourers l WHERE l.confirmed=0 ORDER BY l.created_at`
  ).all();
  return json({ list: rows.results });
}

async function adminImport(env, req) {
  const b     = await body(req);
  const lines = String(b.text || '').split(/\r?\n/);
  const stmts = []; let skipped = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols  = line.includes('\t') ? line.split('\t') : line.split(',');
    const phone = normPhone(cols[0]);
    const name  = cleanName(cols[1]);
    if (!validPhone(phone) || name.length < 2) { skipped++; continue; }
    const civil       = String(cols[2] || '').replace(/\D/g, '') || null;
    const nationality = String(cols[4] || '').trim().slice(0, 40) || null; // col E (V2 optional)
    stmts.push(env.DB.prepare(
      `INSERT INTO labourers(phone,name,civil_id,team,nationality,is_casual,is_active,confirmed,created_at)
       VALUES(?,?,?,?,?,0,1,1,?)
       ON CONFLICT(phone) DO UPDATE SET
         name=excluded.name, civil_id=excluded.civil_id,
         team=excluded.team, nationality=excluded.nationality,
         is_active=1, confirmed=1`
    ).bind(phone, name, civil, normTeam(cols[3]), nationality, Date.now()));
  }
  if (!stmts.length) return json({ error: 'No valid lines found.' });
  for (let i = 0; i < stmts.length; i += 50) await env.DB.batch(stmts.slice(i, i + 50));
  return json({ imported: stmts.length, skipped });
}

/* ── Supervisor CRUD ─────────────────────────────────────────────────────── */

async function adminSupervisors(env) {
  const rows = await env.DB.prepare(
    'SELECT phone,name,role,is_active,telegram_chat_id FROM supervisors ORDER BY name'
  ).all();
  return json({ list: rows.results });
}

async function adminSupervisorUpsert(env, req) {
  const b     = await body(req);
  const phone = normPhone(b.phone || '');
  const name  = cleanName(b.name  || '');
  const role  = ['supervisor','engineer','driver'].includes(b.role) ? b.role : 'supervisor';
  if (!validPhone(phone) || name.length < 2) return json({ error: 'bad' }, 400);

  await env.DB.prepare(
    `INSERT INTO supervisors(phone,name,role,is_active,telegram_chat_id,created_at)
     VALUES(?,?,?,1,?,?)
     ON CONFLICT(phone) DO UPDATE SET
       name=excluded.name, role=excluded.role,
       is_active=excluded.is_active,
       telegram_chat_id=excluded.telegram_chat_id`
  ).bind(phone, name, role, b.telegram_chat_id || null, Date.now()).run();

  return json({ ok: true });
}

async function adminSupervisorToggle(env, req) {
  const b = await body(req);
  await env.DB.prepare('UPDATE supervisors SET is_active=? WHERE phone=?')
    .bind(b.is_active ? 1 : 0, normPhone(b.phone || '')).run();
  return json({ ok: true });
}

/* ── Vehicle CRUD ────────────────────────────────────────────────────────── */

async function adminVehicles(env) {
  const rows = await env.DB.prepare(
    'SELECT id, name, plate, type, is_active FROM vehicles ORDER BY name'
  ).all();
  return json({ list: rows.results });
}

async function adminVehicleUpsert(env, req) {
  const b = await body(req);
  const name = String(b.name || '').trim().slice(0, 60);
  if (!name) return json({ error: 'name_required' }, 400);

  if (b.id) {
    await env.DB.prepare(
      'UPDATE vehicles SET name=?, plate=?, type=?, is_active=? WHERE id=?'
    ).bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), b.is_active ? 1 : 0, Number(b.id)).run();
  } else {
    await env.DB.prepare(
      'INSERT INTO vehicles(name,plate,type,is_active,created_at) VALUES(?,?,?,1,?)'
    ).bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), Date.now()).run();
  }
  return json({ ok: true });
}

/* ── Absent-list trigger (manual or cron) ───────────────────────────────── */
async function adminTriggerAbsent(env, req) {
  const b = await body(req);
  if (!b.token) return json({ error: 'token_required' }, 400);
  await sendAbsentList(env, b.token);
  return json({ ok: true });
}

/* ── Admin router ────────────────────────────────────────────────────────── */
async function adminRoute(env, req, url) {
  const p = url.pathname;
  if (p === '/api/admin/login') return adminLogin(env, req);
  if (!(await isAdmin(req, env))) return json({ error: 'auth' }, 401);

  if (p === '/api/admin/ping')    return json({ ok: true });
  if (p === '/api/admin/logout')  return json({ ok: true }, 200, {
    'Set-Cookie': 'rc_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict',
  });

  // Sessions
  if (p === '/api/admin/session')   return adminSession(env, req);
  if (p === '/api/admin/sessions')  return adminSessions(env, url);

  // Attendance
  if (p === '/api/admin/attendance') return adminAttendance(env, url);
  if (p === '/api/admin/attendance/delete') {
    const b = await body(req);
    await env.DB.prepare('DELETE FROM attendance WHERE id=?').bind(Number(b.id) || 0).run();
    return json({ ok: true });
  }

  // Casuals
  if (p === '/api/admin/casuals') return adminCasuals(env);
  if (p === '/api/admin/casual/confirm') {
    const b    = await body(req);
    const name = cleanName(b.name);
    if (name.length < 2) return json({ error: 'name' }, 400);
    await env.DB.prepare(
      'UPDATE labourers SET name=?,civil_id=?,team=?,confirmed=1 WHERE phone=?'
    ).bind(name, String(b.civil_id || '').replace(/\D/g, '') || null, normTeam(b.team), normPhone(b.phone)).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/casual/reject') {
    const b = await body(req); const ph = normPhone(b.phone);
    await env.DB.prepare('DELETE FROM attendance WHERE phone=? AND phone IN (SELECT phone FROM labourers WHERE confirmed=0)').bind(ph).run();
    await env.DB.prepare('DELETE FROM labourers WHERE phone=? AND confirmed=0').bind(ph).run();
    return json({ ok: true });
  }

  // Labourers
  if (p === '/api/admin/labourers') {
    const r = await env.DB.prepare(
      'SELECT phone,name,civil_id,team,nationality,is_casual,is_active,confirmed FROM labourers ORDER BY name'
    ).all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/labourer') {
    const b = await body(req);
    await env.DB.prepare('UPDATE labourers SET is_active=? WHERE phone=?')
      .bind(b.is_active ? 1 : 0, normPhone(b.phone)).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/labourers/import') return adminImport(env, req);
  if (p === '/api/admin/exporturl')
    return json({ url: `${url.origin}/api/export?key=${env.EXPORT_KEY}` });
  if (p === '/api/admin/driver/exporturl')
    return json({ url: `${url.origin}/api/driver/export?key=${env.EXPORT_KEY}` });

  // Supervisors
  if (p === '/api/admin/supervisors')       return adminSupervisors(env);
  if (p === '/api/admin/supervisor/upsert') return adminSupervisorUpsert(env, req);
  if (p === '/api/admin/supervisor/toggle') return adminSupervisorToggle(env, req);

  // Vehicles
  if (p === '/api/admin/vehicles')         return adminVehicles(env);
  if (p === '/api/admin/vehicle/upsert')   return adminVehicleUpsert(env, req);

  // Absent trigger
  if (p === '/api/admin/absent') return adminTriggerAbsent(env, req);

  // Settings
  if (p === '/api/admin/settings') {
    const b = await body(req);
    for (const [k, v] of Object.entries(b)) await setSetting(env, k, v);
    return json({ ok: true });
  }

  return json({ error: 'not found' }, 404);
}

/* ═══════════════════════════════════════ CRON ══════════════════════════════ */
/**
 * Scheduled job — runs every hour via Cloudflare Cron Trigger.
 * Checks for sessions that expired ~8h ago and sends absent list.
 * Configure in wrangler.toml:
 *   [triggers]
 *   crons = ["0 * * * *"]
 */
async function handleCron(env) {
  const now       = Date.now();
  const eightAgo  = now - 8 * 3_600_000;
  const nineAgo   = now - 9 * 3_600_000;

  // Sessions that expired between 8h and 9h ago (1h window so we don't re-send)
  const sessions = await env.DB.prepare(
    `SELECT token FROM sessions
      WHERE expires_at BETWEEN ? AND ? AND revoked=0`
  ).bind(nineAgo, eightAgo).all();

  for (const s of sessions.results) {
    await sendAbsentList(env, s.token);
  }
}

/* ═══════════════════════════════════════ ROUTER ════════════════════════════ */

export default {
  async fetch(req, env, ctx) {
    // Attach ctx so waitUntil works for Telegram fire-and-forget
    env.ctx = ctx;

    const url = new URL(req.url);
    const p   = url.pathname;

    try {
      /* ── Pages ── */
      if (p === '/' || p === '/admin')  return html(adminPage());
      if (p === '/scan')                return html(scanPage());
      if (p.startsWith('/q/'))          return html(supervisorPage());
      if (p === '/driver')              return html(driverPage());

      /* ── Public scan API ── */
      if (p === '/api/info')                                    return apiInfo(env, url);
      if (p === '/api/live')                                    return apiLive(env, url);
      if (p === '/api/export')                                  return apiExport(env, url);
      if (req.method === 'POST' && p === '/api/scan')           return apiScan(env, req);
      if (req.method === 'POST' && p === '/api/register')       return apiRegister(env, req);

      /* ── Supervisor API ── */
      if (req.method === 'POST' && p === '/api/supervisor/login')  return supervisorLogin(env, req);
      if (p === '/api/supervisor/dashboard')                        return supervisorDashboard(env, url);
      if (req.method === 'POST' && p === '/api/supervisor/remove')  return supervisorRemoveScan(env, req);

      /* ── Equipment & Supply ── */
      if (req.method === 'POST' && p === '/api/equipment')  return apiLogEquipment(env, req);
      if (p === '/api/equipment')                            return apiGetEquipment(env, url);
      if (req.method === 'POST' && p === '/api/supply')     return apiLogSupply(env, req);
      if (p === '/api/supply')                               return apiGetSupply(env, url);

      /* ── Driver API ── */
      if (p === '/api/driver/login')                            return driverLogin(env, url);
      if (req.method === 'POST' && p === '/api/driver/punch')   return driverPunch(env, req);
      if (p === '/api/driver/trips')                            return driverTrips(env, url);
      if (p === '/api/driver/vehicles') {
        const rows = await env.DB.prepare(
          'SELECT id,name,plate,type FROM vehicles WHERE is_active=1 ORDER BY name'
        ).all();
        return json({ list: rows.results });
      }
      if (p === '/api/driver/export') return driverExport(env, url);

      /* ── Admin API ── */
      if (p.startsWith('/api/admin/')) return adminRoute(env, req, url);

      return new Response('Not found', { status: 404 });
    } catch (e) {
      console.error(e);
      return json({ status: 'error', error: 'server' }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(handleCron(env));
  },
};
