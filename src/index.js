import { scanPage, supervisorPage, adminPage } from './pages.js';
import { driverPage } from './driverPage.js';
import { pickLang, buildNotice } from './i18n.js';

const enc = new TextEncoder();
const SEC = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' };
const json = (o, s = 200, x = {}) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...SEC, ...x } });
const html = (b) => new Response(b, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...SEC } });
const tzOff = (e) => Number(e.TZ_OFFSET_HOURS || 3) * 3600000;
const kwDate = (e, ms = Date.now()) => new Date(ms + tzOff(e)).toISOString().slice(0, 10);
const kwTime = (e, ms) => new Date(ms + tzOff(e)).toISOString().slice(11, 16);
const sesMs = (e) => Number(e.SESSION_HOURS || 8) * 3600000;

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
const normTeam = (t) => (/SANJ/i.test(String(t || '')) ? 'SANJEEV' : 'FOREMAN');
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 60);
const cleanSite = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 40);
const safeNum = (v, d = 0) => { const n = Number(v); return isFinite(n) ? n : d; };
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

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
const secretKey = (e) => `${e.ADMIN_PIN}|${e.EXPORT_KEY}`;
async function adminCookie(e) {
  const exp = Date.now() + 12 * 3600000;
  return `rc_admin=${exp}.${await hmac(secretKey(e), 'admin.' + exp)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`;
}
async function isAdmin(req, e) {
  const m = /(?:^|;\s*)rc_admin=(\d+)\.([0-9a-f]+)/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEq(await hmac(secretKey(e), 'admin.' + m[1]), m[2]);
}
async function body(req) { try { return await req.json(); } catch { return {}; } }

const getSession = (e, t) => e.DB.prepare('SELECT * FROM sessions WHERE token=?').bind(String(t || '')).first();
const isOpen = (s) => s && !s.revoked && Date.now() <= s.expires_at;
const getSupervisor = (e, p) => e.DB.prepare('SELECT * FROM supervisors WHERE phone=? AND is_active=1').bind(p).first();
const getLabourer = (e, p) => e.DB.prepare('SELECT * FROM labourers WHERE phone=? AND is_active=1').bind(p).first();
async function getSetting(e, k) { const r = await e.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first(); return r ? r.value : null; }
async function setSetting(e, k, v) { await e.DB.prepare('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value').bind(k, String(v)).run(); }
async function isLocked(e, date, site) {
  const y = Number(date.slice(0, 4)), m = Number(date.slice(5, 7));
  const r = await e.DB.prepare('SELECT 1 FROM payroll_periods WHERE year=? AND month=? AND (site IS NULL OR site=?) LIMIT 1').bind(y, m, site).first();
  return !!r;
}

