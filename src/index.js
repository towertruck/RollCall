import { pickLang, buildNotice, LANGS } from './i18n.js';
import { scanPage, supervisorPage, adminPage } from './pages.js';
import { driverPage } from './driverPage.js';
import { pickLang, buildNotice } from './i18n.js';

const enc = new TextEncoder();
const SEC = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'X-Frame-Options': 'DENY'
};

const json = (o, s = 200, x = {}) =>
  new Response(JSON.stringify(o), {
    status: s,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SEC,
      ...x
    }
  });

const html = (b) =>
  new Response(b, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      ...SEC
    }
  });

const tzOff = (e) => Number(e.TZ_OFFSET_HOURS || 3) * 3600000;
const kwDate = (e, ms = Date.now()) => new Date(ms + tzOff(e)).toISOString().slice(0, 10);
const kwTime = (e, ms) => new Date(ms + tzOff(e)).toISOString().slice(11, 16);
const sesMs = (e) => Number(e.SESSION_HOURS || 8) * 3600000;
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));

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
const safeNum = (v, d = 0) => {
  const n = Number(v);
  return isFinite(n) ? n : d;
};

function newToken() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  const b = crypto.getRandomValues(new Uint8Array(16));
  return Array.from(b, (x) => abc[x % abc.length]).join('');
}

const hex = (buf) =>
  Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');