async function tgSend(e, chatId, text) {
  if (!e.TELEGRAM_BOT_TOKEN || !chatId) return;
  try {
    await fetch(`https://api.telegram.org/bot${e.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text })
    });
  } catch {}
}
async function notifyEngineers(e, text) {
  const r = await e.DB.prepare("SELECT telegram_chat_id FROM supervisors WHERE role IN ('engineer','admin') AND is_active=1 AND telegram_chat_id IS NOT NULL").all();
  await Promise.all(r.results.map((x) => tgSend(e, x.telegram_chat_id, text)));
}
async function notifyLabourer(e, lab, type, vars) {
  if (!lab || !lab.telegram_chat_id) return;
  await tgSend(e, lab.telegram_chat_id, buildNotice(type, pickLang(lab), vars));
}

async function telegramWebhook(e, req) {
  const b = await body(req);
  const msg = b.message;
  if (!msg) return json({ ok: true });
  const chatId = String(msg.chat.id);
  const m = /^\/start\s+(\d{7,15})$/.exec(String(msg.text || ''));
  if (m) {
    const phone = normPhone(m[1]);
    const lab = await e.DB.prepare('SELECT * FROM labourers WHERE phone=?').bind(phone).first();
    if (lab) {
      await e.DB.prepare('UPDATE labourers SET telegram_chat_id=? WHERE phone=?').bind(chatId, phone).run();
      await tgSend(e, chatId, buildNotice('welcome', pickLang(lab), { name: lab.name, site: '-' }));
      return json({ ok: true });
    }
    const sup = await e.DB.prepare('SELECT * FROM supervisors WHERE phone=?').bind(phone).first();
    if (sup) {
      await e.DB.prepare('UPDATE supervisors SET telegram_chat_id=? WHERE phone=?').bind(chatId, phone).run();
      await tgSend(e, chatId, '✅ Linked: ' + sup.name + ' (' + sup.role + ')');
      return json({ ok: true });
    }
    await tgSend(e, chatId, '⚠️ Not registered: ' + phone);
  }
  return json({ ok: true });
}

async function markAttendance(e, s, phone, lab) {
  const now = Date.now();
  const r = await e.DB.prepare('INSERT OR IGNORE INTO attendance(phone,site,date,scanned_at,token,status,supervisor_phone) VALUES(?,?,?,?,?,?,?)')
    .bind(phone, s.site, s.date, now, s.token, 'approved', s.supervisor_phone || null).run();
  if (r.meta.changes === 0) {
    const old = await e.DB.prepare('SELECT scanned_at FROM attendance WHERE phone=? AND site=? AND date=?').bind(phone, s.site, s.date).first();
    return { status: 'already', name: lab.name, time: kwTime(e, old?.scanned_at ?? now), phone };
  }
  return { status: 'ok', name: lab.name, time: kwTime(e, now), site: s.site, date: s.date, pending: lab.confirmed ? 0 : 1, phone };
}
async function sendScanNotice(e, s, lab, time, status) {
  const sup = s.supervisor_phone ? await getSupervisor(e, s.supervisor_phone) : null;
  await notifyLabourer(e, lab, 'present', { site: s.site, time, date: s.date, name: lab.name, sup: sup?.name || '-' });
  await notifyEngineers(e, (status === 'already' ? '🔁 ' : '✅ ') + lab.name + '\n📍 ' + s.site + '\n🕐 ' + time + '\n📅 ' + s.date);
}

async function apiInfo(e, url) {
  const s = await getSession(e, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  return json({ status: isOpen(s) ? 'open' : 'closed', site: s.site, date: s.date });
}
async function apiScan(e, req) {
  const b = await body(req);
  const s = await getSession(e, b.t);
  if (!s) return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed', site: s.site, date: s.date });
  const phone = normPhone(b.phone);
  if (!validPhone(phone)) return json({ status: 'bad' });
  const lab = await getLabourer(e, phone);
  if (!lab) return json({ status: 'unknown', phone });
  const result = await markAttendance(e, s, phone, lab);
  e.ctx?.waitUntil?.(sendScanNotice(e, s, lab, result.time, result.status));
  return json(result);
}
async function apiRegister(e, req) {
  const b = await body(req);
  const s = await getSession(e, b.t);
  if (!s) return json({ status: 'invalid' });
  if (!isOpen(s)) return json({ status: 'closed' });
  const phone = normPhone(b.phone);
  const name = cleanName(b.name);
  if (!validPhone(phone) || name.length < 2) return json({ status: 'bad' });
  const nat = String(b.nationality || '').slice(0, 40) || null;
  let lab = await e.DB.prepare('SELECT * FROM labourers WHERE phone=?').bind(phone).first();
  if (!lab) {
    await e.DB.prepare('INSERT INTO labourers(phone,name,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,1,1,0,?)')
      .bind(phone, name, normTeam(b.team), nat, Date.now()).run();
    await e.DB.prepare('INSERT INTO pending_labourers(phone,name,nationality,team,site,supervisor_phone,token,scanned_at,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)')
      .bind(phone, name, nat, normTeam(b.team), s.site, s.supervisor_phone || null, s.token, Date.now(), 'pending', Date.now()).run();
    lab = { phone, name, confirmed: 0, nationality: nat };
    e.ctx?.waitUntil?.(notifyEngineers(e, '🆕👤 New worker awaiting approval\n' + name + '\n📱 ' + phone + '\n📍 ' + s.site));
  } else if (!lab.is_active) {
    return json({ status: 'unknown', phone });
  }
  const result = await markAttendance(e, s, phone, lab);
  e.ctx?.waitUntil?.(sendScanNotice(e, s, lab, result.time, result.status));
  return json(result);
}
async function apiLive(e, url) {
  const s = await getSession(e, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });
  const rows = await e.DB.prepare("SELECT l.name,l.confirmed,a.scanned_at FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.site=? AND a.date=? AND a.status!='denied' ORDER BY a.scanned_at DESC LIMIT 400")
    .bind(s.site, s.date).all();
  return json({
    status: 'ok', site: s.site, date: s.date, open: isOpen(s), until: kwTime(e, s.expires_at),
    list: rows.results.map((r) => ({ name: r.name, time: kwTime(e, r.scanned_at), pending: r.confirmed ? 0 : 1 }))
  });
}

function csvCell(v) { v = String(v ?? ''); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
function dateRange(e, url) {
  return {
    to: isDate(url.searchParams.get('to')) ? url.searchParams.get('to') : kwDate(e),
    from: isDate(url.searchParams.get('from')) ? url.searchParams.get('from') : kwDate(e, Date.now() - 45 * 86400000)
  };
}
async function apiExport(e, url) {
  if (!e.EXPORT_KEY || !safeEq(url.searchParams.get('key') || '', e.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });
  const { from, to } = dateRange(e, url);
  const rows = await e.DB.prepare(`SELECT a.phone,a.site,a.date,a.scanned_at,l.name,l.civil_id,l.team,
    (SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved') ot_hours,
    (SELECT approved_at FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) ot_at,
    (SELECT marked_by FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) sup
    FROM attendance a JOIN labourers l ON l.phone=a.phone
    WHERE l.confirmed=1 AND a.status='approved' AND a.date>=? AND a.date<=? ORDER BY a.date,a.site,a.scanned_at`).bind(from, to).all();
  const lines = ['phone,site,ymd,time,name,civil_id,team,ot_hours,ot_scanned_at,supervisor_phone'];
  for (const r of rows.results) {
    lines.push([r.phone, r.site, r.date.replace(/-/g, ''), kwTime(e, r.scanned_at), r.name, r.civil_id || '', r.team,
      r.ot_hours ?? '', r.ot_at ? kwTime(e, r.ot_at) : '', r.sup || ''].map(csvCell).join(','));
  }
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC } });
}

const tripShape = (e, t) => ({
  id: t.id, site: t.site, vehicle: t.vehicle_name ?? t.vehicle_id, notes: t.notes,
  punch_in: t.punch_in ? kwTime(e, t.punch_in) : null,
  punch_out: t.punch_out ? kwTime(e, t.punch_out) : null,
  hours: t.net_hours, ot_hours: t.ot_hours, paused: !!t.pause_start
});
async function driverLogin(e, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);
  const sup = await e.DB.prepare("SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1").bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);
  const trips = await e.DB.prepare('SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.driver_phone=? AND d.date=? ORDER BY d.punch_in')
    .bind(phone, kwDate(e)).all();
  return json({ ok: true, name: sup.name, phone, trips: trips.results.map((t) => tripShape(e, t)) });
}
async function driverPunch(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);
  const sup = await e.DB.prepare("SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1").bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);
  const now = Date.now(), date = kwDate(e), action = String(b.action || 'in');
  const open = await e.DB.prepare('SELECT * FROM driver_trips WHERE driver_phone=? AND date=? AND punch_out IS NULL ORDER BY punch_in DESC LIMIT 1').bind(phone, date).first();
  const count = async () => (await e.DB.prepare('SELECT COUNT(*) c FROM driver_trips WHERE driver_phone=? AND date=?').bind(phone, date).first())?.c || 0;
  const insert = async (vehicleId, site, notes) => {
    const r = await e.DB.prepare('INSERT INTO driver_trips(driver_phone,driver_name,site,date,vehicle_id,trip_number,punch_in,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?)')
      .bind(phone, sup.name, site, date, vehicleId, (await count()) + 1, now, String(notes || '').slice(0, 100), now).run();
    return r.meta.last_row_id;
  };
  if (action === 'in') {
    const vehicleId = safeNum(b.vehicle_id, 0), site = cleanSite(b.site || '');
    if (!vehicleId) return json({ error: 'vehicle_required' }, 400);
    if (!site) return json({ error: 'site_required' }, 400);
    if (open) return json({ error: 'trip_already_open' }, 400);
    const id = await insert(vehicleId, site, b.notes);
    e.ctx?.waitUntil?.(notifyEngineers(e, '🚗▶️ Driver IN\n👤 ' + sup.name + '\n📍 ' + site + '\n🕐 ' + kwTime(e, now)));
    return json({ ok: true, trip_id: id, action: 'in', time: kwTime(e, now) });
  }
  if (!open) return json({ error: 'no_open_trip' }, 400);
  if (action === 'pause') {
    if (open.pause_start) return json({ error: 'already_paused' }, 400);
    await e.DB.prepare('UPDATE driver_trips SET pause_start=? WHERE id=?').bind(now, open.id).run();
    return json({ ok: true, action: 'pause', time: kwTime(e, now) });
  }
  if (action === 'resume') {
    if (!open.pause_start) return json({ error: 'not_paused' }, 400);
    await e.DB.prepare('UPDATE driver_trips SET pause_ms=pause_ms+?, pause_start=NULL WHERE id=?').bind(now - open.pause_start, open.id).run();
    return json({ ok: true, action: 'resume', time: kwTime(e, now) });
  }
  const pauseMs = open.pause_ms + (open.pause_start ? now - open.pause_start : 0);
  const net = Math.max(0, Math.round(((now - open.punch_in - pauseMs) / 3600000) * 100) / 100);
  if (action === 'change') {
    const vehicleId = safeNum(b.vehicle_id, 0);
    if (!vehicleId) return json({ error: 'vehicle_required' }, 400);
    await e.DB.prepare('UPDATE driver_trips SET punch_out=?,pause_ms=?,pause_start=NULL,net_hours=? WHERE id=?').bind(now, pauseMs, net, open.id).run();
    const id = await insert(vehicleId, cleanSite(b.site || open.site), b.notes || open.notes);
    e.ctx?.waitUntil?.(notifyEngineers(e, '🔄🚚 Vehicle change\n👤 ' + sup.name + '\n🕐 ' + kwTime(e, now)));
    return json({ ok: true, action: 'change', trip_id: id, time: kwTime(e, now) });
  }
  const duty = Number(await getSetting(e, 'driver_duty_hours') || 12);
  const ot = Math.max(0, Math.round((net - duty) * 100) / 100);
  await e.DB.prepare('UPDATE driver_trips SET punch_out=?,pause_ms=?,pause_start=NULL,net_hours=?,ot_hours=? WHERE id=?').bind(now, pauseMs, net, ot, open.id).run();
  e.ctx?.waitUntil?.(notifyEngineers(e, '🏁🛑 Driver OUT\n👤 ' + sup.name + '\n📍 ' + open.site + '\n⏱ ' + net + 'h | OT ' + ot + 'h'));
  return json({ ok: true, trip_id: open.id, action: 'out', time: kwTime(e, now), total_hours: net, ot_hours: ot });
}
async function driverTrips(e, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  const rows = await e.DB.prepare('SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.driver_phone=? AND d.date=? ORDER BY d.punch_in').bind(phone, date).all();
  return json({ list: rows.results.map((t) => tripShape(e, t)) });
}
async function driverExport(e, url) {
  if (!e.EXPORT_KEY || !safeEq(url.searchParams.get('key') || '', e.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });
  const { from, to } = dateRange(e, url);
  const rows = await e.DB.prepare('SELECT d.driver_phone,d.driver_name,d.site,d.date,v.name vehicle,d.notes,d.punch_in,d.punch_out,d.pause_ms,d.net_hours,d.ot_hours FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.date>=? AND d.date<=? ORDER BY d.date,d.driver_name,d.punch_in').bind(from, to).all();
  const lines = ['phone,name,site,date,vehicle,notes,punch_in,punch_out,break_hours,hours_worked,ot_hours'];
  for (const r of rows.results) {
    lines.push([r.driver_phone, r.driver_name, r.site, r.date.replace(/-/g, ''), r.vehicle || '', r.notes || '',
      r.punch_in ? kwTime(e, r.punch_in) : '', r.punch_out ? kwTime(e, r.punch_out) : '',
      Math.round((r.pause_ms / 3600000) * 100) / 100, r.net_hours ?? '', r.ot_hours ?? ''].map(csvCell).join(','));
  }
  return new Response(lines.join('\n') + '\n', { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC } });
}

async function apiLogEquipment(e, req) {
  const b = await body(req);
  const site = cleanSite(b.site || ''), date = isDate(b.date) ? b.date : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  const sup = normPhone(b.supervisor_phone || '') || null;
  const r = await e.DB.prepare('INSERT INTO equipment_log(site,date,equipment_type,vendor,count,status,idle_reason,operator_name,remarks,supervisor_phone,logged_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)')
    .bind(site, date, String(b.equipment_type || '').slice(0, 50), String(b.vendor || '').slice(0, 50), safeNum(b.count, 1),
      String(b.status || 'present').slice(0, 20), String(b.idle_reason || '').slice(0, 100),
      String(b.operator_name || '').slice(0, 60), String(b.remarks || '').slice(0, 200), sup, Date.now()).run();
  if (safeNum(b.ot_hours, 0) > 0) {
    await e.DB.prepare("INSERT INTO overtime_log(equipment_log_id,site,date,ot_hours,marked_by,status,created_at) VALUES(?,?,?,?,?,'pending',?)")
      .bind(r.meta.last_row_id, site, date, safeNum(b.ot_hours), sup || 'admin', Date.now()).run();
  }
  return json({ ok: true });
}
async function apiGetEquipment(e, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  const r = await e.DB.prepare('SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at').bind(site, date).all();
  return json({ list: r.results });
}
async function apiLogSupply(e, req) {
  const b = await body(req);
  const site = cleanSite(b.site || ''), date = isDate(b.date) ? b.date : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  await e.DB.prepare('INSERT INTO supply_log(site,date,item,quantity,unit,remarks,supervisor_phone,logged_at) VALUES(?,?,?,?,?,?,?,?)')
    .bind(site, date, String(b.item || '').slice(0, 60), safeNum(b.quantity, 0), String(b.unit || '').slice(0, 20),
      String(b.remarks || '').slice(0, 200), normPhone(b.supervisor_phone || '') || null, Date.now()).run();
  return json({ ok: true });
}
async function apiGetSupply(e, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  const r = await e.DB.prepare('SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at').bind(site, date).all();
  return json({ list: r.results });
}

async function supervisorLogin(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);
  const sites = await e.DB.prepare('SELECT name FROM sites WHERE is_active=1 ORDER BY name').all();
  return json({ ok: true, name: sup.name, role: sup.role, phone, sites: sites.results.map((s) => s.name) });
}
async function supervisorSession(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);
  const site = cleanSite(b.site || ''), date = isDate(b.date) ? b.date : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  let s = await e.DB.prepare('SELECT * FROM sessions WHERE site=? AND date=? AND supervisor_phone=?').bind(site, date, phone).first();
  const now = Date.now();
  if (!s) {
    const token = newToken();
    await e.DB.prepare('INSERT INTO sessions(token,site,date,supervisor_phone,created_at,expires_at,revoked,confirmed) VALUES(?,?,?,?,?,?,0,0)')
      .bind(token, site, date, phone, now, now + sesMs(e)).run();
    s = { token, site, date, expires_at: now + sesMs(e) };
  } else if (now > s.expires_at) {
    await e.DB.prepare('UPDATE sessions SET expires_at=?,revoked=0 WHERE token=?').bind(now + sesMs(e), s.token).run();
    s.expires_at = now + sesMs(e);
  }
  return json({ token: s.token, site: s.site, date: s.date, until: kwTime(e, s.expires_at) });
}
async function supervisorDashboard(e, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  const sup = await getSupervisor(e, phone);
  if (!sup) return json({ error: 'not_found' }, 404);
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  const att = await e.DB.prepare("SELECT a.id,a.phone,l.name,l.team,l.confirmed,a.scanned_at,a.status,(SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status!='denied') ot_hours FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.site=? AND a.date=? AND a.status!='denied' ORDER BY a.scanned_at").bind(site, date).all();
  const eq = await e.DB.prepare('SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at').bind(site, date).all();
  const sp = await e.DB.prepare('SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at').bind(site, date).all();
  return json({
    site, date,
    attendance: att.results.map((r) => ({ id: r.id, phone: r.phone, name: r.name, team: r.team, confirmed: r.confirmed, time: kwTime(e, r.scanned_at), ot_hours: r.ot_hours, status: r.status })),
    equipment: eq.results, supply: sp.results
  });
}
async function supervisorMarkOT(e, req) {
  const b = await body(req);
  const phone = normPhone(b.supervisor_phone || '');
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);
  const site = cleanSite(b.site || ''), date = isDate(b.date) ? b.date : kwDate(e);
  const hours = safeNum(b.ot_hours, 0);
  if (!site || hours <= 0) return json({ error: 'bad' }, 400);
  if (await isLocked(e, date, site)) return json({ error: 'month_locked' }, 403);
  if (b.equipment_log_id) {
    await e.DB.prepare("INSERT INTO overtime_log(equipment_log_id,site,date,ot_hours,marked_by,status,remarks,created_at) VALUES(?,?,?,?,?,'pending',?,?)")
      .bind(Number(b.equipment_log_id), site, date, hours, phone, String(b.remarks || '').slice(0, 200), Date.now()).run();
  } else {
    await e.DB.prepare("INSERT INTO overtime_log(phone,site,date,ot_hours,marked_by,status,remarks,created_at) VALUES(?,?,?,?,?,'pending',?,?)")
      .bind(normPhone(b.phone), site, date, hours, phone, String(b.remarks || '').slice(0, 200), Date.now()).run();
  }
  e.ctx?.waitUntil?.(notifyEngineers(e, '⏰💰 OT pending approval\n📍 ' + site + '\n📅 ' + date + '\n➕ ' + hours + 'h\n👷‍♂️ ' + sup.name));
  return json({ ok: true });
}
async function supervisorRemoveScan(e, req) {
  const b = await body(req);
  const phone = normPhone(b.supervisor_phone || '');
  const sup = await getSupervisor(e, phone);
  if (!sup) return json({ error: 'not_found' }, 404);
  const id = Number(b.attendance_id) || 0;
  if (!id) return json({ error: 'invalid_id' }, 400);
  await e.DB.prepare("UPDATE attendance SET status='denied' WHERE id=?").bind(id).run();
  await e.DB.prepare('INSERT INTO scan_removals(attendance_id,supervisor_phone,action,reason,removed_at) VALUES(?,?,?,?,?)')
    .bind(id, phone, 'denied', String(b.reason || '').slice(0, 200), Date.now()).run();
  return json({ ok: true });
}

async function adminLogin(e, req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  await e.DB.prepare('DELETE FROM login_fail WHERE ts<?').bind(Date.now() - 900000).run();
  const f = await e.DB.prepare('SELECT COUNT(*) c FROM login_fail WHERE ip=?').bind(ip).first();
  if (f && f.c >= 5) return json({ error: 'Too many wrong tries. Wait 15 minutes.' }, 429);
  const b = await body(req);
  if (e.ADMIN_PIN && safeEq(String(b.pin || ''), String(e.ADMIN_PIN))) {
    await e.DB.prepare('DELETE FROM login_fail WHERE ip=?').bind(ip).run();
    return json({ ok: true }, 200, { 'Set-Cookie': await adminCookie(e) });
  }
  await e.DB.prepare('INSERT INTO login_fail(ip,ts) VALUES(?,?)').bind(ip, Date.now()).run();
  return json({ error: 'Wrong PIN' }, 401);
}
async function adminSession(e, req) {
  const b = await body(req);
  const site = cleanSite(b.site), supPhone = normPhone(b.supervisor_phone || '');
  const date = isDate(b.date) ? b.date : kwDate(e);
  if (site.length < 2) return json({ error: 'Type the site name' }, 400);
  await e.DB.prepare('INSERT OR IGNORE INTO sites(name,created_at) VALUES(?,?)').bind(site, Date.now()).run();
  let s = await e.DB.prepare('SELECT * FROM sessions WHERE lower(site)=lower(?) AND date=?').bind(site, date).first();
  const now = Date.now();
  if (!s) {
    const token = newToken();
    await e.DB.prepare('INSERT INTO sessions(token,site,date,supervisor_phone,created_at,expires_at,revoked,confirmed) VALUES(?,?,?,?,?,?,0,0)')
      .bind(token, site, date, supPhone || null, now, now + sesMs(e)).run();
    s = { token, site, date, expires_at: now + sesMs(e) };
  } else if (b.reopen || now > s.expires_at) {
    await e.DB.prepare('UPDATE sessions SET expires_at=?,revoked=0 WHERE token=?').bind(now + sesMs(e), s.token).run();
    s.expires_at = now + sesMs(e);
  }
  return json({ token: s.token, site: s.site, date: s.date, until: kwTime(e, s.expires_at) });
}
async function adminSessions(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  const rows = await e.DB.prepare("SELECT s.*,(SELECT COUNT(*) FROM attendance a WHERE a.site=s.site AND a.date=s.date AND a.status!='denied') cnt FROM sessions s WHERE s.date=? ORDER BY s.created_at").bind(date).all();
  const sites = await e.DB.prepare('SELECT name FROM sites ORDER BY name').all();
  return json({
    sites: sites.results.map((r) => r.name),
    list: rows.results.map((s) => ({ token: s.token, site: s.site, date: s.date, count: s.cnt, open: isOpen(s), until: kwTime(e, s.expires_at), supervisor_phone: s.supervisor_phone }))
  });
}
async function adminAttendance(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  const rows = await e.DB.prepare("SELECT a.id,a.phone,a.site,a.scanned_at,a.status,l.name,l.team,l.confirmed,(SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved') ot_hours,(SELECT marked_by FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) sup FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.date=? AND a.status!='denied' ORDER BY a.site,a.scanned_at").bind(date).all();
  return json({
    list: rows.results.map((r) => ({ id: r.id, phone: r.phone, site: r.site, name: r.name, team: r.team, confirmed: r.confirmed, time: kwTime(e, r.scanned_at), ot_hours: r.ot_hours, supervisor_phone: r.sup }))
  });
}
async function adminCasuals(e) {
  const r = await e.DB.prepare("SELECT phone,name,nationality,team,site,date(scanned_at/1000,'unixepoch') date FROM pending_labourers WHERE status='pending' ORDER BY created_at").all();
  return json({ list: r.results.map((x) => ({ ...x, civil_id: '' })) });
}
async function adminConfirmCasual(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone), name = cleanName(b.name);
  if (name.length < 2) return json({ error: 'name' }, 400);
  const pend = await e.DB.prepare("SELECT * FROM pending_labourers WHERE phone=? AND status='pending' ORDER BY created_at DESC LIMIT 1").bind(phone).first();
  const nat = pend?.nationality || String(b.nationality || '').slice(0, 40) || null;
  await e.DB.prepare('INSERT INTO labourers(phone,name,civil_id,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,?,1,1,1,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,civil_id=excluded.civil_id,team=excluded.team,nationality=excluded.nationality,is_active=1,confirmed=1')
    .bind(phone, name, String(b.civil_id || '').replace(/\D/g, '') || null, normTeam(b.team), nat, Date.now()).run();
  await e.DB.prepare("UPDATE pending_labourers SET status='approved',approved_by='admin',approved_at=? WHERE phone=? AND status='pending'").bind(Date.now(), phone).run();
  const lab = await getLabourer(e, phone);
  e.ctx?.waitUntil?.(notifyLabourer(e, lab, 'welcome', { name, site: pend?.site || '-' }));
  e.ctx?.waitUntil?.(notifyEngineers(e, '✅👤 Worker approved\n' + name + '\n📱 ' + phone));
  return json({ ok: true });
}
async function adminRejectCasual(e, req) {
  const phone = normPhone((await body(req)).phone);
  await e.DB.prepare("UPDATE pending_labourers SET status='denied',approved_by='admin',approved_at=? WHERE phone=? AND status='pending'").bind(Date.now(), phone).run();
  await e.DB.prepare('UPDATE labourers SET is_active=0 WHERE phone=? AND confirmed=0').bind(phone).run();
  await e.DB.prepare("UPDATE attendance SET status='denied' WHERE phone=?").bind(phone).run();
  return json({ ok: true });
}
async function adminImport(e, req) {
  const b = await body(req);
  const lines = String(b.text || '').split(/\r?\n/);
  const stmts = []; let skipped = 0;
  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.includes('\t') ? line.split('\t') : line.split(',');
    const phone = normPhone(cols[0]), name = cleanName(cols[1]);
    if (!validPhone(phone) || name.length < 2) { skipped++; continue; }
    stmts.push(e.DB.prepare('INSERT INTO labourers(phone,name,civil_id,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,?,0,1,1,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,civil_id=excluded.civil_id,team=excluded.team,nationality=excluded.nationality,is_active=1,confirmed=1')
      .bind(phone, name, String(cols[2] || '').replace(/\D/g, '') || null, normTeam(cols[3]), String(cols[4] || '').trim().slice(0, 40) || null, Date.now()));
  }
  if (!stmts.length) return json({ error: 'No valid lines found.' });
  for (let i = 0; i < stmts.length; i += 50) await e.DB.batch(stmts.slice(i, i + 50));
  return json({ imported: stmts.length, skipped });
}
async function adminSupervisorUpsert(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || ''), name = cleanName(b.name || '');
  const role = ['supervisor', 'engineer', 'driver', 'admin'].includes(b.role) ? b.role : 'supervisor';
  if (!validPhone(phone) || name.length < 2) return json({ error: 'bad' }, 400);
  const lang = ['en', 'ar', 'hi', 'ur'].includes(b.preferred_lang) ? b.preferred_lang : 'en';
  await e.DB.prepare('INSERT INTO supervisors(phone,name,role,is_active,telegram_chat_id,preferred_lang,created_at) VALUES(?,?,?,1,?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,role=excluded.role,is_active=1,telegram_chat_id=excluded.telegram_chat_id,preferred_lang=excluded.preferred_lang')
    .bind(phone, name, role, b.telegram_chat_id || null, lang, Date.now()).run();
  return json({ ok: true });
}
async function adminOT(e, url) {
  const status = url.searchParams.get('status') || 'pending';
  const r = await e.DB.prepare('SELECT o.*,l.name labourer_name FROM overtime_log o LEFT JOIN labourers l ON l.phone=o.phone WHERE o.status=? ORDER BY o.created_at DESC').bind(status).all();
  return json({ list: r.results });
}
async function adminOTDecide(e, req) {
  const b = await body(req);
  const id = Number(b.id) || 0;
  const ot = await e.DB.prepare('SELECT * FROM overtime_log WHERE id=?').bind(id).first();
  if (!ot) return json({ error: 'not_found' }, 404);
  if (await isLocked(e, ot.date, ot.site)) return json({ error: 'month_locked' }, 403);
  await e.DB.prepare('UPDATE overtime_log SET status=?,approved_by=?,approved_at=? WHERE id=?')
    .bind(b.approve ? 'approved' : 'denied', 'admin', Date.now(), id).run();
  if (b.approve && ot.phone) {
    const lab = await getLabourer(e, ot.phone);
    e.ctx?.waitUntil?.(notifyLabourer(e, lab, 'ot_approved', { site: ot.site, date: ot.date, hours: ot.ot_hours }));
  }
  return json({ ok: true });
}
async function adminLock(e, req) {
  const b = await body(req);
  const now = new Date();
  await e.DB.prepare('INSERT OR IGNORE INTO payroll_periods(year,month,site,locked_by,locked_at,notes) VALUES(?,?,?,?,?,?)')
    .bind(Number(b.year) || now.getFullYear(), Number(b.month) || now.getMonth() + 1, cleanSite(b.site || '') || null, 'admin', Date.now(), String(b.notes || '').slice(0, 200)).run();
  return json({ ok: true });
}
async function sendAbsentList(e, token) {
  const s = token ? await getSession(e, token) : null;
  const date = s ? s.date : kwDate(e);
  const labs = await e.DB.prepare('SELECT * FROM labourers WHERE is_active=1 AND confirmed=1').all();
  const present = await e.DB.prepare("SELECT DISTINCT phone FROM attendance WHERE date=? AND status='approved'").bind(date).all();
  const set = new Set(present.results.map((r) => r.phone));
  const absent = labs.results.filter((l) => !set.has(l.phone));
  for (const l of absent) await notifyLabourer(e, l, 'absent', { site: s?.site || '-', date });
  await notifyEngineers(e, '⚠️ Absent ' + date + '\nCount: ' + absent.length + '/' + labs.results.length + '\n' + absent.map((a) => '• ' + a.name).join('\n'));
}

async function adminRoute(e, req, url) {
  const p = url.pathname;
  if (p === '/api/admin/login') return adminLogin(e, req);
  if (!(await isAdmin(req, e))) return json({ error: 'auth' }, 401);
  if (p === '/api/admin/ping') return json({ ok: true });
  if (p === '/api/admin/logout') return json({ ok: true }, 200, { 'Set-Cookie': 'rc_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict' });
  if (p === '/api/admin/session') return adminSession(e, req);
  if (p === '/api/admin/sessions') return adminSessions(e, url);
  if (p === '/api/admin/attendance') return adminAttendance(e, url);
  if (p === '/api/admin/attendance/delete') {
    const b = await body(req);
    const id = Number(b.id) || 0;
    const a = await e.DB.prepare('SELECT * FROM attendance WHERE id=?').bind(id).first();
    if (a && await isLocked(e, a.date, a.site)) return json({ error: 'month_locked' }, 403);
    await e.DB.prepare("UPDATE attendance SET status='denied' WHERE id=?").bind(id).run();
    await e.DB.prepare('INSERT INTO scan_removals(attendance_id,supervisor_phone,action,reason,removed_at) VALUES(?,?,?,?,?)')
      .bind(id, 'admin', 'denied', 'admin removal', Date.now()).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/casuals') return adminCasuals(e);
  if (p === '/api/admin/casual/confirm') return adminConfirmCasual(e, req);
  if (p === '/api/admin/casual/reject') return adminRejectCasual(e, req);
  if (p === '/api/admin/labourers') {
    const r = await e.DB.prepare('SELECT phone,name,civil_id,team,nationality,lang,telegram_chat_id,is_casual,is_active,confirmed FROM labourers ORDER BY name').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/labourer') {
    const b = await body(req);
    await e.DB.prepare('UPDATE labourers SET is_active=? WHERE phone=?').bind(b.is_active ? 1 : 0, normPhone(b.phone)).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/labourers/import') return adminImport(e, req);
  if (p === '/api/admin/exporturl') return json({ url: url.origin + '/api/export?key=' + e.EXPORT_KEY });
  if (p === '/api/admin/driver/exporturl') return json({ url: url.origin + '/api/driver/export?key=' + e.EXPORT_KEY });
  if (p === '/api/admin/supervisors') {
    const r = await e.DB.prepare('SELECT phone,name,role,is_active,telegram_chat_id,preferred_lang FROM supervisors ORDER BY name').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/supervisor/upsert') return adminSupervisorUpsert(e, req);
  if (p === '/api/admin/supervisor/toggle') {
    const b = await body(req);
    await e.DB.prepare('UPDATE supervisors SET is_active=? WHERE phone=?').bind(b.is_active ? 1 : 0, normPhone(b.phone || '')).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/vehicles') {
    const r = await e.DB.prepare('SELECT id,name,plate,type,is_active FROM vehicles ORDER BY name').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/vehicle/upsert') {
    const b = await body(req);
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) return json({ error: 'name_required' }, 400);
    if (b.id) await e.DB.prepare('UPDATE vehicles SET name=?,plate=?,type=?,is_active=? WHERE id=?')
      .bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), b.is_active ? 1 : 0, Number(b.id)).run();
    else await e.DB.prepare('INSERT INTO vehicles(name,plate,type,is_active,created_at) VALUES(?,?,?,1,?)')
      .bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), Date.now()).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/sites') {
    const r = await e.DB.prepare('SELECT id,name,location,is_active FROM sites ORDER BY name').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/site/upsert') {
    const b = await body(req);
    const name = cleanSite(b.name || '');
    if (name.length < 2) return json({ error: 'name_required' }, 400);
    await e.DB.prepare('INSERT INTO sites(name,location,is_active,created_at) VALUES(?,?,1,?) ON CONFLICT(name) DO UPDATE SET location=excluded.location,is_active=1')
      .bind(name, String(b.location || '').slice(0, 80), Date.now()).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/site/toggle') {
    const b = await body(req);
    await e.DB.prepare('UPDATE sites SET is_active=? WHERE id=?').bind(b.is_active ? 1 : 0, Number(b.id) || 0).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/trips') {
    const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
    const r = await e.DB.prepare('SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.date=? ORDER BY d.driver_name,d.punch_in').bind(date).all();
    return json({ list: r.results.map((t) => ({ ...tripShape(e, t), driver: t.driver_name, phone: t.driver_phone, break_h: Math.round((t.pause_ms / 3600000) * 100) / 100 })) });
  }
  if (p === '/api/admin/ot') return adminOT(e, url);
  if (p === '/api/admin/ot/decide') return adminOTDecide(e, req);
  if (p === '/api/admin/lock') return adminLock(e, req);
  if (p === '/api/admin/locks') {
    const r = await e.DB.prepare('SELECT * FROM payroll_periods ORDER BY year DESC,month DESC').all();
    return json({ list: r.results });
  }
  if (p === '/api/admin/unlock') {
    const b = await body(req);
    await e.DB.prepare('DELETE FROM payroll_periods WHERE id=?').bind(Number(b.id) || 0).run();
    return json({ ok: true });
  }
  if (p === '/api/admin/absent') { await sendAbsentList(e, (await body(req)).token); return json({ ok: true }); }
  if (p === '/api/admin/settings') {
    const b = await body(req);
    for (const [k, v] of Object.entries(b)) await setSetting(e, k, v);
    return json({ ok: true });
  }
  return json({ error: 'not found' }, 404);
}

export default {
  async fetch(req, e, ctx) {
    e.ctx = ctx;
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === '/' || p === '/admin') return html(adminPage());
      if (p === '/scan') return html(scanPage());
      if (p.startsWith('/q/') || p === '/q' || p === '/engineer') return html(supervisorPage());
      if (p === '/driver') return html(driverPage());
      if (p === '/api/info') return apiInfo(e, url);
      if (p === '/api/live') return apiLive(e, url);
      if (p === '/api/export') return apiExport(e, url);
      if (req.method === 'POST' && p === '/api/scan') return apiScan(e, req);
      if (req.method === 'POST' && p === '/api/register') return apiRegister(e, req);
      if (req.method === 'POST' && p === '/api/telegram/webhook') return telegramWebhook(e, req);
      if (req.method === 'POST' && p === '/api/supervisor/login') return supervisorLogin(e, req);
      if (req.method === 'POST' && p === '/api/supervisor/session') return supervisorSession(e, req);
      if (p === '/api/supervisor/dashboard') return supervisorDashboard(e, url);
      if (req.method === 'POST' && p === '/api/supervisor/ot') return supervisorMarkOT(e, req);
      if (req.method === 'POST' && p === '/api/supervisor/remove') return supervisorRemoveScan(e, req);
      if (req.method === 'POST' && p === '/api/equipment') return apiLogEquipment(e, req);
      if (p === '/api/equipment') return apiGetEquipment(e, url);
      if (req.method === 'POST' && p === '/api/supply') return apiLogSupply(e, req);
      if (p === '/api/supply') return apiGetSupply(e, url);
      if (p === '/api/driver/login') return driverLogin(e, url);
      if (req.method === 'POST' && p === '/api/driver/punch') return driverPunch(e, req);
      if (p === '/api/driver/trips') return driverTrips(e, url);
      if (p === '/api/driver/vehicles') {
        const r = await e.DB.prepare('SELECT id,name,plate,type FROM vehicles WHERE is_active=1 ORDER BY name').all();
        return json({ list: r.results });
      }
      if (p === '/api/driver/sites') {
        const r = await e.DB.prepare('SELECT name FROM sites WHERE is_active=1 ORDER BY name').all();
        return json({ list: r.results.map((x) => x.name) });
      }
      if (p === '/api/driver/export') return driverExport(e, url);
      if (p.startsWith('/api/admin/')) return adminRoute(e, req, url);
      return new Response('Not found', { status: 404 });
    } catch (err) {
      console.error(err);
      return json({ status: 'error', error: 'server' }, 500);
    }
  },
  async scheduled(event, e, ctx) { ctx.waitUntil(sendAbsentList(e, null)); },
};