async function hmac(key, msg) {
  const k = await crypto.subtle.importKey(
    'raw',
    enc.encode(key),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return hex(await crypto.subtle.sign('HMAC', k, enc.encode(msg)));
}

function safeEq(a, b) {
  a = String(a);
  b = String(b);
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const secretKey = (e) => `${e.ADMIN_PIN}|${e.EXPORT_KEY}`;

async function adminCookie(e) {
  const exp = Date.now() + 12 * 3600000;
  const sig = await hmac(secretKey(e), 'admin.' + exp);
  return `rc_admin=${exp}.${sig}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`;
}

async function isAdmin(req, e) {
  const m = /(?:^|;\s*)rc_admin=(\d+)\.([0-9a-f]+)/.exec(req.headers.get('Cookie') || '');
  if (!m || Number(m[1]) < Date.now()) return false;
  return safeEq(await hmac(secretKey(e), 'admin.' + m[1]), m[2]);
}

async function body(req) {
  try {
    return await req.json();
  } catch {
    return {};
  }
}

const getSession = (e, t) =>
  e.DB.prepare('SELECT * FROM sessions WHERE token=?').bind(String(t || '')).first();

const isOpen = (s) => s && !s.revoked && Date.now() <= s.expires_at;

const getSupervisor = (e, p) =>
  e.DB.prepare('SELECT * FROM supervisors WHERE phone=? AND is_active=1').bind(p).first();

const getLabourer = (e, p) =>
  e.DB.prepare('SELECT * FROM labourers WHERE phone=? AND is_active=1').bind(p).first();

async function getSetting(e, k) {
  const r = await e.DB.prepare('SELECT value FROM settings WHERE key=?').bind(k).first();
  return r ? r.value : null;
}

async function setSetting(e, k, v) {
  await e.DB.prepare(
    'INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value'
  ).bind(k, String(v)).run();
}

async function tgSend(e, chatId, text, extra = {}) {
  if (!e.TELEGRAM_BOT_TOKEN || !chatId || !text) return;
  try {
    await fetch(`https://api.telegram.org/bot${e.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text, ...extra })
    });
  } catch {}
}

async function notifyEngineers(e, text) {
  const r = await e.DB.prepare(
    "SELECT telegram_chat_id FROM supervisors WHERE role IN ('engineer','admin') AND is_active=1 AND telegram_chat_id IS NOT NULL"
  ).all();
  await Promise.all(r.results.map((x) => tgSend(e, x.telegram_chat_id, text)));
}

async function notifyLabourer(e, lab, type, vars) {
  if (!lab.telegram_chat_id) return;
  await tgSend(e, lab.telegram_chat_id, buildNotice(type, pickLang(lab), vars));
}

async function markAttendance(e, s, phone, lab) {
  const now = Date.now();

  const r = await e.DB.prepare(
    'INSERT OR IGNORE INTO attendance(phone,site,date,scanned_at,token,status,supervisor_phone) VALUES(?,?,?,?,?,?,?)'
  ).bind(phone, s.site, s.date, now, s.token, 'approved', s.supervisor_phone || null).run();

  if (r.meta.changes === 0) {
    const old = await e.DB.prepare(
      "SELECT site,scanned_at,token,supervisor_phone FROM attendance WHERE phone=? AND date=? AND status!='denied' ORDER BY scanned_at LIMIT 1"
    ).bind(phone, s.date).first();

    let supPhone = old?.supervisor_phone || s.supervisor_phone || null;
    if (old?.token) {
      const os = await getSession(e, old.token);
      if (os?.supervisor_phone) supPhone = os.supervisor_phone;
    }
    const sup = supPhone ? await getSupervisor(e, supPhone) : null;

    return {
      status: old && old.site !== s.site ? 'other_site' : 'already',
      name: lab.name,
      time: kwTime(e, old?.scanned_at ?? now),
      site: old?.site || s.site,
      date: s.date,
      supervisor: sup?.name || null,
      phone
    };
  }

  return {
    status: 'ok', name: lab.name, time: kwTime(e, now),
    site: s.site, date: s.date, pending: lab.confirmed ? 0 : 1, phone
  };

  return {
    status: 'ok',
    name: lab.name,
    time: kwTime(e, now),
    site: s.site,
    date: s.date,
    pending: lab.confirmed ? 0 : 1,
    phone
  };
}

async function sendScanNotice(e, s, lab, result) {
  const sup = s.supervisor_phone ? await getSupervisor(e, s.supervisor_phone) : null;
  const vars = { site: result.site || s.site, time: result.time, date: s.date, name: lab.name, sup: sup?.name || '—' };
  await notifyLabourer(e, lab, result.status === 'other_site' ? 'other_site' : 'present', vars);
  const icon = result.status === 'other_site' ? '⛔' : result.status === 'already' ? '🔁' : '✅';
  const tried = result.status === 'other_site' ? `\n🚫 Tried: ${s.site}` : '';
  await notifyEngineers(e, `${icon} ${lab.name}\n📍 ${result.site || s.site}\n🕐 ${result.time}\n📅 ${s.date}${tried}`);
}

const SHARE_BTN = { en: '📱 Share my number', ar: '📱 مشاركة رقمي', hi: '📱 मेरा नंबर शेयर करें', ur: '📱 میرا نمبر شیئر کریں' };

async function apiTelegramWebhook(e, req) {
  if (!e.TG_WEBHOOK_SECRET || req.headers.get('X-Telegram-Bot-Api-Secret-Token') !== e.TG_WEBHOOK_SECRET)
    return new Response('Forbidden', { status: 403 });

  const u = await body(req);
  const m = u.message;
  if (!m || !m.from) return json({ ok: true });

  const chatId = String(m.chat.id);
  const lang = LANGS.includes(m.from.language_code) ? m.from.language_code : 'en';

  if (m.contact) {
    if (m.contact.user_id && m.contact.user_id !== m.from.id) {
      await tgSend(e, chatId, '⚠️ Please share YOUR OWN number using the button.');
      return json({ ok: true });
    }
    const phone = normPhone(m.contact.phone_number);

    const lab = await e.DB.prepare('SELECT * FROM labourers WHERE phone=? AND is_active=1').bind(phone).first();
    if (lab) {
      await e.DB.prepare('UPDATE labourers SET telegram_chat_id=NULL WHERE telegram_chat_id=? AND phone!=?').bind(chatId, phone).run();
      await e.DB.prepare('UPDATE labourers SET telegram_chat_id=? WHERE phone=?').bind(chatId, phone).run();
      await tgSend(e, chatId, buildNotice('linked', pickLang(lab), { name: lab.name }), { reply_markup: { remove_keyboard: true } });
      return json({ ok: true });
    }

    const sup = await e.DB.prepare('SELECT * FROM supervisors WHERE phone=? AND is_active=1').bind(phone).first();
    if (sup) {
      await e.DB.prepare('UPDATE supervisors SET telegram_chat_id=NULL WHERE telegram_chat_id=? AND phone!=?').bind(chatId, phone).run();
      await e.DB.prepare('UPDATE supervisors SET telegram_chat_id=? WHERE phone=?').bind(chatId, phone).run();
      await tgSend(e, chatId, buildNotice('sup_linked', pickLang(sup), { name: sup.name }), { reply_markup: { remove_keyboard: true } });
      return json({ ok: true });
    }

    await tgSend(e, chatId, buildNotice('not_registered', lang, {}));
    return json({ ok: true });
  }

  await tgSend(e, chatId, buildNotice('link_prompt', lang, {}), {
    reply_markup: {
      keyboard: [[{ text: SHARE_BTN[lang], request_contact: true }]],
      one_time_keyboard: true,
      resize_keyboard: true
    }
  });
  return json({ ok: true });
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
  e.ctx?.waitUntil?.(sendScanNotice(e, s, lab, result));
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

  let lab = await e.DB.prepare('SELECT * FROM labourers WHERE phone=?').bind(phone).first();

  if (!lab) {
    const nationality = String(b.nationality || '').slice(0, 40) || null;

    await e.DB.prepare(
      'INSERT INTO labourers(phone,name,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,1,1,0,?)'
    ).bind(phone, name, normTeam(b.team), nationality, Date.now()).run();

    await e.DB.prepare(
      'INSERT INTO pending_labourers(phone,name,nationality,team,site,supervisor_phone,token,scanned_at,status,created_at) VALUES(?,?,?,?,?,?,?,?,?,?)'
    ).bind(phone, name, nationality, normTeam(b.team), s.site, s.supervisor_phone || null, s.token, Date.now(), 'pending', Date.now()).run();

    lab = { phone, name, confirmed: 0 };
    e.ctx?.waitUntil?.(notifyEngineers(e, `🆕👤 New worker awaiting approval\n${name}\n📱 ${phone}\n📍 ${s.site}`));
  } else if (!lab.is_active) {
    return json({ status: 'unknown', phone });
  }

  const result = await markAttendance(e, s, phone, lab);
  e.ctx?.waitUntil?.(sendScanNotice(e, s, lab, result));
  return json(result);
}

async function apiLive(e, url) {
  const s = await getSession(e, url.searchParams.get('t'));
  if (!s) return json({ status: 'invalid' });

  const rows = await e.DB.prepare(
    "SELECT l.name,l.confirmed,a.scanned_at FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.site=? AND a.date=? AND a.status!='denied' ORDER BY a.scanned_at DESC LIMIT 400"
  ).bind(s.site, s.date).all();

  return json({
    status: 'ok',
    site: s.site,
    date: s.date,
    open: isOpen(s),
    until: kwTime(e, s.expires_at),
    list: rows.results.map((r) => ({
      name: r.name,
      time: kwTime(e, r.scanned_at),
      pending: r.confirmed ? 0 : 1
    }))
  });
}

function csvCell(v) {
  v = String(v ?? '');
  return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}

async function apiExport(e, url) {
  const key = url.searchParams.get('key') || '';
  if (!e.EXPORT_KEY || !safeEq(key, e.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });

  const to = isDate(url.searchParams.get('to')) ? url.searchParams.get('to') : kwDate(e);
  const from = isDate(url.searchParams.get('from')) ? url.searchParams.get('from') : kwDate(e, Date.now() - 45 * 86400000);

  const rows = await e.DB.prepare(
    `SELECT a.phone,a.site,a.date,a.scanned_at,l.name,l.civil_id,l.team,
      (SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved') ot_hours,
      (SELECT approved_at FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) ot_scanned_at,
      (SELECT marked_by FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) supervisor_phone
    FROM attendance a JOIN labourers l ON l.phone=a.phone
    WHERE l.confirmed=1 AND a.status='approved' AND a.date>=? AND a.date<=?
    ORDER BY a.date,a.site,a.scanned_at`
  ).bind(from, to).all();

  const lines = ['phone,site,ymd,time,name,civil_id,team,ot_hours,ot_scanned_at,supervisor_phone'];
  for (const r of rows.results) {
    lines.push([
      r.phone,
      r.site,
      r.date.replace(/-/g, ''),
      kwTime(e, r.scanned_at),
      r.name,
      r.civil_id || '',
      r.team,
      r.ot_hours ?? '',
      r.ot_scanned_at ? kwTime(e, r.ot_scanned_at) : '',
      r.supervisor_phone || ''
    ].map(csvCell).join(','));
  }

  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC }
  });
}

async function driverLogin(e, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await e.DB.prepare(
    "SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1"
  ).bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);

  const trips = await e.DB.prepare(
    'SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.driver_phone=? AND d.date=? ORDER BY d.punch_in'
  ).bind(phone, kwDate(e)).all();

  return json({
    ok: true,
    name: sup.name,
    phone,
    trips: trips.results.map((t) => ({
      id: t.id,
      site: t.site,
      vehicle: t.vehicle_name ?? t.vehicle_id,
      notes: t.notes,
      punch_in: t.punch_in ? kwTime(e, t.punch_in) : null,
      punch_out: t.punch_out ? kwTime(e, t.punch_out) : null,
      hours: t.net_hours,
      ot_hours: t.ot_hours,
      paused: !!t.pause_start
    }))
  });
}

async function driverPunch(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await e.DB.prepare(
    "SELECT * FROM supervisors WHERE phone=? AND role='driver' AND is_active=1"
  ).bind(phone).first();
  if (!sup) return json({ error: 'not_found' }, 404);

  const now = Date.now();
  const date = kwDate(e);
  const action = String(b.action || 'in');

  const open = await e.DB.prepare(
    'SELECT * FROM driver_trips WHERE driver_phone=? AND date=? AND punch_out IS NULL ORDER BY punch_in DESC LIMIT 1'
  ).bind(phone, date).first();

  if (action === 'in') {
    const vehicleId = safeNum(b.vehicle_id, 0);
    const site = cleanSite(b.site || '');
    if (!vehicleId) return json({ error: 'vehicle_required' }, 400);
    if (!site) return json({ error: 'site_required' }, 400);
    if (open) return json({ error: 'trip_already_open' }, 400);

    const n = await e.DB.prepare(
      'SELECT COUNT(*) c FROM driver_trips WHERE driver_phone=? AND date=?'
    ).bind(phone, date).first();

    const r = await e.DB.prepare(
      'INSERT INTO driver_trips(driver_phone,driver_name,site,date,vehicle_id,trip_number,punch_in,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?)'
    ).bind(phone, sup.name, site, date, vehicleId, (n?.c || 0) + 1, now, String(b.notes || '').slice(0, 100), now).run();

    return json({ ok: true, trip_id: r.meta.last_row_id, action: 'in', time: kwTime(e, now) });
  }

  if (!open) return json({ error: 'no_open_trip' }, 400);

  if (action === 'pause') {
    if (open.pause_start) return json({ error: 'already_paused' }, 400);
    await e.DB.prepare('UPDATE driver_trips SET pause_start=? WHERE id=?').bind(now, open.id).run();
    return json({ ok: true, action: 'pause', time: kwTime(e, now) });
  }

  if (action === 'resume') {
    if (!open.pause_start) return json({ error: 'not_paused' }, 400);
    await e.DB.prepare(
      'UPDATE driver_trips SET pause_ms=pause_ms+?, pause_start=NULL WHERE id=?'
    ).bind(now - open.pause_start, open.id).run();
    return json({ ok: true, action: 'resume', time: kwTime(e, now) });
  }

  if (action === 'change') {
    const vehicleId = safeNum(b.vehicle_id, 0);
    if (!vehicleId) return json({ error: 'vehicle_required' }, 400);

    const pauseMs = open.pause_ms + (open.pause_start ? now - open.pause_start : 0);
    const net = Math.max(0, (now - open.punch_in - pauseMs) / 3600000);

    await e.DB.prepare(
      'UPDATE driver_trips SET punch_out=?,pause_ms=?,pause_start=NULL,net_hours=? WHERE id=?'
    ).bind(now, pauseMs, Math.round(net * 100) / 100, open.id).run();

    const n = await e.DB.prepare(
      'SELECT COUNT(*) c FROM driver_trips WHERE driver_phone=? AND date=?'
    ).bind(phone, date).first();

    const r = await e.DB.prepare(
      'INSERT INTO driver_trips(driver_phone,driver_name,site,date,vehicle_id,trip_number,punch_in,notes,created_at) VALUES(?,?,?,?,?,?,?,?,?)'
    ).bind(phone, sup.name, cleanSite(b.site || open.site), date, vehicleId, (n?.c || 0) + 1, now, String(b.notes || open.notes || '').slice(0, 100), now).run();

    return json({ ok: true, action: 'change', trip_id: r.meta.last_row_id, time: kwTime(e, now) });
  }

  const pauseMs = open.pause_ms + (open.pause_start ? now - open.pause_start : 0);
  const duty = Number(await getSetting(e, 'driver_duty_hours') || 12);
  const net = Math.max(0, (now - open.punch_in - pauseMs) / 3600000);
  const ot = Math.max(0, Math.round((net - duty) * 100) / 100);

  await e.DB.prepare(
    'UPDATE driver_trips SET punch_out=?,pause_ms=?,pause_start=NULL,net_hours=?,ot_hours=? WHERE id=?'
  ).bind(now, pauseMs, Math.round(net * 100) / 100, ot, open.id).run();

  return json({
    ok: true,
    trip_id: open.id,
    action: 'out',
    time: kwTime(e, now),
    total_hours: Math.round(net * 100) / 100,
    ot_hours: ot
  });
}

async function driverTrips(e, url) {
  const phone = normPhone(url.searchParams.get('phone') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);

  const rows = await e.DB.prepare(
    'SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.driver_phone=? AND d.date=? ORDER BY d.punch_in'
  ).bind(phone, date).all();

  return json({
    list: rows.results.map((t) => ({
      id: t.id,
      site: t.site,
      vehicle: t.vehicle_name ?? t.vehicle_id,
      notes: t.notes,
      punch_in: t.punch_in ? kwTime(e, t.punch_in) : null,
      punch_out: t.punch_out ? kwTime(e, t.punch_out) : null,
      hours: t.net_hours,
      ot_hours: t.ot_hours,
      paused: !!t.pause_start
    }))
  });
}

async function driverExport(e, url) {
  const key = url.searchParams.get('key') || '';
  if (!e.EXPORT_KEY || !safeEq(key, e.EXPORT_KEY)) return new Response('Forbidden', { status: 403 });

  const to = isDate(url.searchParams.get('to')) ? url.searchParams.get('to') : kwDate(e);
  const from = isDate(url.searchParams.get('from')) ? url.searchParams.get('from') : kwDate(e, Date.now() - 45 * 86400000);

  const rows = await e.DB.prepare(
    'SELECT d.driver_phone,d.driver_name,d.site,d.date,v.name vehicle,d.notes,d.punch_in,d.punch_out,d.net_hours,d.ot_hours FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.date>=? AND d.date<=? ORDER BY d.date,d.driver_name,d.punch_in'
  ).bind(from, to).all();

  const lines = ['phone,name,site,date,vehicle,notes,punch_in,punch_out,hours_worked,ot_hours'];
  for (const r of rows.results) {
    lines.push([
      r.driver_phone,
      r.driver_name,
      r.site,
      r.date.replace(/-/g, ''),
      r.vehicle || '',
      r.notes || '',
      r.punch_in ? kwTime(e, r.punch_in) : '',
      r.punch_out ? kwTime(e, r.punch_out) : '',
      r.net_hours ?? '',
      r.ot_hours ?? ''
    ].map(csvCell).join(','));
  }

  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Cache-Control': 'no-store', ...SEC }
  });
}

async function requireFieldStaff(e, phone) {
  if (!phone) return null;
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return null;
  return sup;
}

async function apiLogEquipment(e, req) {
  const b = await body(req);
  const site = cleanSite(b.site || '');
  const date = isDate(b.date) ? b.date : kwDate(e);
  const supPhone = normPhone(b.supervisor_phone || '');

  if (!site) return json({ error: 'site_required' }, 400);
  if (supPhone && !(await requireFieldStaff(e, supPhone))) return json({ error: 'not_found' }, 404);

  const r = await e.DB.prepare(
    'INSERT INTO equipment_log(site,date,equipment_type,vendor,count,status,idle_reason,operator_name,remarks,supervisor_phone,logged_at) VALUES(?,?,?,?,?,?,?,?,?,?,?)'
  ).bind(
    site,
    date,
    String(b.equipment_type || '').slice(0, 50),
    String(b.vendor || '').slice(0, 50),
    safeNum(b.count, 1),
    String(b.status || 'present').slice(0, 20),
    String(b.idle_reason || '').slice(0, 100),
    String(b.operator_name || '').slice(0, 60),
    String(b.remarks || '').slice(0, 200),
    supPhone || null,
    Date.now()
  ).run();

  if (safeNum(b.ot_hours, 0) > 0) {
    await e.DB.prepare(
      "INSERT INTO overtime_log(equipment_log_id,site,date,ot_hours,marked_by,status,created_at) VALUES(?,?,?,?,?,'pending',?)"
    ).bind(r.meta.last_row_id, site, date, safeNum(b.ot_hours), supPhone || 'admin', Date.now()).run();
  }

  return json({ ok: true });
}

async function apiGetEquipment(e, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  const r = await e.DB.prepare(
    'SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(site, date).all();
  return json({ list: r.results });
}

async function apiLogSupply(e, req) {
  const b = await body(req);
  const site = cleanSite(b.site || '');
  const date = isDate(b.date) ? b.date : kwDate(e);
  const supPhone = normPhone(b.supervisor_phone || '');

  if (!site) return json({ error: 'site_required' }, 400);
  if (supPhone && !(await requireFieldStaff(e, supPhone))) return json({ error: 'not_found' }, 404);

  await e.DB.prepare(
    'INSERT INTO supply_log(site,date,item,quantity,unit,remarks,supervisor_phone,logged_at) VALUES(?,?,?,?,?,?,?,?)'
  ).bind(
    site,
    date,
    String(b.item || '').slice(0, 60),
    safeNum(b.quantity, 0),
    String(b.unit || '').slice(0, 20),
    String(b.remarks || '').slice(0, 200),
    supPhone || null,
    Date.now()
  ).run();

  return json({ ok: true });
}

async function apiGetSupply(e, url) {
  const site = cleanSite(url.searchParams.get('site') || '');
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);
  const r = await e.DB.prepare(
    'SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(site, date).all();
  return json({ list: r.results });
}

async function supervisorLogin(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  if (!validPhone(phone)) return json({ error: 'bad_phone' }, 400);

  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);

  const sites = await e.DB.prepare(
    'SELECT name FROM sites WHERE is_active=1 ORDER BY name'
  ).all();

  return json({
    ok: true,
    name: sup.name,
    role: sup.role,
    phone,
    sites: sites.results.map((s) => s.name)
  });
}

async function supervisorSession(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);

  const site = cleanSite(b.site || '');
  const date = isDate(b.date) ? b.date : kwDate(e);
  if (!site) return json({ error: 'site_required' }, 400);

  let s = await e.DB.prepare(
    'SELECT * FROM sessions WHERE site=? AND date=? AND supervisor_phone=?'
  ).bind(site, date, phone).first();

  const now = Date.now();

  if (!s) {
    const token = newToken();
    await e.DB.prepare(
      'INSERT INTO sessions(token,site,date,supervisor_phone,created_at,expires_at,revoked,confirmed) VALUES(?,?,?,?,?,?,0,0)'
    ).bind(token, site, date, phone, now, now + sesMs(e)).run();
    s = { token, site, date, expires_at: now + sesMs(e) };
  } else if (now > s.expires_at) {
    await e.DB.prepare(
      'UPDATE sessions SET expires_at=?,revoked=0 WHERE token=?'
    ).bind(now + sesMs(e), s.token).run();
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

  const att = await e.DB.prepare(
    "SELECT a.id,a.phone,l.name,l.team,l.confirmed,a.scanned_at,a.status,(SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status!='denied') ot_hours FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.site=? AND a.date=? AND a.status!='denied' ORDER BY a.scanned_at"
  ).bind(site, date).all();

  const presence = await e.DB.prepare(
    "SELECT COUNT(*) c, MIN(a.scanned_at) first_scan FROM attendance a JOIN sessions s ON s.token=a.token WHERE s.supervisor_phone=? AND s.site=? AND s.date=? AND a.status!='denied'"
  ).bind(phone, site, date).first();

  const eq = await e.DB.prepare(
    'SELECT * FROM equipment_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(site, date).all();

  const supply = await e.DB.prepare(
    'SELECT * FROM supply_log WHERE site=? AND date=? ORDER BY logged_at'
  ).bind(site, date).all();

  return json({
    site,
    date,
    present: (presence?.c || 0) > 0,
    present_since: presence?.first_scan ? kwTime(e, presence.first_scan) : null,
    attendance: att.results.map((r) => ({
      id: r.id,
      phone: r.phone,
      name: r.name,
      team: r.team,
      confirmed: r.confirmed,
      time: kwTime(e, r.scanned_at),
      ot_hours: r.ot_hours,
      status: r.status
    })),
    equipment: eq.results,
    supply: supply.results
  });
}

async function supervisorMarkOT(e, req) {
  const b = await body(req);
  const phone = normPhone(b.supervisor_phone || '');
  const sup = await getSupervisor(e, phone);
  if (!sup || sup.role === 'driver') return json({ error: 'not_found' }, 404);

  const site = cleanSite(b.site || '');
  const date = isDate(b.date) ? b.date : kwDate(e);
  const hours = safeNum(b.ot_hours, 0);
  if (!site || hours <= 0) return json({ error: 'bad' }, 400);

  if (b.equipment_log_id) {
    await e.DB.prepare(
      "INSERT INTO overtime_log(equipment_log_id,site,date,ot_hours,marked_by,status,remarks,created_at) VALUES(?,?,?,?,?,'pending',?,?)"
    ).bind(Number(b.equipment_log_id), site, date, hours, phone, String(b.remarks || '').slice(0, 200), Date.now()).run();
  } else {
    await e.DB.prepare(
      "INSERT INTO overtime_log(phone,site,date,ot_hours,marked_by,status,remarks,created_at) VALUES(?,?,?,?,?,'pending',?,?)"
    ).bind(normPhone(b.phone), site, date, hours, phone, String(b.remarks || '').slice(0, 200), Date.now()).run();
  }

  e.ctx?.waitUntil?.(notifyEngineers(e, `⏰💰 OT pending approval\n📍 ${site}\n📅 ${date}\n➕ ${hours}h\n👷‍♂️ ${sup.name}`));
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
  await e.DB.prepare(
    'INSERT INTO scan_removals(attendance_id,supervisor_phone,action,reason,removed_at) VALUES(?,?,?,?,?)'
  ).bind(id, phone, 'denied', String(b.reason || '').slice(0, 200), Date.now()).run();

  return json({ ok: true });
}

async function adminLogin(e, req) {
  const ip = req.headers.get('CF-Connecting-IP') || 'x';
  const since = Date.now() - 15 * 60000;

  await e.DB.prepare('DELETE FROM login_fail WHERE ts<?').bind(since).run();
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
  const site = cleanSite(b.site);
  const supPhone = normPhone(b.supervisor_phone || '');
  const date = isDate(b.date) ? b.date : kwDate(e);

  if (site.length < 2) return json({ error: 'Type the site name' }, 400);

  await e.DB.prepare('INSERT OR IGNORE INTO sites(name,created_at) VALUES(?,?)').bind(site, Date.now()).run();

  let s = await e.DB.prepare(
    'SELECT * FROM sessions WHERE lower(site)=lower(?) AND date=?'
  ).bind(site, date).first();

  const now = Date.now();

  if (!s) {
    const token = newToken();
    await e.DB.prepare(
      'INSERT INTO sessions(token,site,date,supervisor_phone,created_at,expires_at,revoked,confirmed) VALUES(?,?,?,?,?,?,0,0)'
    ).bind(token, site, date, supPhone || null, now, now + sesMs(e)).run();
    s = { token, site, date, expires_at: now + sesMs(e) };
  } else if (b.reopen || now > s.expires_at) {
    await e.DB.prepare(
      'UPDATE sessions SET expires_at=?,revoked=0 WHERE token=?'
    ).bind(now + sesMs(e), s.token).run();
    s.expires_at = now + sesMs(e);
  }

  return json({ token: s.token, site: s.site, date: s.date, until: kwTime(e, s.expires_at) });
}

async function adminSessions(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);

  const rows = await e.DB.prepare(
    "SELECT s.*,(SELECT COUNT(*) FROM attendance a WHERE a.site=s.site AND a.date=s.date AND a.status!='denied') cnt FROM sessions s WHERE s.date=? ORDER BY s.created_at"
  ).bind(date).all();

  const sites = await e.DB.prepare('SELECT name FROM sites ORDER BY name').all();

  return json({
    sites: sites.results.map((r) => r.name),
    list: rows.results.map((s) => ({
      token: s.token,
      site: s.site,
      date: s.date,
      count: s.cnt,
      open: isOpen(s),
      until: kwTime(e, s.expires_at),
      supervisor_phone: s.supervisor_phone
    }))
  });
}

async function adminAttendance(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);

  const rows = await e.DB.prepare(
    "SELECT a.id,a.phone,a.site,a.scanned_at,a.status,l.name,l.team,l.confirmed,(SELECT SUM(ot_hours) FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved') ot_hours,(SELECT marked_by FROM overtime_log o WHERE o.phone=a.phone AND o.site=a.site AND o.date=a.date AND o.status='approved' LIMIT 1) supervisor_phone FROM attendance a JOIN labourers l ON l.phone=a.phone WHERE a.date=? AND a.status!='denied' ORDER BY a.site,a.scanned_at"
  ).bind(date).all();

  return json({
    list: rows.results.map((r) => ({
      id: r.id,
      phone: r.phone,
      site: r.site,
      name: r.name,
      team: r.team,
      confirmed: r.confirmed,
      time: kwTime(e, r.scanned_at),
      ot_hours: r.ot_hours,
      supervisor_phone: r.supervisor_phone
    }))
  });
}

async function adminCasuals(e) {
  const r = await e.DB.prepare(
    "SELECT phone,name,team,site,date(scanned_at/1000,'unixepoch') date FROM pending_labourers WHERE status='pending' ORDER BY created_at"
  ).all();
  return json({ list: r.results.map((x) => ({ ...x, civil_id: '' })) });
}

async function adminConfirmCasual(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone);
  const name = cleanName(b.name);
  if (name.length < 2) return json({ error: 'name' }, 400);

  const pend = await e.DB.prepare(
    "SELECT * FROM pending_labourers WHERE phone=? AND status='pending' ORDER BY created_at DESC LIMIT 1"
  ).bind(phone).first();

  const nat = pend?.nationality || String(b.nationality || '').slice(0, 40) || null;

  await e.DB.prepare(
    'INSERT INTO labourers(phone,name,civil_id,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,?,1,1,1,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,civil_id=excluded.civil_id,team=excluded.team,nationality=excluded.nationality,is_active=1,confirmed=1'
  ).bind(phone, name, String(b.civil_id || '').replace(/\D/g, '') || null, normTeam(b.team), nat, Date.now()).run();

  await e.DB.prepare(
    "UPDATE pending_labourers SET status='approved',approved_by='admin',approved_at=? WHERE phone=? AND status='pending'"
  ).bind(Date.now(), phone).run();

  const lab = await getLabourer(e, phone);
  if (lab) e.ctx?.waitUntil?.(notifyLabourer(e, lab, 'welcome', { name: lab.name, site: pend?.site || '—' }));
  e.ctx?.waitUntil?.(notifyEngineers(e, `✅👤 Worker approved\n${name}\n📱 ${phone}`));

  return json({ ok: true });
}

async function adminRejectCasual(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone);

  await e.DB.prepare(
    "UPDATE pending_labourers SET status='denied',approved_by='admin',approved_at=? WHERE phone=? AND status='pending'"
  ).bind(Date.now(), phone).run();

  await e.DB.prepare('UPDATE labourers SET is_active=0 WHERE phone=? AND confirmed=0').bind(phone).run();
  await e.DB.prepare("UPDATE attendance SET status='denied' WHERE phone=?").bind(phone).run();

  return json({ ok: true });
}

async function adminImport(e, req) {
  const b = await body(req);
  const lines = String(b.text || '').split(/\r?\n/);
  const stmts = [];
  let skipped = 0;

  for (const line of lines) {
    if (!line.trim()) continue;
    const cols = line.includes('\t') ? line.split('\t') : line.split(',');
    const phone = normPhone(cols[0]);
    const name = cleanName(cols[1]);
    if (!validPhone(phone) || name.length < 2) {
      skipped++;
      continue;
    }
    const civil = String(cols[2] || '').replace(/\D/g, '') || null;
    const nationality = String(cols[4] || '').trim().slice(0, 40) || null;

    stmts.push(
      e.DB.prepare(
        'INSERT INTO labourers(phone,name,civil_id,team,nationality,is_casual,is_active,confirmed,created_at) VALUES(?,?,?,?,?,0,1,1,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,civil_id=excluded.civil_id,team=excluded.team,nationality=excluded.nationality,is_active=1,confirmed=1'
      ).bind(phone, name, civil, normTeam(cols[3]), nationality, Date.now())
    );
  }

  if (!stmts.length) return json({ error: 'No valid lines found.' });
  for (let i = 0; i < stmts.length; i += 50) await e.DB.batch(stmts.slice(i, i + 50));
  return json({ imported: stmts.length, skipped });
}

async function adminSupervisorUpsert(e, req) {
  const b = await body(req);
  const phone = normPhone(b.phone || '');
  const name = cleanName(b.name || '');
  const role = ['supervisor', 'engineer', 'driver', 'admin'].includes(b.role) ? b.role : 'supervisor';

  if (!validPhone(phone) || name.length < 2) return json({ error: 'bad' }, 400);

  await e.DB.prepare(
    'INSERT INTO supervisors(phone,name,role,is_active,telegram_chat_id,preferred_lang,created_at) VALUES(?,?,?,1,?,?,?) ON CONFLICT(phone) DO UPDATE SET name=excluded.name,role=excluded.role,is_active=1,telegram_chat_id=excluded.telegram_chat_id,preferred_lang=excluded.preferred_lang'
  ).bind(
    phone,
    name,
    role,
    b.telegram_chat_id || null,
    ['en', 'ar', 'hi', 'ur'].includes(b.preferred_lang) ? b.preferred_lang : 'en',
    Date.now()
  ).run();

  return json({ ok: true });
}

async function adminOT(e, url) {
  const status = url.searchParams.get('status') || 'pending';
  const r = await e.DB.prepare(
    'SELECT o.*,l.name labourer_name FROM overtime_log o LEFT JOIN labourers l ON l.phone=o.phone WHERE o.status=? ORDER BY o.created_at DESC'
  ).bind(status).all();
  return json({ list: r.results });
}

async function adminOTDecide(e, req) {
  const b = await body(req);
  const id = Number(b.id) || 0;
  const status = b.approve ? 'approved' : 'denied';

  const ot = await e.DB.prepare('SELECT * FROM overtime_log WHERE id=?').bind(id).first();
  if (!ot) return json({ error: 'not_found' }, 404);

  await e.DB.prepare(
    'UPDATE overtime_log SET status=?,approved_by=?,approved_at=? WHERE id=?'
  ).bind(status, 'admin', Date.now(), id).run();

  if (b.approve && ot.phone) {
    const lab = await getLabourer(e, ot.phone);
    if (lab) e.ctx?.waitUntil?.(notifyLabourer(e, lab, 'ot_approved', { site: ot.site, date: ot.date, hours: ot.ot_hours }));
  }

  return json({ ok: true });
}

async function adminLock(e, req) {
  const b = await body(req);
  const now = new Date();
  const year = Number(b.year) || now.getFullYear();
  const month = Number(b.month) || now.getMonth() + 1;
  const site = cleanSite(b.site || '') || null;

  await e.DB.prepare(
    'INSERT OR IGNORE INTO payroll_periods(year,month,site,locked_by,locked_at,notes) VALUES(?,?,?,?,?,?)'
  ).bind(year, month, site, 'admin', Date.now(), String(b.notes || '').slice(0, 200)).run();

  return json({ ok: true });
}

async function adminDrivers(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);

  const drivers = await e.DB.prepare(
    "SELECT phone,name,is_active FROM supervisors WHERE role='driver' ORDER BY name"
  ).all();

  const trips = await e.DB.prepare(
    'SELECT d.*,v.name vehicle_name FROM driver_trips d LEFT JOIN vehicles v ON v.id=d.vehicle_id WHERE d.date=? ORDER BY d.driver_name,d.punch_in'
  ).bind(date).all();

  return json({
    date,
    drivers: drivers.results,
    trips: trips.results.map((t) => ({
      id: t.id,
      phone: t.driver_phone,
      name: t.driver_name,
      site: t.site,
      vehicle: t.vehicle_name ?? t.vehicle_id,
      trip_number: t.trip_number,
      punch_in: t.punch_in ? kwTime(e, t.punch_in) : null,
      punch_out: t.punch_out ? kwTime(e, t.punch_out) : null,
      paused: !!t.pause_start,
      pause_minutes: Math.round((t.pause_ms || 0) / 60000),
      hours: t.net_hours,
      ot_hours: t.ot_hours,
      notes: t.notes
    }))
  });
}

async function adminPresence(e, url) {
  const date = isDate(url.searchParams.get('date')) ? url.searchParams.get('date') : kwDate(e);

  const rows = await e.DB.prepare(
    `SELECT s.supervisor_phone, COALESCE(sup.name, s.supervisor_phone) name, s.site,
            COUNT(a.id) scans, MIN(a.scanned_at) first_scan
     FROM sessions s
     LEFT JOIN attendance a ON a.token=s.token AND a.status!='denied'
     LEFT JOIN supervisors sup ON sup.phone=s.supervisor_phone
     WHERE s.date=? AND s.supervisor_phone IS NOT NULL
     GROUP BY s.supervisor_phone, sup.name, s.site
     ORDER BY s.site, name`
  ).bind(date).all();

  return json({
    list: rows.results.map((r) => ({
      phone: r.supervisor_phone,
      name: r.name,
      site: r.site,
      scans: r.scans,
      first: r.first_scan ? kwTime(e, r.first_scan) : null,
      present: r.scans > 0
    }))
  });
}

async function adminRoute(e, req, url) {
  const p = url.pathname;

  if (p === '/api/admin/login') return adminLogin(e, req);
  if (!(await isAdmin(req, e))) return json({ error: 'auth' }, 401);

  if (p === '/api/admin/ping') return json({ ok: true });
  if (p === '/api/admin/logout') {
    return json({ ok: true }, 200, {
      'Set-Cookie': 'rc_admin=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict'
    });
  }

  if (p === '/api/admin/session') return adminSession(e, req);
  if (p === '/api/admin/sessions') return adminSessions(e, url);
  if (p === '/api/admin/attendance') return adminAttendance(e, url);

  if (p === '/api/admin/attendance/delete') {
    const b = await body(req);
    await e.DB.prepare("UPDATE attendance SET status='denied' WHERE id=?").bind(Number(b.id) || 0).run();
    return json({ ok: true });
  }

  if (p === '/api/admin/casuals') return adminCasuals(e);
  if (p === '/api/admin/casual/confirm') return adminConfirmCasual(e, req);
  if (p === '/api/admin/casual/reject') return adminRejectCasual(e, req);

  if (p === '/api/admin/labourers') {
    const r = await e.DB.prepare(
      'SELECT phone,name,civil_id,team,nationality,is_casual,is_active,confirmed FROM labourers ORDER BY name'
    ).all();
    return json({ list: r.results });
  }

  if (p === '/api/admin/labourer') {
    const b = await body(req);
    await e.DB.prepare('UPDATE labourers SET is_active=? WHERE phone=?')
      .bind(b.is_active ? 1 : 0, normPhone(b.phone)).run();
    return json({ ok: true });
  }

  if (p === '/api/admin/labourers/import') return adminImport(e, req);
  if (p === '/api/admin/exporturl') return json({ url: `${url.origin}/api/export?key=${e.EXPORT_KEY}` });
  if (p === '/api/admin/driver/exporturl') return json({ url: `${url.origin}/api/driver/export?key=${e.EXPORT_KEY}` });

  if (p === '/api/admin/supervisors') {
    const r = await e.DB.prepare(
      'SELECT phone,name,role,is_active,telegram_chat_id,preferred_lang FROM supervisors ORDER BY name'
    ).all();
    return json({ list: r.results });
  }

  if (p === '/api/admin/supervisor/upsert') return adminSupervisorUpsert(e, req);

  if (p === '/api/admin/supervisor/toggle') {
    const b = await body(req);
    await e.DB.prepare('UPDATE supervisors SET is_active=? WHERE phone=?')
      .bind(b.is_active ? 1 : 0, normPhone(b.phone || '')).run();
    return json({ ok: true });
  }

  if (p === '/api/admin/vehicles') {
    const r = await e.DB.prepare(
      'SELECT id,name,plate,type,is_active FROM vehicles ORDER BY name'
    ).all();
    return json({ list: r.results });
  }

  if (p === '/api/admin/vehicle/upsert') {
    const b = await body(req);
    const name = String(b.name || '').trim().slice(0, 60);
    if (!name) return json({ error: 'name_required' }, 400);

    if (b.id) {
      await e.DB.prepare(
        'UPDATE vehicles SET name=?,plate=?,type=?,is_active=? WHERE id=?'
      ).bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), b.is_active ? 1 : 0, Number(b.id)).run();
    } else {
      await e.DB.prepare(
        'INSERT INTO vehicles(name,plate,type,is_active,created_at) VALUES(?,?,?,1,?)'
      ).bind(name, String(b.plate || '').slice(0, 20), String(b.type || '').slice(0, 30), Date.now()).run();
    }

    return json({ ok: true });
  }

  if (p === '/api/admin/sites') {
    const r = await e.DB.prepare(
      'SELECT id,name,location,is_active FROM sites ORDER BY name'
    ).all();
    return json({ list: r.results });
  }

  if (p === '/api/admin/site/upsert') {
    const b = await body(req);
    const name = cleanSite(b.name || '');
    if (name.length < 2) return json({ error: 'name_required' }, 400);

    await e.DB.prepare(
      'INSERT INTO sites(name,location,is_active,created_at) VALUES(?,?,1,?) ON CONFLICT(name) DO UPDATE SET location=excluded.location,is_active=1'
    ).bind(name, String(b.location || '').slice(0, 80), Date.now()).run();

    return json({ ok: true });
  }

  if (p === '/api/admin/site/toggle') {
    const b = await body(req);
    await e.DB.prepare('UPDATE sites SET is_active=? WHERE id=?')
      .bind(b.is_active ? 1 : 0, Number(b.id) || 0).run();
    return json({ ok: true });
  }

  if (p === '/api/admin/ot') return adminOT(e, url);
  if (p === '/api/admin/ot/decide') return adminOTDecide(e, req);
  if (p === '/api/admin/lock') return adminLock(e, req);

  if (p === '/api/admin/locks') {
    const r = await e.DB.prepare(
      'SELECT * FROM payroll_periods ORDER BY year DESC,month DESC'
    ).all();
    return json({ list: r.results });
  }

  if (p === '/api/admin/drivers') return adminDrivers(e, url);
  if (p === '/api/admin/presence') return adminPresence(e, url);

  if (p === '/api/admin/absent') {
    const b = await body(req);
    await sendAbsentList(e, b.token);
    return json({ ok: true });
  }

  if (p === '/api/admin/settings') {
    const b = await body(req);
    for (const [k, v] of Object.entries(b)) await setSetting(e, k, v);
    return json({ ok: true });
  }

  return json({ error: 'not found' }, 404);
}

async function sendAbsentList(e, token) {
  const s = token ? await getSession(e, token) : null;
  const date = s ? s.date : kwDate(e);

  const labs = await e.DB.prepare(
    'SELECT * FROM labourers WHERE is_active=1 AND confirmed=1'
  ).all();

  const present = await e.DB.prepare(
    "SELECT DISTINCT phone FROM attendance WHERE date=? AND status='approved'"
  ).bind(date).all();

  const set = new Set(present.results.map((r) => r.phone));
  const absent = labs.results.filter((l) => !set.has(l.phone));

  for (const l of absent) {
    await notifyLabourer(e, l, 'absent', { site: s?.site || '—', date });
  }

  await notifyEngineers(
    e,
    `⚠️ Absent ${date}\nCount: ${absent.length}/${labs.results.length}\n` +
      absent.map((a) => '• ' + a.name).join('\n')
  );
}

async function handleCron(e) {
  await sendAbsentList(e, null);
}

export default {
  async fetch(req, e, ctx) {
    e.ctx = ctx;
    const url = new URL(req.url);
    const p = url.pathname;

    try {
      if (p === '/' || p === '/admin') return html(adminPage());
      if (p === '/scan') return html(scanPage());
      if (p.startsWith('/q/')) return html(supervisorPage());
      if (p === '/driver') return html(driverPage());

      if (p === '/api/info') return apiInfo(e, url);
      if (p === '/api/live') return apiLive(e, url);
      if (p === '/api/export') return apiExport(e, url);

      if (req.method === 'POST' && p === '/api/scan') return apiScan(e, req);
      if (req.method === 'POST' && p === '/api/register') return apiRegister(e, req);
      if (req.method === 'POST' && p === '/api/telegram/webhook') return apiTelegramWebhook(e, req);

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
        const r = await e.DB.prepare(
          'SELECT id,name,plate,type FROM vehicles WHERE is_active=1 ORDER BY name'
        ).all();
        return json({ list: r.results });
      }

      if (p === '/api/driver/sites') {
        const r = await e.DB.prepare(
          'SELECT name FROM sites WHERE is_active=1 ORDER BY name'
        ).all();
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

  async scheduled(event, e, ctx) {
    ctx.waitUntil(handleCron(e));
  }
};
